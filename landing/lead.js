(() => {
  'use strict';
  const d = document.getElementById('lead');
  if (!d) return;
  document.addEventListener('click', e => {
    if (e.target.closest('[data-lead-open]')) {
      e.preventDefault();
      if (!d.open) d.showModal();
    }
  });
  d.querySelector('.lead-close').addEventListener('click', () => d.close());
  d.addEventListener('click', e => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
  });
  d.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    const v = new FormData(e.currentTarget);
    const body = ['שם: ' + v.get('name'), 'טלפון: ' + v.get('phone'), 'מייל: ' + v.get('email'), 'מתאמנים פעילים: ' + v.get('trainees')].join('\n');
    location.href = 'mailto:protrackil1@gmail.com?subject=' + encodeURIComponent('התנסות ProTrack') + '&body=' + encodeURIComponent(body);
  });
})();
