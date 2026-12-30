(() => {
  'use strict';
  const d = document.getElementById('lead');
  if (!d) return;
  // Each lead is saved in Google Forms ("ProTrack · לידים מדף הנחיתה"); the form owner gets an email per response.
  const FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSdSAV_T_PCnFFljdRQrzWzlsfydGZu-4ZEXfuWw9ojs3H1P9w/formResponse';
  const FIELDS = {name: 'entry.454682710', phone: 'entry.1541242870', email: 'entry.1531505049', trainees: 'entry.604023413'};
  const form = d.querySelector('form'), done = d.querySelector('.lead-done'), send = form.querySelector('.lead-send');
  const reset = () => { d.classList.remove('sent'); form.hidden = false; done.hidden = true; send.disabled = false; send.textContent = 'שליחת הפרטים ←'; };

  document.addEventListener('click', e => {
    if (e.target.closest('[data-lead-open]')) {
      e.preventDefault();
      if (!d.open) { reset(); d.showModal(); }
    }
  });
  d.querySelector('.lead-close').addEventListener('click', () => d.close());
  done.querySelector('.lead-ok').addEventListener('click', () => d.close());
  d.addEventListener('click', e => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const v = new FormData(form), body = new URLSearchParams();
    for (const [k, id] of Object.entries(FIELDS)) body.append(id, String(v.get(k) || '').trim());
    send.disabled = true;
    send.textContent = 'שולח…';
    try {
      // Google Forms sends no CORS headers, so the response is opaque; a network failure still throws.
      await fetch(FORM, {method: 'POST', mode: 'no-cors', body});
      form.reset();
      form.hidden = true;
      done.hidden = false;
      d.classList.add('sent');
    } catch {
      // Fallback: the previous behaviour, a ready email the visitor sends themselves.
      const text = ['שם: ' + v.get('name'), 'טלפון: ' + v.get('phone'), 'מייל: ' + v.get('email'), 'מתאמנים פעילים: ' + v.get('trainees')].join('\n');
      location.href = 'mailto:protrackil1@gmail.com?subject=' + encodeURIComponent('התנסות ProTrack') + '&body=' + encodeURIComponent(text);
      reset();
    }
  });
})();
