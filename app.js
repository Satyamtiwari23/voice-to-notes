const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const KEY = 'voicenotes.v1';
let store = {}, id, S;
const msg = t => { $('msg').textContent = t; };

/* ---- storage ---- */
try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { msg('Saved notes could not be read'); }
const write = () => localStorage.setItem(KEY, JSON.stringify(store));
const isEmpty = d => !d.blocks.length && d.title === 'Untitled notes';
const label = d => d.title !== 'Untitled notes' ? d.title : d.blocks.find(b => b.type === 'h' && b.text)?.text || d.title;
function remove(keys) {
  keys.forEach(k => delete store[k]);
  try { write(); } catch { msg('Could not save the change'); }
  if (keys.includes(id)) open(Object.keys(store).sort((a, b) => store[b].updated - store[a].updated)[0]);
  else list();
}
function save() {
  const old = store[id], same = old && JSON.stringify([old.title, old.blocks]) === JSON.stringify([S.title, S.blocks]);
  store[id] = { title: S.title, blocks: structuredClone(S.blocks), updated: same ? old.updated : Date.now() };
  list();
  try { write(); $('saved').textContent = 'Saved ' + new Date().toLocaleTimeString(); }
  catch { $('saved').textContent = 'SAVE FAILED: download a backup'; }
  $('words').textContent = toText().split(/\s+/).filter(Boolean).length + ' words';
}
function open(key) {
  id = key || 'n' + Date.now(); S = Core.newState();
  if (store[id]) { S.title = store[id].title; S.blocks = structuredClone(store[id].blocks); S.active = S.blocks.length - 1; }
  render(); save(); list();
}
function list() {
  $('list').replaceChildren(...Object.entries(store).sort((a, b) => b[1].updated - a[1].updated)
    .map(([k, d]) => el('div', { className: 'note' },
      el('button', { textContent: label(d), className: k === id ? 'on' : '', onclick: () => open(k) }),
      el('button', { textContent: '🗑', title: 'Delete note', onclick: () => confirm('Delete "' + label(d) + '"?') && remove([k]) }))));
}

/* ---- editor ---- */
function field(obj, prop, i, tag = 'div', cls = '') {
  const e = el(tag, { className: cls, textContent: obj[prop], contentEditable: 'true', spellcheck: false });
  let dirty = false;
  e.onfocus = () => { dirty = false; S.active = i; };
  e.oninput = () => {
    if (!dirty) { Core.checkpoint(S); dirty = true; }  // one undo step per edit
    obj[prop] = e.innerText.replace(/\n$/, ''); save();
  };
  e.onkeydown = ev => {
    const item = Array.isArray(obj) && tag === 'li';
    if (ev.key === 'Backspace' && !e.innerText.trim() && (item || prop === 'text')) {
      ev.preventDefault(); Core.checkpoint(S);
      if (item) obj.splice(prop, 1);
      if (!item || !obj.length) Core.remove(S, i);
      update();
    } else if (ev.key === 'Enter' && !ev.shiftKey && (item || tag === 'td' || cls === 'grow' || cls === 'name')) {
      ev.preventDefault();
      if (!item) return e.blur();
      Core.checkpoint(S); obj.splice(prop + 1, 0, ''); update();
      $('doc').children[i].querySelectorAll('li')[prop + 1].focus();
    }
  };
  return e;
}
function render() {
  const nums = Core.numbering(S.blocks);
  $('title').textContent = S.title;
  $('doc').replaceChildren(...S.blocks.map((b, i) => {
    const d = el('section', { className: 'block ' + b.type + (i === S.active ? ' active' : '') });
    d.onmousedown = () => {
      S.active = i; S.mode = Core.modeOf(b); status();
      [...$('doc').children].forEach(x => x.classList.toggle('active', x === d));
    };
    const tool = (text, title, fn) => el('button', { textContent: text, title, onclick: () => { Core.checkpoint(S); fn(); update(); } });
    const tools = el('div', { className: 'tools' });
    if (b.type === 'h') tools.append(
      tool('←', 'Move up a level', () => { b.level = Math.max(1, b.level - 1); }),
      tool('→', 'Move down a level', () => { b.level = Math.min(3, b.level + 1); }),
      tool('Text', 'Turn into normal text', () => { S.blocks[i] = { type: 'p', text: b.text }; S.mode = 'normal'; }));
    if (b.type === 'p') tools.append(tool('Heading', 'Turn into a heading', () => { S.blocks[i] = { type: 'h', level: 1, text: b.text, stars: 0 }; }));
    tools.append(tool('✕', 'Delete', () => Core.remove(S, i)));
    ['b', 'i', 'u'].forEach(f => b[f] && d.classList.add('f-' + f));
    if (b.type === 'h') d.append(el('div', { className: 'head l' + Math.min(b.level, 4) + ' s' + b.stars },
      el('span', { textContent: nums[i] }), field(b, 'text', i, 'div', 'grow'), el('em', { textContent: '★'.repeat(b.stars) })));
    else if (b.type === 'p') d.append(field(b, 'text', i));
    else if (b.type === 'ul' || b.type === 'ol') d.append(el(b.type, b.type === 'ol' ? { type: b.style === 'roman' ? 'i' : b.style === 'alpha' ? 'a' : '1' } : {}, ...b.items.map((_, k) => field(b.items, k, i, 'li'))));
    else if (b.type === 'diagram') {
      d.style.height = b.lines * 28 + 'px';
      d.append(el('button', { textContent: 'Smaller', onclick: () => { Core.checkpoint(S); b.lines = Math.max(2, b.lines - 2); update(); } }),
        el('button', { textContent: 'Larger', onclick: () => { Core.checkpoint(S); b.lines += 2; update(); } }));
    } else if (b.type === 'table') {
      const tb = el('table', {}, ...b.rows.map((row, r) => el('tr', {}, ...row.map((_, c) => {
        const td = field(row, c, i, 'td', i === S.active && r === b.r && c === b.c ? 'cur' : '');
        td.addEventListener('focus', () => { b.r = r; b.c = c; S.mode = 'table'; status(); });
        return td;
      }))));
      d.append(tb);
    } else if (b.type === 'code') {
      const sel = el('select', {}, ...['Java', 'C++', 'C', 'Python', 'JavaScript', 'SQL'].map(x => el('option', { textContent: x })));
      sel.value = b.lang; sel.onchange = () => { b.lang = sel.value; save(); };
      d.append(sel, field(b, 'text', i, 'pre'));
    } else d.append(el('strong', { textContent: 'Algorithm: ' }), field(b, 'title', i, 'span', 'name'),
      el('ol', {}, ...b.steps.map((_, k) => field(b.steps, k, i, 'li'))));
    d.append(tools);
    return d;
  }));
  status();
}
const status = () => { $('mode').textContent = 'Mode: ' + S.mode; };
function update() { render(); save(); }
const APP = { pdf: 'pdf', print: 'pdf', word: 'docx', docx: 'docx', 'text file': 'txt', copy: 'copy', stop: 'stop', pause: 'pause', theme: 'themeBtn', menu: 'burger', commands: 'cmdBtn', home: 'goHome', 'new note': 'new' };
function say(text, button) {
  const app = text.trim().toLowerCase().replace(/[.!?]+$/, '').match(/^(?:command|slash|\/)\s*(.+)$/);
  if (app && APP[app[1]]) return $(APP[app[1]]).click();
  const r = button ? Core.handle(S, text, 'slash') : Core.speak(S, text);
  if (r === 'save') { save(); msg('Notes saved'); }
  else if (r === 'selectAll') getSelection().selectAllChildren($('doc'));
  else { msg(r); update(); document.querySelector('.active')?.scrollIntoView({ block: 'nearest' }); }
}
const fix = t => $('vocab').value.split('\n').reduce((out, line) => {
  const [wrong, right] = line.split('=').map(x => x?.trim());
  return wrong && right ? out.replace(new RegExp(wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), () => right) : out;
}, t);

