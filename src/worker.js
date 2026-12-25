// Worker Cloudflare untuk situs Onno Center.
// Berkas di public/ dilayani langsung oleh Cloudflare. Worker ini hanya mengurus /data/feed.json:
// tiap menit (cron di wrangler.jsonc) ia mengambil video terbaru dari YouTube, dan sekali sehari
// jumlah pengikut tiap akun media sosial, lalu menyimpannya di KV.
const CHANNEL = 'UCvYfBQdMzsWTbNAsgJEC7Ig';
const COUNT = 9;

async function get(url, headers) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) });
  // Alamat tidak ikut dicatat karena bisa memuat kunci.
  if (!res.ok) throw new Error(`${new URL(res.url || url).hostname} menjawab HTTP ${res.status}`);
  return res;
}

const decode = (s) => s.replace(/&(?:amp|lt|gt|quot|apos|#39);/g,
  (e) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"' })[e] ?? "'");

// Unggahan terbaru lewat YouTube Data API bila kuncinya ada (lebih cepat), selain itu lewat feed publik.
async function latest(key) {
  if (key) {
    const query = new URLSearchParams({
      part: 'snippet,contentDetails', playlistId: `UU${CHANNEL.slice(2)}`, maxResults: COUNT, key,
    });
    const { items } = await (await get(`https://www.googleapis.com/youtube/v3/playlistItems?${query}`)).json();
    return items.map(({ snippet, contentDetails }) => ({
      id: contentDetails.videoId, title: snippet.title,
      published: contentDetails.videoPublishedAt ?? snippet.publishedAt,
    }));
  }
  const xml = await (await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL}`)).text();
  return xml.split('<entry>').slice(1, COUNT + 1).map((entry) => {
    const tag = (name) => entry.match(new RegExp(`<${name}>([^<]*)<`))[1];
    return { id: tag('yt:videoId'), title: decode(tag('title')), published: tag('published') };
  });
}

// "OWP 20261216 ITTS menulis paper" menjadi judul "ITTS menulis paper" dengan tanggal 2026-12-16.
function tidy(title, published) {
  let date = published.slice(0, 10);
  const m = title.match(/^OWP\s+(\d{4})(\d\d)(\d\d)\s+(?:OWP\s+)?(\S.*)/);
  if (m) {
    const iso = `${m[1]}-${m[2]}-${m[3]}`;
    const day = new Date(iso);
    // Angka yang bukan tanggal: judul asli dipakai.
    if (!Number.isNaN(day.getTime()) && day.toISOString().startsWith(iso)) [date, title] = [iso, m[4]];
  }
  title = title.replaceAll('ONNOCENTER', 'Onno Center').trim();
  return { title: title.charAt(0).toUpperCase() + title.slice(1), date };
}

const hasLargeImage = (id) => fetch(`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`, { method: 'HEAD' })
  .then((res) => res.ok, () => false);

// Angka pengikut di halaman publik tiap akun: [alamat, pola]. Angkanya bisa berupa "41891" atau "207K".
const ACCOUNTS = {
  youtube: ['https://www.youtube.com/@OnnoCenter/about', /"([\d.,]+)([KM]?) subscribers"/],
  x: ['https://syndication.twitter.com/srv/timeline-profile/screen-name/onnowpurbo',
    /"followers_count":(\d+)()(?:(?!"followers_count")[^])*?"screen_name":"onnowpurbo"/],
  linkedin: ['https://www.linkedin.com/in/onno-purbo-6851939a', /FollowAction"[^}]*?"userInteractionCount":(\d+)()/],
  instagram: ['https://www.instagram.com/onno.center.international/', /content="([\d.,]+)([KM]?) Followers/],
};
const FOLLOWERS_EVERY = 24 * 60; // menit

async function countFollowers(name, key) {
  if (name === 'youtube' && key) {
    const query = new URLSearchParams({ part: 'statistics', id: CHANNEL, key });
    const { items } = await (await get(`https://www.googleapis.com/youtube/v3/channels?${query}`)).json();
    return Number(items[0].statistics.subscriberCount);
  }
  const [url, pattern] = ACCOUNTS[name];
  const page = await (await get(url, {
    'accept-language': 'en', 'user-agent': 'Mozilla/5.0 (compatible; FollowerCount/1.0)',
  })).text();
  const m = page.match(pattern);
  const count = m && Math.round(m[1].replaceAll(',', '') * { '': 1, K: 1e3, M: 1e6 }[m[2]]);
  if (!count) throw new Error('angka pengikut tidak ditemukan');
  return count;
}

// `account`: akun yang jumlah pengikutnya ikut diperbarui kali ini, boleh kosong.
async function refresh(env, account) {
  const stored = await env.FEED.get('feed');
  const old = stored ? JSON.parse(stored) : { videos: [] };
  const followers = { ...old.followers };
  if (account) {
    try {
      followers[account] = await countFollowers(account, env.YOUTUBE_API_KEY);
    } catch (e) { // angka terakhir dipertahankan
      console.error(`Pengikut ${account}: ${e.message}`);
    }
  }
  const large = new Set(old.videos.filter((v) => v.large).map((v) => v.id));
  const videos = await Promise.all((await latest(env.YOUTUBE_API_KEY)).map(async ({ id, title, published }) => (
    { id, ...tidy(title, published), large: large.has(id) || await hasLargeImage(id) })));
  if (!videos.length) throw new Error('daftar video kosong');
  videos.sort((a, b) => b.date.localeCompare(a.date));
  const feed = JSON.stringify({ videos, followers });
  if (feed !== stored) await env.FEED.put('feed', feed); // KV gratis dibatasi 1.000 penulisan per hari
  return feed;
}

export default {
  // Bila gagal, isi KV tidak disentuh: situs tetap menampilkan daftar terakhir.
  async scheduled(event, env) {
    // Sekali sehari mulai pukul 07.00 WIB (00.00 UTC), satu akun per menit.
    const minute = Math.floor(event.scheduledTime / 60_000) % FOLLOWERS_EVERY;
    await refresh(env, Object.keys(ACCOUNTS)[minute]);
  },

  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/data/feed.json') return env.ASSETS.fetch(request);
    try {
      const feed = await env.FEED.get('feed') ?? await refresh(env); // kosong hanya sebelum cron pertama
      return new Response(feed, {
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-cache' },
      });
    } catch (e) {
      console.error(e);
      return new Response('Feed belum tersedia', { status: 503 });
    }
  },
};
