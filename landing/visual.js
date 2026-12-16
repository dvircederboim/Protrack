(() => {
  'use strict';
  const repo = 'dvircederboim/-Protrack-Landing-page';
  const api = 'https://api.github.com/repos/' + repo;
  const draftKey = 'protrack-landing-text-draft-v1';
  for (const item of document.querySelectorAll('#start li')) {
    for (const node of [...item.childNodes]) {
      if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
        const span = document.createElement('span');
        span.className = 'pt-step-copy';
        node.replaceWith(span);
        span.append(node);
      }
    }
  }
  const selector = 'header nav a, header > a.cta, main .label, main h1, main h2, main h3, main p, main small, main .reasons a, main .whyHead a, main .actions a, main .skipTour, main .moments b, main #signup a.cta, main .pt-step-copy, footer a';
  const targets = [...document.querySelectorAll(selector)].filter(el =>
    !el.closest('#peopleDemo, .story, .choices, .featureTrack, .handset, .readout') &&
    !el.querySelector('img, input, button, article, section')
  );
  const original = targets.map(el => ({html: el.innerHTML, text: el.innerText}));
  const published = new Map();
  let edits = new Map(), selected = -1, token = '', fileSha = '', busy = false;
  let history = [];

  function setText(id, value) {
    const el = targets[id];
    if (!el || typeof value !== 'string') return;
    el.textContent = value;
    el.style.whiteSpace = 'pre-line';
  }
  async function loadPublished() {
    try {
      const response = await fetch('published.json', {cache: 'no-store'});
      if (!response.ok) return;
      const data = await response.json();
      if (!data || data.version !== 1 || typeof data.texts !== 'object') return;
      for (const [key, value] of Object.entries(data.texts)) {
        const id = Number(key);
        if (Number.isInteger(id) && id >= 0 && id < targets.length && typeof value === 'string') {
          published.set(id, value);
          setText(id, value);
        }
      }
    } catch { /* The original copy remains visible if the content file is unavailable. */ }
  }
  function baseText(id) { return published.has(id) ? published.get(id) : original[id].text; }
  function paint(id) {
    const value = edits.has(id) ? edits.get(id) : baseText(id);
    if (edits.has(id) || published.has(id)) setText(id, value);
    else {
      targets[id].innerHTML = original[id].html;
      targets[id].style.whiteSpace = '';
    }
    targets[id].classList.toggle('pt-edited', edits.has(id));
  }
  function saveDraft() {
    try { localStorage.setItem(draftKey, JSON.stringify([...edits])); }
    catch { status('הדפדפן לא הצליח לשמור טיוטה במכשיר.'); }
  }

  let panel, textarea, statusNode, countNode, publishButton;
  function status(message) { if (statusNode) statusNode.textContent = message; }
  function updateCount() {
    countNode.textContent = edits.size ? edits.size + ' שינויים בטיוטה' : 'אין שינויים בטיוטה';
    publishButton.disabled = !edits.size || !token || busy;
  }
  function choose(id) {
    if (selected >= 0) targets[selected].classList.remove('pt-selected');
    selected = id;
    const el = targets[id];
    el.classList.add('pt-selected');
    textarea.value = edits.has(id) ? edits.get(id) : baseText(id);
    textarea.disabled = false;
    panel.querySelector('#pt-current').textContent = 'עורכים: ' + (el.innerText || 'טקסט').trim().slice(0, 65);
    textarea.focus();
  }
  function edit(value) {
    if (selected < 0) return;
    const before = edits.has(selected) ? edits.get(selected) : null;
    if (before === value) return;
    history.push({id: selected, before});
    if (value === baseText(selected)) edits.delete(selected);
    else edits.set(selected, value);
    paint(selected);
    saveDraft();
    updateCount();
  }
  function buildEditor() {
    const style = document.createElement('style');
    style.textContent = `
      body.pt-editing { padding-bottom: 240px }
      body.pt-editing main, body.pt-editing header, body.pt-editing footer { cursor: default }
      .pt-editable { cursor: pointer !important; outline-offset: 5px }
      .pt-editable:hover { outline: 2px dashed #ff9ca9 }
      .pt-selected { outline: 3px solid #ff455d !important }
      .pt-edited { box-shadow: inset 0 -2px #ff455d }
      #pt-editor { position: fixed; inset-inline: 12px; bottom: 12px; z-index: 2147483647;
        background: #251016; border: 1px solid #99616b; border-radius: 18px; color: white;
        box-shadow: 0 18px 55px #000b; padding: 14px; font: 16px/1.4 Heebo, Arial, sans-serif;
        max-width: 900px; margin-inline: auto }
      #pt-editor * { box-sizing: border-box }
      #pt-editor .pt-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-top: 8px }
      #pt-editor strong { font-size: 17px }
      #pt-editor input, #pt-editor textarea { background: #15090d; color: #fff; border: 1px solid #8c6770;
        border-radius: 10px; padding: 8px 10px; font: inherit; min-width: 0 }
      #pt-editor input { flex: 1 1 220px }
      #pt-editor textarea { display: block; width: 100%; min-height: 65px; max-height: 140px; resize: vertical; margin-top: 8px }
      #pt-editor button { background: #fff; color: #211014; border: 0; border-radius: 10px;
        padding: 8px 12px; font: inherit; font-weight: 700; cursor: pointer }
      #pt-editor button:hover { background: #ffdfe3 }
      #pt-editor button:disabled { opacity: .45; cursor: not-allowed }
      #pt-editor .pt-publish { background: #ef253f; color: white }
      #pt-editor small { color: #e6c7cc }
      #pt-editor a { color: #ffd5dc }
      @media(max-width:600px) { #pt-editor { inset-inline: 5px; bottom: 5px; padding: 9px; max-height: 65vh; overflow: auto }
        #pt-editor button { padding: 7px 9px } body.pt-editing { padding-bottom: 340px } }
    `;
    document.head.append(style);
    document.body.classList.add('pt-editing');
    panel = document.createElement('aside');
    panel.id = 'pt-editor';
    panel.dir = 'rtl';
    panel.setAttribute('aria-label', 'עורך הטקסטים של ProTrack');
    panel.innerHTML = `
      <div class="pt-row"><strong>עריכת טקסטים באתר</strong><small id="pt-count"></small></div>
      <small>לחצו על טקסט בדף, ערכו אותו כאן וראו מיד את התוצאה. הטיוטה נשמרת במכשיר הזה.</small>
      <div id="pt-current">בחרו טקסט בדף</div>
      <textarea id="pt-text" aria-label="תוכן הטקסט הנבחר" disabled></textarea>
      <div class="pt-row">
        <button type="button" id="pt-undo">ביטול פעולה</button>
        <button type="button" id="pt-reset">ניקוי טיוטה</button>
        <button type="button" id="pt-exit">סגירת עורך</button>
      </div>
      <div class="pt-row"><input id="pt-token" type="password" autocomplete="off" spellcheck="false" placeholder="אסימון GitHub לפרסום" aria-label="אסימון GitHub לפרסום">
        <button type="button" class="pt-publish" id="pt-publish">פרסום לכולם</button></div>
      <small>האסימון נשלח ישירות ל־GitHub בעת פרסום ואינו נשמר בדפדפן. נדרשת הרשאת Contents לריפוזיטורי של האתר.
      <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">יצירת אסימון</a></small>
      <div id="pt-status" role="status" aria-live="polite"></div>
    `;
    document.body.append(panel);
    textarea = panel.querySelector('#pt-text');
    statusNode = panel.querySelector('#pt-status');
    countNode = panel.querySelector('#pt-count');
    publishButton = panel.querySelector('#pt-publish');
    updateCount();
    for (const [id, el] of targets.entries()) {
      el.classList.add('pt-editable');
      el.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        choose(id);
      }, true);
    }
    textarea.addEventListener('input', () => edit(textarea.value));
    panel.querySelector('#pt-undo').onclick = () => {
      const last = history.pop();
      if (!last) return;
      if (last.before === null) edits.delete(last.id);
      else edits.set(last.id, last.before);
      paint(last.id);
      if (selected === last.id) textarea.value = edits.has(last.id) ? edits.get(last.id) : baseText(last.id);
      saveDraft(); updateCount();
    };
    panel.querySelector('#pt-reset').onclick = () => {
      if (!confirm('למחוק את כל השינויים בטיוטה במכשיר הזה?')) return;
      for (const id of edits.keys()) paintAfterReset(id);
      edits.clear(); history = []; saveDraft(); updateCount();
      if (selected >= 0) textarea.value = baseText(selected);
      status('הטיוטה נוקתה.');
    };
    panel.querySelector('#pt-exit').onclick = () => { location.hash = ''; location.reload(); };
    panel.querySelector('#pt-token').oninput = event => { token = event.target.value.trim(); updateCount(); };
    publishButton.onclick = publish;
    try {
      const saved = JSON.parse(localStorage.getItem(draftKey) || '[]');
      if (Array.isArray(saved)) for (const [id, value] of saved) {
        if (Number.isInteger(id) && id >= 0 && id < targets.length && typeof value === 'string') {
          edits.set(id, value); paint(id);
        }
      }
      updateCount();
      if (edits.size) status('הטיוטה השמורה נטענה.');
    } catch { status('לא ניתן לקרוא את הטיוטה השמורה.'); }
  }
  function paintAfterReset(id) {
    const value = edits.get(id);
    edits.delete(id);
    paint(id);
    edits.set(id, value);
  }
  async function publish() {
    if (!edits.size || !token || busy) return;
    busy = true; updateCount(); status('בודק הרשאה ומפרסם...');
    try {
      const headers = {Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json'};
      const repoResponse = await fetch(api, {headers});
      if (!repoResponse.ok) throw new Error('לא ניתן לבדוק הרשאות. בדקו את האסימון.');
      const repoInfo = await repoResponse.json();
      if (!repoInfo.permissions?.push) throw new Error('לאסימון אין הרשאת כתיבה לריפוזיטורי של האתר.');
      const fileResponse = await fetch(api + '/contents/published.json', {headers, cache: 'no-store'});
      if (!fileResponse.ok) throw new Error('לא ניתן לקרוא את קובץ התוכן ב־GitHub.');
      const file = await fileResponse.json();
      fileSha = file.sha;
      const remoteText = new TextDecoder().decode(Uint8Array.from(atob(file.content.replace(/\s/g, '')), c => c.charCodeAt(0)));
      const remote = JSON.parse(remoteText);
      const texts = remote && remote.version === 1 && remote.texts && typeof remote.texts === 'object' ? {...remote.texts} : {};
      for (const [id, value] of edits) texts[id] = value;
      const bytes = new TextEncoder().encode(JSON.stringify({version: 1, texts}, null, 2) + '\n');
      let binary = '';
      for (const byte of bytes) binary += String.fromCharCode(byte);
      const response = await fetch(api + '/contents/published.json', {
        method: 'PUT',
        headers: {...headers, 'Content-Type': 'application/json'},
        body: JSON.stringify({message: 'Publish landing page text edits', sha: fileSha, content: btoa(binary)})
      });
      if (!response.ok) {
        if (response.status === 409) throw new Error('הקובץ השתנה ב־GitHub. רעננו את הדף ונסו שוב.');
        throw new Error('הפרסום נכשל. בדקו את הרשאת Contents באסימון.');
      }
      localStorage.removeItem(draftKey);
      edits.clear(); history = []; updateCount();
      status('השינויים נשלחו ל־GitHub. האתר החי יתעדכן אחרי פרסום GitHub Pages.');
    } catch (error) { status(error.message || 'הפרסום נכשל. הטיוטה עדיין שמורה.'); }
    finally { busy = false; updateCount(); }
  }
  function openEditor() {
    if ((location.hash === '#editor' || new URLSearchParams(location.search).has('edit')) && !panel) buildEditor();
  }
  loadPublished().then(openEditor);
  window.addEventListener('hashchange', openEditor);
})();
