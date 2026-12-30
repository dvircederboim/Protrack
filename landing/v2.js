(() => {
  'use strict';
  document.documentElement.classList.add('js');
  const $ = id => document.getElementById(id);
  const P = {
    dumb: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M10 2h4"/>',
    run: '<circle cx="14" cy="4" r="2"/><path d="M7 21l3-6 3 2 1 4M6 12l3-3 4 1 3 3 3 1"/>',
    scale: '<rect x="3" y="4" width="18" height="16" rx="4"/><path d="M9 9a4 4 0 0 1 6 0l-2 3"/>',
    cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8"/>',
    food: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 3c-2 2-2 7 0 8v10"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    plan: '<path d="M6 3h9l4 4v14H6zM9 12h7M9 16h5"/>',
    card: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M7 15h4"/>',
    doc: '<path d="M6 3h9l4 4v14H6zM9 13l2 2 4-4"/>',
    mega: '<path d="M3 11v3l12 5V6L3 11zM15 9a3 3 0 0 1 0 6M6 15l1 5h3l-1-4"/>',
    spark: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 3v3M17.5 4.5h3"/>',
    chart: '<path d="M4 19V5M4 19h16M8 15l4-4 3 3 5-6"/>'
  };
  const ic = k => `<span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${P[k]}</svg></span>`;
  const tile = (r, [k, b, p, c], i) => `<div class="tile ${c || ''}"${r ? ' data-r' : ''} style="--i:${i}">${ic(k)}<b>${b}</b>${p ? `<p>${p}</p>` : ''}</div>`;

  const F = {
    co: [['spark', 'עוזר AI אישי', 'מי צריך אתכם היום ולמה, עם טיוטת הודעה לכל מתאמן.', 'ai'], ['eye', 'מי צריך תשומת לב'], ['dumb', 'תוכנית אימון לכל מתאמן'], ['food', 'תפריט לכל מתאמן'], ['chat', 'צ׳אט כמו בוואטסאפ'], ['card', 'בקשות תשלום'], ['doc', 'מסמכים להחתמה'], ['mega', 'הודעה לכל המתאמנים']],
    tr: [['dumb', 'אימון מודרך'], ['timer', 'טיימר מנוחה'], ['run', 'ריצות וחישוב קצב'], ['scale', 'מעקב משקל'], ['cam', 'תמונות התקדמות'], ['trophy', 'שיאים אישיים'], ['food', 'יומן תזונה'], ['chat', 'צ׳אט עם המאמן']]
  };
  const feat = $('feat'), tabs = [...document.querySelectorAll('[data-t]')];
  const showF = t => {
    feat.innerHTML = F[t].map((x, i) => tile(false, x, i)).join('');
    tabs.forEach(b => b.setAttribute('aria-selected', b.dataset.t === t));
  };
  tabs.forEach(b => b.addEventListener('click', () => showF(b.dataset.t)));
  showF('co');

  $('why').innerHTML = [
    ['chart', 'התמדה בין הפגישות', 'המתאמנים רואים כמה אימונים השלימו השבוע ומה האימון הבא.'],
    ['plan', 'התוכנית שלכם, עד הסט האחרון', 'לכל מתאמן אפשר להתאים תרגילים, סטים, חזרות, זמני מנוחה וסרטוני הדרכה.'],
    ['dumb', 'מחליטים לפי מה שקרה באימון', 'משווים משקל, חזרות ודירוג מאמץ מהאימונים האחרונים.'],
    ['chat', 'פחות שאלות בוואטסאפ', 'הסרטון והנתונים מחכים למתאמן במסך האימון.']
  ].map((x, i) => tile(true, x, i)).join('');

  $('day').innerHTML = [
    ['בתחילת היום', 'יודעים מאיפה להתחיל.', 'מסך הסקירה מרכז את המתאמנים שצריכים תשומת לב.'],
    ['בין האימונים', 'התוכנית תמיד בהישג יד.', 'המתאמן פותח את האימון בטלפון, מתעד משקל וחזרות ומפעיל טיימר מנוחה.'],
    ['לפני שיחת המעקב', 'מגיעים לשיחה עם תמונה מלאה.', 'עוברים על האימונים שבוצעו, יומן הארוחות והמדידות.']
  ].map(([s, h, p], i) => `<div class="step" data-r style="transition-delay:${i * 90}ms"><span class="n">${i + 1}</span><small class="label" style="margin:0">${s}</small><h3>${h}</h3><p>${p}</p></div>`).join('');

  /* headings blur in word by word */
  document.querySelectorAll('.split').forEach(h => {
    let k = 0;
    h.innerHTML = h.innerHTML.split(/(<br>)/).map(part => part === '<br>' ? part :
      part.split(' ').filter(Boolean).map(w => `<span class="wd" style="--k:${k++}">${w}</span>`).join(' ')).join('');
  });

  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    e.target.querySelectorAll('.wd').forEach(w => w.classList.add('in'));
    io.unobserve(e.target);
  }), {threshold: .15});
  document.querySelectorAll('[data-r], .split').forEach(el => io.observe(el));

  /* scroll-driven background, hero devices and tour */
  const sky = $('sky'), dev = $('dev'), tour = $('tour');
  const arts = [...$('chap').children], imgs = [...$('hand').children], bars = [...$('bars').children], trace = $('trace');
  const L = trace.getTotalLength();
  trace.style.strokeDasharray = L;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const tick = () => {
    const vh = innerHeight, max = Math.max(1, document.documentElement.scrollHeight - vh), p = clamp(scrollY / max);
    const hd = document.querySelector('header').offsetHeight;
    sky.style.setProperty('--p', p.toFixed(4));
    sky.style.setProperty('--n', clamp((p - .55) / .4).toFixed(3));
    const d = dev.getBoundingClientRect();
    dev.style.setProperty('--hp', clamp((hd + 120 - d.top) / d.height).toFixed(3));
    const t = tour.getBoundingClientRect(), tp = clamp((hd - t.top) / Math.max(1, t.height - (vh - hd)));
    const idx = Math.min(2, Math.floor(tp * 3));
    arts.forEach((a, i) => a.classList.toggle('on', i === idx));
    imgs.forEach((m, i) => m.classList.toggle('on', i === idx));
    bars.forEach((b, i) => b.style.setProperty('--f', clamp(tp * 3 - i).toFixed(3)));
    trace.style.strokeDashoffset = (L * (1 - tp)).toFixed(1);
  };
  let raf = 0;
  const on = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; tick(); }); };
  addEventListener('scroll', on, {passive: true});
  addEventListener('resize', on);
  tick();
})();
