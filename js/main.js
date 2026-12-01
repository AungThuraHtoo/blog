// Everything is wrapped in an IIFE so names like `observer` don't collide
// with page scripts (books.html declares its own `const observer`).
(function () {

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ─── Mobile nav toggle ──────────────────────────
  const toggle = document.querySelector('.nav-toggle');
  const links  = document.querySelector('.nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', () => {
      toggle.classList.toggle('open');
      links.classList.toggle('open');
    });
    links.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
      toggle.classList.remove('open');
      links.classList.remove('open');
    }));
  }

  // ─── Active nav link ────────────────────────────
  const currentPage = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a').forEach(a => {
    if (a.getAttribute('href').split('/').pop() === currentPage) a.classList.add('active');
  });

  // ─── Scenes move slightly with the mouse ────────
  if (!reduceMotion) {
    document.querySelectorAll('.scene').forEach(scene => {
      scene.addEventListener('mousemove', e => {
        const r = scene.getBoundingClientRect();
        scene.style.setProperty('--mx', ((e.clientX - r.left) / r.width  - .5) * 2);
        scene.style.setProperty('--my', ((e.clientY - r.top)  / r.height - .5) * 2);
      });
      scene.addEventListener('mouseleave', () => {
        scene.style.setProperty('--mx', 0);
        scene.style.setProperty('--my', 0);
      });
    });
  }

  // ─── Category pages: the small line in the banner ─
  const info = document.querySelector('.page-hero-info');
  if (info) {
    const n = sel => document.querySelectorAll(sel).length;
    const plural = (k, word) => k + ' ' + word + (k === 1 ? '' : 's');
    const page = document.body.dataset.page;
    if (page === 'books')  info.textContent = plural(n('.year-block'), 'year') + ' · ' + plural(n('.book-row'), 'book');
    if (page === 'music')  info.textContent = plural(n('#cards .card'), 'track');
    if (page === 'travel') info.textContent = plural(n('.country-chip'), 'country').replace('countrys', 'countries') + ' · ' + plural(n('#cards .card'), 'postcard');
    if (page === 'movies') info.textContent = plural(n('#cards .card'), 'title');
  }


  // ════════════════════════════════════════════════
  //  HOME PAGE — the cover slider
  // ════════════════════════════════════════════════
  const cover = document.querySelector('.cover');
  if (cover) {
    const issues = [...cover.querySelectorAll('.issue')];
    const text   = cover.querySelector('.cover-text');
    const dots   = cover.querySelector('.cover-dots');
    const no     = cover.querySelector('.cover-no');
    let current = -1, timer;

    dots.innerHTML = issues.map((_, i) =>
      `<button type="button" aria-label="Show issue ${i + 1}">0${i + 1}<b></b></button>`).join('');
    const dotButtons = [...dots.children];

    function show(n) {
      n = (n + issues.length) % issues.length;
      if (n === current) return;
      issues.forEach(el => el.classList.remove('is-old'));
      if (current > -1) { issues[current].classList.remove('is-on'); issues[current].classList.add('is-old'); }
      void issues[n].offsetWidth;
      issues[n].classList.add('is-on');
      current = n;

      const d = issues[n].dataset;
      cover.style.setProperty('--hi', getComputedStyle(issues[n]).getPropertyValue('--hi'));
      dotButtons.forEach((b, i) => { b.classList.remove('is-on'); void b.offsetWidth; if (i === n) b.classList.add('is-on'); });
      no.textContent = 'No. 0' + (n + 1);

      text.classList.add('is-out');
      setTimeout(() => {
        text.querySelector('.cover-kicker').innerHTML = `<b>Issue 0${n + 1}</b><i></i>${d.kicker}`;
        text.querySelector('.cover-headline').textContent = d.headline;
        text.querySelector('.cover-link').href = d.href;
        text.classList.remove('is-out');
      }, reduceMotion ? 0 : 380);

      clearTimeout(timer);
      if (!reduceMotion) timer = setTimeout(() => show(current + 1), 7000);
    }

    dots.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b) show(dotButtons.indexOf(b));
    });
    show(0);
  }


  // ════════════════════════════════════════════════
  //  HOME PAGE — previews pulled live from each page
  // ════════════════════════════════════════════════
  async function loadPage(url) {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`${url} → ${res.status}`);
    return new DOMParser().parseFromString(await res.text(), 'text/html');
  }

  // Rewrite relative paths (../img/…, ../pdfs/…) so they work from the home page
  function fixPaths(el, pageUrl) {
    const abs = p => new URL(p, pageUrl).href;
    [el, ...el.querySelectorAll('[src]')].forEach(n => n.hasAttribute('src') && n.setAttribute('src', abs(n.getAttribute('src'))));
    [...el.querySelectorAll('[href]')].forEach(n => n.setAttribute('href', abs(n.getAttribute('href'))));
    if (el.hasAttribute('href')) {
      const href = el.getAttribute('href');
      el.setAttribute('href', !href || href === '#' ? pageUrl : abs(href));
    }
    el.removeAttribute('onclick');   // page-only handlers (e.g. openLightbox)
    el.removeAttribute('style');
    return el;
  }

  const PICK = {
    // Books: newest year first, most recently added book first
    books: doc => [...doc.querySelectorAll('.year-block')]
      .flatMap(block => [...block.querySelectorAll('.book-row')].reverse()).slice(0, 3),
    music:  doc => [...doc.querySelectorAll('#cards .card')].slice(0, 3),
    travel: doc => [...doc.querySelectorAll('#cards .card')].slice(0, 2),
    movies: doc => [...doc.querySelectorAll('#cards .card')].slice(0, 3)
  };

  document.querySelectorAll('[data-source]').forEach(async box => {
    const pageUrl = new URL(box.dataset.source, location.href).href;
    const kind = box.dataset.kind;
    try {
      const doc = await loadPage(pageUrl);
      const items = PICK[kind](doc).map(n => fixPaths(document.importNode(n, true), pageUrl));
      if (kind === 'books') items.forEach((row, i) => row.querySelector('.book-num').textContent = String(i + 1).padStart(2, '0'));
      box.replaceChildren(...items);
    } catch (err) {
      console.warn('Preview failed for', kind, err);
      box.innerHTML = `<p class="sec-sub"><a href="${box.dataset.source}">See all ${kind} →</a></p>`;
    }
  });

})();
