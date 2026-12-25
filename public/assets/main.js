// Pengalih bahasa ID/EN. Tanpa JavaScript, halaman tetap tampil dalam bahasa Indonesia.
(() => {
  const ATTRS = ['alt', 'aria-label', 'title'];
  const TITLES = { id: document.title, en: 'Onno Center: learn ICT, open to everyone' };
  const buttons = document.querySelectorAll('[data-lang]');
  const swaps = [];

  document.querySelectorAll('[data-en]').forEach((el) => {
    const text = { id: el.textContent, en: el.dataset.en };
    swaps.push((lang) => { el.textContent = text[lang]; });
  });
  ATTRS.forEach((attr) => {
    document.querySelectorAll(`[data-en-${attr}]`).forEach((el) => {
      const text = { id: el.getAttribute(attr), en: el.getAttribute(`data-en-${attr}`) };
      swaps.push((lang) => el.setAttribute(attr, text[lang]));
    });
  });

  function setLang(lang) {
    document.documentElement.lang = lang;
    document.title = TITLES[lang];
    swaps.forEach((swap) => swap(lang));
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    document.dispatchEvent(new Event('langchange'));
  }

  // localStorage bisa diblokir browser; pilihan bahasa tetap berfungsi, hanya tidak diingat.
  let saved = null;
  try { saved = localStorage.getItem('lang'); } catch {}
  if (saved === 'en') setLang('en');

  buttons.forEach((b) => b.addEventListener('click', () => {
    setLang(b.dataset.lang);
    try { localStorage.setItem('lang', b.dataset.lang); } catch {}
  }));
  document.querySelector('.lang').hidden = false;
})();

// Tombol menu di layar kecil.
(() => {
  const bar = document.querySelector('.top-in');
  const burger = bar.querySelector('.burger');
  const isOpen = () => burger.getAttribute('aria-expanded') === 'true';
  const setOpen = (open) => burger.setAttribute('aria-expanded', String(open));

  burger.addEventListener('click', () => setOpen(!isOpen()));
  document.addEventListener('click', (e) => {
    if (!bar.contains(e.target) || e.target.closest('nav a, .brand')) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) { setOpen(false); burger.focus(); }
  });
})();

// Slider IT Camp: tombol panah dan pilihan tahun, selalu mengikuti slide yang sedang tampil.
(() => {
  const track = document.querySelector('.slider');
  const slides = [...track.children];
  const line = document.querySelector('.garis');
  const arrows = document.querySelectorAll('.geser button');
  let now = -1;
  let wait;
  const left = (i) => slides[i].offsetLeft - slides[0].offsetLeft;

  // Tandai tahun ke-i pada garis waktu.
  const mark = (i) => {
    now = i;
    years.forEach((b, n) => (n === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    arrows[0].disabled = i === 0;
    arrows[1].disabled = i === slides.length - 1;
    line.scrollLeft = years[i].offsetLeft - (line.clientWidth - years[i].offsetWidth) / 2;
  };
  const go = (i) => { mark(i); track.scrollTo({ left: left(i) }); };
  const sync = () => mark(Math.min(slides.length - 1, Math.max(0, Math.round(track.scrollLeft / left(1)))));

  const years = slides.map((slide, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = slide.dataset.tahun;
    button.addEventListener('click', () => go(i));
    return button;
  });
  line.append(...years);
  arrows.forEach((b) => b.addEventListener('click', () => go(now + Number(b.dataset.arah))));

  line.hidden = false;
  document.querySelector('.geser').hidden = false;
  // Saat digeser dengan jari, tunggu sampai berhenti baru tandai tahunnya.
  track.addEventListener('scroll', () => { clearTimeout(wait); wait = setTimeout(sync, 120); }, { passive: true });
  addEventListener('resize', () => track.scrollTo({ left: left(now), behavior: 'instant' }));
  sync();
})();

// Tombol untuk menghentikan animasi latar; pilihannya diingat.
(() => {
  const root = document.documentElement;
  const button = document.querySelector('.motion');
  try { root.classList.toggle('diam', localStorage.getItem('latar') === 'diam'); } catch {}
  button.addEventListener('click', () => {
    const still = root.classList.toggle('diam');
    try { localStorage.setItem('latar', still ? 'diam' : 'jalan'); } catch {}
  });
  button.hidden = false;
})();

// Tandai menu dari bagian yang sedang dibaca.
(() => {
  const links = [...document.querySelectorAll('nav a')];
  const mark = () => {
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    const passed = links.filter((a) => document.querySelector(a.hash).getBoundingClientRect().top <= 200);
    const current = atEnd ? links.at(-1) : passed.at(-1);
    links.forEach((a) => (a === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  };
  addEventListener('scroll', mark, { passive: true });
  addEventListener('resize', mark);
  mark();
})();

// Rapatkan latar: 12 gambar SVG di index.html disalin sampai 30, mengisi kotak di sela sketsa.
(() => {
  const latar = document.querySelector('.latar');
  const art = [...latar.querySelectorAll('svg')];
  latar.append(...[...art.slice(5), ...art.slice(0, 5), ...art.slice(9), ...art.slice(6, 9)]
    .map((svg) => svg.cloneNode(true)));
})();
