#!/usr/bin/env python3
"""Periksa semua tautan dan gambar di public/index.html. Keluar dengan kode 1 jika ada yang mati."""
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "public"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130.0 Safari/537.36"


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links, self.ids = set(), set()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.ids.add(a["id"])
        if a.get("rel") == "preconnect":  # hanya petunjuk koneksi, bukan halaman
            return
        self.links.update(a[k] for k in ("href", "src") if a.get(k))
        self.links.update(p.split()[0] for p in a.get("srcset", "").split(",") if p.strip())


def check(url, ids):
    """Kembalikan (status, keterangan); status: OK, MATI, atau CEK MANUAL."""
    if url.startswith(("mailto:", "tel:")):
        return "OK", "format kontak"
    if url.startswith("#"):
        return ("OK", "bagian halaman") if url[1:] in ids else ("MATI", "bagian tidak ada")
    if not url.startswith("http"):
        return ("OK", "berkas lokal") if (ROOT / url).is_file() else ("MATI", "berkas tidak ada")
    target = url
    # YouTube membalas 200 walau videonya sudah dihapus; oEmbed memberi jawaban sebenarnya.
    if "youtube.com/watch" in url:
        target = "https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(url, safe="")
    try:
        req = urllib.request.Request(target, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=25) as r:
            body = r.read(200_000).decode("utf-8", "replace")
            if "/wiki/" in url and "There is currently no text in this page" in body:
                return "MATI", "halaman wiki kosong"
            return "OK", str(r.status)
    except urllib.error.HTTPError as e:
        # Media sosial sering menolak permintaan otomatis, jadi kode galatnya tidak bisa dipercaya.
        if re.search(r"//(www\.)?(facebook|instagram|linkedin|x)\.com/", url):
            return "CEK MANUAL", f"menolak pemeriksaan otomatis ({e.code})"
        return "MATI", str(e.code)
    except OSError as e:
        return "MATI", str(e)


page = Page()
page.feed((ROOT / "index.html").read_text(encoding="utf-8"))
links = sorted(page.links)
with ThreadPoolExecutor(8) as pool:
    results = list(pool.map(lambda u: check(u, page.ids), links))
for url, (status, note) in zip(links, results):
    print(f"{status:<11}{url}  ({note})")
dead = sum(s == "MATI" for s, _ in results)
print(f"\n{len(links)} tautan diperiksa, {dead} mati.")
sys.exit(dead > 0)
