// "Video terbaru" dan jumlah pengikut: membaca data/feed.json dan memperbarui halaman tanpa muat ulang.
// Isinya dari src/worker.js. Jika belum ada, yang tertulis di index.html tetap tampil.
(() => {
  const EVERY = 60_000;
  const section = document.getElementById('kegiatan');
  const list = section.querySelector('.events');
  const template = list.querySelector('li').cloneNode(true);
  const isEnglish = () => document.documentElement.lang === 'en';
  let videos = [];
  let shown = '';
  let followers = {};

  function card({ id, title, date, large }) {
    const li = template.cloneNode(true);
    const thumb = `https://i.ytimg.com/vi/${id}`;
    li.querySelector('a').href = `https://www.youtube.com/watch?v=${id}`;
    const img = li.querySelector('img');
    img.srcset = `${thumb}/hqdefault.jpg 480w${large ? `, ${thumb}/maxresdefault.jpg 1280w` : ''}`;
    img.src = `${thumb}/hqdefault.jpg`;
    li.querySelector('strong').textContent = title;
    const time = li.querySelector('time');
    time.removeAttribute('data-en');
    time.dateTime = date;
    time.textContent = new Date(date).toLocaleDateString(isEnglish() ? 'en-GB' : 'id-ID',
      { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
    return li;
  }

  // 316938 menjadi "317 rb pengikut" atau "317K followers".
  function renderFollowers() {
    document.querySelectorAll('[data-akun]').forEach((el) => {
      const count = followers[el.dataset.akun];
      if (!count) return;
      const number = new Intl.NumberFormat(isEnglish() ? 'en' : 'id', {
        notation: 'compact', maximumFractionDigits: count < 1e6 ? 0 : 1,
      }).format(count);
      const youtube = el.dataset.akun === 'youtube';
      const unit = isEnglish() ? (youtube ? 'subscribers' : 'followers') : (youtube ? 'subscriber' : 'pengikut');
      el.textContent = `${number} ${unit}`;
    });
  }

  function render() {
    renderFollowers();
    if (!videos.length) return;
    const key = JSON.stringify([isEnglish(), videos]);
    if (key === shown) return; // tidak ada yang berubah: gambar dan fokus dibiarkan
    shown = key;
    list.replaceChildren(...videos.map(card));
  }

  async function refresh() {
    try {
      const res = await fetch('data/feed.json', { cache: 'no-cache' });
      if (!res.ok) return;
      ({ videos, followers = {} } = await res.json());
      render();
    } catch {} // koneksi putus: yang sudah tampil dibiarkan, dicoba lagi nanti
  }

  document.addEventListener('langchange', render);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (!document.hidden) refresh(); }, EVERY);
  refresh();
})();
