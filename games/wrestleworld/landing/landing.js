// WrestleWorld 2027 landing: countdown (+ viewer's local time), roster tabs/search, screenshot lightbox, service worker.
(() => {
  const $ = id => document.getElementById(id); const body = document.body;
  const launch = new Date(body.dataset.launch); const pre = body.dataset.state === 'pre';
  // ---- launch time in the viewer's own zone
  try { const o = { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' };
    const mine = new Intl.DateTimeFormat(undefined, o).format(launch), et = new Intl.DateTimeFormat(undefined, Object.assign({ timeZone: 'America/New_York' }, o)).format(launch);
    if (mine !== et) { $('localtime').textContent = 'Your time: ' + new Intl.DateTimeFormat(undefined, Object.assign({ year: 'numeric', timeZoneName: 'short' }, o)).format(launch); $('localtime').hidden = false; }
  } catch (e) {}
  // ---- countdown; at zero the page offers Play now (the launch workflow publishes the game at this same address)
  const pad = n => String(n).padStart(2, '0');
  function tick() { const ms = launch - Date.now();
    if (ms <= 0 || !pre) { $('count').hidden = true; $('golive').hidden = false; document.querySelector('.when .lbl').textContent = pre ? 'Launch day' : 'Out now'; return false; }
    const s = Math.floor(ms / 1000); $('cd-d').textContent = Math.floor(s / 86400); $('cd-h').textContent = pad(Math.floor(s / 3600) % 24); $('cd-m').textContent = pad(Math.floor(s / 60) % 60); $('cd-s').textContent = pad(s % 60); return true; }
  if (tick()) { const iv = setInterval(() => { if (!tick()) clearInterval(iv); }, 1000); }
  const play = $('playnow'); if (play && pre) play.addEventListener('click', e => { e.preventDefault(); location.href = './?play=' + Date.now(); });
  // ---- roster tabs
  const tabs = [...document.querySelectorAll('.tab')], panels = [...document.querySelectorAll('.panel')];
  function select(id) { for (const t of tabs) t.setAttribute('aria-selected', String(t.dataset.p === id)); for (const p of panels) p.toggleAttribute('data-hide', p.id !== 'p-' + id); }
  tabs.forEach((t, i) => { t.addEventListener('click', () => select(t.dataset.p)); t.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); select(n.dataset.p); }); });
  // ---- search across every promotion
  const q = $('q'), wrap = document.querySelector('.panels'), items = [...document.querySelectorAll('.panel ul.names li')];
  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  q && q.addEventListener('input', () => { const v = norm(q.value.trim()); wrap.classList.toggle('searching', !!v); let n = 0;
    for (const li of items) { const hit = !v || norm(li.textContent).includes(v); li.hidden = !hit; li.classList.toggle('hit', !!v && hit); if (v && hit) n++; }
    for (const p of panels) { const any = !v || p.querySelector('ul.names li:not([hidden])'); p.style.display = v && !any ? 'none' : ''; for (const h of p.querySelectorAll('.roster h4')) { const ul = h.nextElementSibling; h.hidden = !!v && !ul.querySelector('li:not([hidden])'); } }
    $('qn').textContent = v ? n + (n === 1 ? ' match' : ' matches') : ''; tabs.forEach(t => t.disabled = !!v); });
  // ---- lightbox
  const lb = $('lb'); if (lb && lb.showModal) { document.querySelectorAll('#gallery a').forEach(a => a.addEventListener('click', e => { e.preventDefault(); lb.querySelector('img').src = a.getAttribute('href'); lb.querySelector('img').alt = a.dataset.cap; lb.querySelector('p').textContent = a.dataset.cap; lb.showModal(); }));
    lb.addEventListener('click', e => { if (e.target === lb || e.target.classList.contains('x')) lb.close(); }); }
  // ---- service worker (pre-launch only): clears any copy of the game an older visit cached, keeps the landing page offline-able
  if (pre && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
})();