/* ---- speech (replace this object to use another engine, e.g. Whisper) ---- */
const Speech = (() => {
  const API = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec, wanted = false, secs = 0;
  setInterval(() => { if (wanted) { secs++; $('time').textContent = Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'); } }, 1000);
  function begin() {
    let done = 0, heard = null;
    const phone = /Android/i.test(navigator.userAgent);
    const commit = x => {
      if (x.confidence) $('conf').textContent = 'Confidence ' + Math.round(x.confidence * 100) + '%';
      say(fix(x.transcript));
    };
    const r = rec = new API();
    r.lang = $('lang').value; r.continuous = !phone; r.interimResults = true;
    r.onresult = e => {
      let preview = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (!res.isFinal) preview += res[0].transcript;
        else if (phone) heard = res[0];  // keep only the latest, fullest version
        else if (i >= done) { // commit each final result exactly once
          done = i + 1;
          commit(res[0]);
        }
      }
      $('live').textContent = preview;
    };
    r.onerror = e => {
      if (['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported'].includes(e.error)) wanted = false;
      if (e.error !== 'no-speech') msg('Microphone error: ' + e.error + '. Your notes are safe.');
    };
    r.onend = () => { if (heard) { commit(heard); heard = null; $('live').textContent = ''; } if (r !== rec) return; if (wanted) setTimeout(() => wanted && r === rec && begin(), 300); else $('mic').classList.remove('live'); };
    r.start(); $('mic').classList.add('live');
  }
  return {
    start() { if (!API) return msg('Use Chrome or Edge: speech recognition is not supported here'); if (!wanted) { wanted = true; begin(); msg('Listening'); } },
    pause() { wanted = false; rec?.stop(); $('mic').classList.remove('live'); msg('Paused'); },
    stop() { wanted = false; secs = 0; rec?.stop(); msg('Stopped'); }
  };
})();

/* ---- export ---- */
function toText() {
  const nums = Core.numbering(S.blocks);
  return S.title + '\n\n' + S.blocks.map((b, i) =>
    b.type === 'h' ? '   '.repeat(b.level - 1) + nums[i] + ' ' + b.text + ' ' + '★'.repeat(b.stars) :
    b.type === 'p' ? b.text : b.type === 'code' ? b.text :
    b.type === 'ul' || b.type === 'ol' ? b.items.map((x, k) => Core.marker(b, k) + x).join('\n') :
    b.type === 'table' ? b.rows.map(r => r.join(' | ')).join('\n') :
    b.type === 'diagram' ? '\n'.repeat(b.lines) :
    'Algorithm: ' + b.title + '\n' + b.steps.map((x, k) => k + 1 + '. ' + x).join('\n')).join('\n\n');
}
function download(blob, ext) {
  const a = el('a', { href: URL.createObjectURL(blob), download: (S.title.replace(/[\\/:*?"<>|]/g, '') || 'notes') + '.' + ext });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function docxExport() {
  if (!window.docx) return msg('DOCX library did not load. Check internet and reload.');
  const D = window.docx, nums = Core.numbering(S.blocks);
  const P = (text, b = {}, extra = {}) => new D.Paragraph({ spacing: { after: 160 }, ...extra,
    children: String(text).split('\n').map((t, k) => new D.TextRun({ text: t, break: k ? 1 : 0, bold: b.b, italics: b.i, underline: b.u ? {} : undefined, font: b.font })) });
  const colors = ['FFFFFF', 'E5E7EB', 'FFE0B2', 'FFF6CC', 'FFEFB0', 'FFE58A'];
  const out = [P(S.title, { b: true })];
  S.blocks.forEach((b, i) => {
    if (b.type === 'h') out.push(P(nums[i] + ' ' + b.text + '  ' + '★'.repeat(b.stars), { b: true },
      { indent: { left: (b.level - 1) * 360 }, shading: b.stars ? { fill: colors[b.stars] } : undefined }));
    else if (b.type === 'p') out.push(P(b.text, b));
    else if (b.type === 'ul' || b.type === 'ol') b.items.forEach((x, k) => out.push(P(Core.marker(b, k) + x, b)));
    else if (b.type === 'table') out.push(new D.Table({ width: { size: 100, type: D.WidthType.PERCENTAGE },
      rows: b.rows.map(r => new D.TableRow({ children: r.map(c => new D.TableCell({ children: [P(c)] })) })) }), P(''));
    else if (b.type === 'diagram') for (let k = 0; k < b.lines; k++) out.push(P(''));
    else if (b.type === 'code') out.push(P(b.text, { font: 'Courier New' }));
    else out.push(P('Algorithm: ' + b.title, { b: true }), ...b.steps.map((x, k) => P(k + 1 + '. ' + x)));
  });
  download(await D.Packer.toBlob(new D.Document({ sections: [{ children: out }] })), 'docx');
}

/* ---- buttons ---- */
$('start').onclick = () => Speech.start();
$('mic').onclick = () => $('mic').classList.contains('live') ? Speech.pause() : Speech.start();
$('pause').onclick = () => Speech.pause();
$('stop').onclick = () => Speech.stop();
$('lang').onchange = () => { Speech.pause(); msg('Language changed. Press Start.'); };
document.querySelectorAll('[data-say]').forEach(b => b.onclick = () => say(b.dataset.say, true));
$('typed').onkeydown = e => { if (e.key === 'Enter') { say(e.target.value); e.target.value = ''; } };
$('title').oninput = e => { S.title = e.target.innerText.trim() || 'Untitled notes'; save(); list(); };
$('new').onclick = () => isEmpty(S) ? msg('This note is already blank') : open();
$('clean').onclick = () => remove(Object.keys(store).filter(k => k !== id && isEmpty(store[k])));
$('txt').onclick = () => download(new Blob([toText()], { type: 'text/plain' }), 'txt');
$('docx').onclick = docxExport;
$('pdf').onclick = () => print();
$('copy').onclick = () => navigator.clipboard.writeText(toText()).then(() => msg('Copied'), () => msg('Copy blocked by browser'));
$('backup').onclick = () => download(new Blob([JSON.stringify({ title: S.title, blocks: S.blocks })], { type: 'application/json' }), 'json');
$('restore').onchange = async e => {
  try {
    const d = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(d.blocks)) throw 0;
    const key = 'n' + Date.now(); store[key] = { ...d, updated: Date.now() }; open(key);
  } catch { msg('That is not a VoiceNotes backup file'); }
  e.target.value = '';
};
$('revise').onchange = e => document.body.classList.toggle('revise', e.target.checked);
try { $('vocab').value = localStorage.getItem('vocab') || ''; } catch {}
$('vocab').oninput = e => { try { localStorage.setItem('vocab', e.target.value); } catch {} };
open(Object.keys(store).sort((a, b) => store[b].updated - store[a].updated)[0]);
// Revision view: hide sections whose main heading or subheading is rated below 4 stars.
new MutationObserver(() => {
  let keep = false, level = 9;
  [...$('doc').children].forEach((d, i) => {
    const b = S.blocks[i];
    if (b.type === 'h') {
      if (b.stars >= 4) { keep = true; level = b.level; }
      else if (b.level <= level) { keep = false; level = 9; }
    }
    d.classList.toggle('minor', !keep);
  });
}).observe($('doc'), { childList: true });
render();
