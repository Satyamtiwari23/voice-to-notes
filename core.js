/* Core: document model, voice commands, numbering. No DOM here, so it can be tested in Node. */
const Core = (() => {
  const newState = () => ({ title: 'Untitled notes', blocks: [], mode: 'normal', active: -1, past: [], future: [] });
  const snap = s => JSON.stringify([s.title, s.blocks, s.mode, s.active]);
  const restore = (s, j) => { [s.title, s.blocks, s.mode, s.active] = JSON.parse(j); };
  const checkpoint = s => { s.past.push(snap(s)); if (s.past.length > 200) s.past.shift(); s.future = []; };
  function travel(s, from, to) { if (!from.length) return false; to.push(snap(s)); restore(s, from.pop()); return true; }

  // Numbering is computed from block order, so it can never duplicate.
  function numbering(blocks) {
    const c = [], styles = [];  // a chosen style carries on to later headings of that level
    const roman = n => [[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]
      .reduce((out, [v, r]) => { while (n >= v) { out += r; n -= v; } return out; }, '');
    const alpha = n => (n > 26 ? alpha(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(97 + (n - 1) % 26);
    return blocks.map(b => {
      if (b.type !== 'h') return '';
      const L = b.level;
      c.length = L;                       // reset deeper counters
      c[L - 1] = (c[L - 1] || 0) + 1;
      const n = c[L - 1];
      if (b.style) styles[L] = b.style;
      const style = styles[L];
      if (style) return style === 'bullet' ? '•' : (style === 'roman' ? roman(n) : style === 'alpha' ? alpha(n) : n) + '.';
      return L === 1 ? n + '.' : L === 2 ? roman(n) + '.' : L === 3 ? alpha(n) + '.' : '(' + n + ')';
    });
  }

  const NUM = { one:1,two:2,to:2,too:2,three:3,four:4,for:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,
    'एक':1,'दो':2,'तीन':3,'चार':4,'पांच':5,'पाँच':5,ek:1,do:2,teen:3,char:4,paanch:5 };
  const toNum = w => NUM[w] || +w || 0;
  const clean = t => t.toLowerCase().replace(/[.!?।,]+$/g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();

  // A command must be the WHOLE phrase, so normal lecture sentences stay as text.
  const R = p => new RegExp('^(?:' + p + ')$');
  const COMMANDS = [
    ['h3', R('(new|next|naya|agla|नया|अगला|न्यू|नेक्स्ट) (sub ?sub ?heading|सब ?सब ?हेडिंग)( banao| बनाओ)?')],
    ['h2', R('(new|next|naya|agla|नया|अगला|न्यू|नेक्स्ट) (sub ?heading|सब ?हेडिंग)( banao| बनाओ)?')],
    ['h1', R('(new|next|naya|agla|नया|अगला|न्यू|नेक्स्ट) (heading|हेडिंग)( banao| बनाओ)?')],
    ['diagram', R('(leave (a )?space for (the )?diagram|diagram space|diagram (ke liye|के लिए) (jagah|जगह) (chhodo|chodo|छोड़ो)|(yahan|यहां|यहाँ) (diagram|डायग्राम) (banana hai|बनाना है))')],
    ['codeStart', R('program|start program|write a program|code section|प्रोग्राम|प्रोग्राम शुरू करो')],
    ['algoStart', R('algorithm|write algorithm|start algorithm|एल्गोरिथम|एल्गोरिथ्म')],
    ['end', R('(end|close) (program|algorithm|table|list)|(program|algorithm|table|list) (khatam|band karo|खत्म|बंद करो)')],
    ['ul', R('bullet point|bullet list|बुलेट पॉइंट')],
    ['ol', R('numbered list|number list')],
    ['roman', R('roman list')], ['alpha', R('alphabet list')],
    ['para', R('new paragraph|naya paragraph|नया पैराग्राफ')],
    ['line', R('new line|nayi line|नई लाइन')],
    ['b', R('bold this|isko bold karo|इसको बोल्ड करो')],
    ['i', R('italic this|isko italic karo')],
    ['u', R('underline this|isko underline karo|इसको अंडरलाइन करो')],
    ['undo', R('undo( last action)?|wapas lo|वापस लो')],
    ['redo', R('redo|phir se karo')],
    ['delBlock', R('(delete|remove) (this|it|block|heading|this heading|this block)|isko (delete karo|hatao)|(इसको|इसे) हटाओ')],
    ['delPara', R('delete last paragraph|last paragraph delete karo|पिछला पैराग्राफ हटाओ')],
    ['save', R('save notes?|notes save karo|नोट्स सेव करो')],
    ['selectAll', R('select all|sab select karo')],
    ['addRow', R('add (a )?row')], ['delRow', R('delete (this )?row')],
    ['addCol', R('add (a )?column')], ['delCol', R('delete (this )?column')],
    ['nextCell', R('(go to )?next cell|agla cell')], ['nextRow', R('next row|agli row')],
    ['clearCell', R('clear (this )?cell')], ['delTable', R('delete table')]
  ];
  const STARS = { 'five stars':5,'golden star':5,'very important':4,'four stars':4,'three stars':3,'important':3,
    'two stars':2,'moderate':2,'one star':1,'low priority':1,'बहुत महत्वपूर्ण':4,'महत्वपूर्ण':3 };
  const PUNCT = [[/\s*\b(full stop)\b|\s*पूर्ण विराम/gi, '.'], [/\s*\bcomma\b/gi, ','], [/\s*\bquestion mark\b/gi, '?']];
  const SYMBOLS = [['open bracket','('],['close bracket',')'],['open brace','{'],['close brace','}'],['open square','['],
    ['close square',']'],['semicolon',';'],['double equals','=='],['equals','='],['less than','<'],['greater than','>'],['plus','+'],['minus','-']];

  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const modeOf = b => (b && { table: 'table', code: 'code', algo: 'algo', ul: 'list', ol: 'list' }[b.type]) || 'normal';
  function remove(s, i) {
    s.blocks.splice(i, 1);
    s.active = Math.min(i, s.blocks.length) - 1;
    if (s.active < 0 && s.blocks.length) s.active = 0;
    s.mode = 'normal';
  }
  const last = s => s.blocks[s.blocks.length - 1];
  const push = (s, b) => { s.blocks.push(b); s.active = s.blocks.length - 1; return b; };
  const current = s => s.blocks[s.active];
  function move(t, step) {
    const cols = t.rows[0].length, total = t.rows.length * cols;
    const n = Math.min(total - 1, t.r * cols + t.c + step);
    t.r = Math.floor(n / cols); t.c = n % cols;
  }

  function run(s, cmd) {
    const t = s.mode === 'table' ? current(s) : null;
    if (/^h\d$/.test(cmd)) { s.mode = 'normal'; const b = current(s); if (b && b.type === 'h' && !b.text) b.level = +cmd[1]; else push(s, { type: 'h', level: +cmd[1], text: '', stars: 0 }); }
    else if (cmd === 'delBlock') {
      const b = current(s);
      if (!b) return 'Nothing to delete';
      if (s.mode === 'code' && b.text) b.text = b.text.split('\n').slice(0, -1).join('\n');
      else if (s.mode === 'algo' && b.steps.length) b.steps.pop();
      else if (s.mode === 'list' && b.items.length) b.items.pop();
      else remove(s, s.active);
    }
    else if (cmd === 'diagram') { s.mode = 'normal'; push(s, { type: 'diagram', lines: 6 }); }
    else if (cmd === 'codeStart') { s.mode = 'code'; push(s, { type: 'code', lang: 'Java', text: '' }); }
    else if (cmd === 'algoStart') { s.mode = 'algo'; push(s, { type: 'algo', title: '', steps: [] }); }
    else if (cmd === 'end') s.mode = 'normal';
    else if (['ul', 'ol', 'roman', 'alpha'].includes(cmd)) { s.mode = 'list'; push(s, cmd === 'ul' || cmd === 'ol' ? { type: cmd, items: [] } : { type: 'ol', style: cmd, items: [] }); }
    else if (cmd === 'para') { s.mode = 'normal'; push(s, { type: 'p', text: '' }); }
    else if (cmd === 'line') { const b = current(s); if (b && 'text' in b) b.text += '\n'; }
    else if ('biu'.includes(cmd)) { const b = current(s); if (b) b[cmd] = !b[cmd]; }
    else if (cmd === 'delPara') { const i = s.blocks.map(b => b.type).lastIndexOf('p'); if (i >= 0) { s.blocks.splice(i, 1); s.active = s.blocks.length - 1; s.mode = 'normal'; } }
    else if (!t) return 'This works only inside a table';
    else if (cmd === 'addRow') t.rows.push(t.rows[0].map(() => ''));
    else if (cmd === 'addCol') t.rows.forEach(r => r.push(''));
    else if (cmd === 'delRow' && t.rows.length > 1) { t.rows.splice(t.r, 1); t.r = Math.min(t.r, t.rows.length - 1); }
    else if (cmd === 'delCol' && t.rows[0].length > 1) { t.rows.forEach(r => r.splice(t.c, 1)); t.c = Math.min(t.c, t.rows[0].length - 1); }
    else if (cmd === 'nextCell') move(t, 1);
    else if (cmd === 'nextRow') { t.r = Math.min(t.rows.length - 1, t.r + 1); t.c = 0; }
    else if (cmd === 'clearCell') t.rows[t.r][t.c] = '';
    else if (cmd === 'delTable') { s.blocks.splice(s.active, 1); s.active = s.blocks.length - 1; s.mode = 'normal'; }
    return '';
  }

  // Returns a status message. commandOnly = unknown speech is ignored.
  function handle(s, raw, how) {
    const said = raw.trim();
    let key = clean(said)
      .replace(/\b(new|next|sub) hitting\b/, '$1 heading').replace(/headings\b/, 'heading')
      .replace(/^(nayi|a new|add new|add a|add) (?=(sub ?)*(main )?heading)/, 'new ')
      .replace(/^(start|end|close|stop) the /, '$1 ').replace(/^stop (?=program|algorithm|table|list)/, 'end ')
      .replace(/^bullet points$/, 'bullet point');
    if (!key) return '';
    if (how === 'literal') return write(s, said);
    const h = key.match(/^((?:new|next|naya|agla|नया|अगला|न्यू|नेक्स्ट) )?((?:(?:sub|सब) ?){0,2})(?:main )?(?:heading|हेडिंग)(?: (?:banao|बनाओ))?(?: (.+))?$/);
    if (h) {
      const title = h[3] || '', n = title ? title.split(' ').length : 0;
      const sentence = /^(of|is|are|was|in|for|we|will|should)\b/.test(title) || n > 8;
      const coding = how !== 'slash' && ['code', 'algo'].includes(s.mode);
      // Inside code/algorithm, "new" or "next" is needed in front.
      if (!sentence && (h[1] || !coding)) {
        checkpoint(s); run(s, 'h' + ((h[2].match(/sub|सब/g) || []).length + 1));
        if (n) current(s).text = said.replace(/-/g, ' ').split(/\s+/).slice(-n).join(' ').replace(/[.!?।]+$/, '');
        if (n) current(s).text = cap(current(s).text);
        return 'Heading added';
      }
    }
    if (/^(undo( last action)?|wapas lo|वापस लो)$/.test(key)) return travel(s, s.past, s.future) ? 'Undone' : 'Nothing to undo';
    if (/^(redo|phir se karo)$/.test(key)) return travel(s, s.future, s.past) ? 'Redone' : 'Nothing to redo';
    const found = COMMANDS.find(([, re]) => re.test(key));
    if (found) {
      if (found[0] === 'save' || found[0] === 'selectAll') return found[0];
      // Inside a program or algorithm, only "end ..." and "new line" act as commands.
      if (how === 'slash' || !['code', 'algo'].includes(s.mode) || ['end', 'line', 'delBlock'].includes(found[0])) {
        checkpoint(s); return run(s, found[0]) || 'Command: ' + key;
      }
    }
    const num = key.match(/^([1-5]) ?stars?$/);
    const stars = num ? +num[1] : STARS[key];
    if (stars) {
      const h = [...s.blocks.slice(0, s.active + 1)].reverse().find(b => b.type === 'h');
      if (!h) return 'Create a heading first';
      checkpoint(s); h.stars = stars; return 'Importance set';
    }
    const n = '(\\d+|[a-z]+|[\u0900-\u097F]+)';
    let m = key.match(new RegExp('^(?:(?:make|create|insert|add) )?(?:a )?table (?:of |with )?' + n + ' rows? (?:and )?' + n + ' columns?$'));
    if (m) {
      const r = toNum(m[1]), c = toNum(m[2]);
      if (!r || !c || r > 50 || c > 12) return 'Use 1-50 rows and 1-12 columns';
      checkpoint(s); s.mode = 'table';
      push(s, { type: 'table', r: 0, c: 0, rows: Array.from({ length: r }, () => Array(c).fill('')) });
      return 'Table created';
    }
    m = said.match(/^(?:fill|feel) (?:at )?(?:row )?(\d+|one|two|three|four|five)(?:\s*,\s*|\s+column\s+|\s+)(\d+|one|two|three|four|five)\s*(?:this)?\s*:?\s*(.*)$/i)
      || said.match(/^fill (?:at )?(\d)(\d)\s+(?:this)?\s*:?\s*(.*)$/i);
    if (m) {
      const t = current(s), r = toNum(m[1].toLowerCase()) - 1, c = toNum(m[2].toLowerCase()) - 1;
      if (s.mode !== 'table' || !t.rows[r] || t.rows[r][c] === undefined) return 'That cell does not exist';
      checkpoint(s); t.r = r; t.c = c; t.rows[r][c] = m[3].replace(/\.$/, ''); return 'Cell filled';
    }
    return how === 'slash' ? 'Unknown command: ' + said : write(s, said);
  }

  function write(s, said) {
    checkpoint(s);
    let text = PUNCT.reduce((a, [re, v]) => a.replace(re, v), said);
    const b = current(s);
    s.mode = modeOf(b);
    if (s.mode === 'table') b.rows[b.r][b.c] = (b.rows[b.r][b.c] + ' ' + text).trim();
    else if (s.mode === 'code') {
      SYMBOLS.forEach(([w, v]) => { text = text.replace(new RegExp('\\b' + w + '\\b', 'gi'), v); });
      text = text.replace(/^(tab|indent) /i, '    ');
      b.text += (b.text ? '\n' : '') + text;
    } else if (s.mode === 'algo') b.steps.push(text.replace(/^step\s*\S+\s*[:.]?\s*/i, ''));
    else if (s.mode === 'list') b.items.push(text);
    else if (b && b.type === 'h' && !b.text) b.text = cap(text.replace(/\.$/, ''));
    else if (b && b.type === 'p' && b === last(s)) b.text += (b.text && !b.text.endsWith('\n') ? ' ' : '') + text;
    else push(s, { type: 'p', text });
    return '';
  }
  // alias list | command | may be followed by content
  const SLASH = [
    ['heading|main heading|हेडिंग', 'new heading', 1], ['sub|sub heading|subheading|सबहेडिंग', 'new subheading', 1],
    ['subsub|sub sub|subsubheading|sub subheading|sub sub heading', 'new subsubheading', 1],
    ['bullet|bullet list|bullet point', 'bullet point', 1], ['number list|numbered list', 'numbered list', 1],
    ['roman list', 'roman list', 1], ['alphabetical list|alphabetic list|alphabet list|abc list', 'alphabet list', 1],
    ['paragraph|new paragraph', 'new paragraph', 1], ['program|code', 'start program', 1], ['algorithm', 'start algorithm', 1],
    ['end|end list|end table|end program|end code|end algorithm', 'end list'], ['diagram', 'diagram space'],
    ['line|new line', 'new line'], ['bold', 'bold this'], ['italic', 'italic this'], ['underline', 'underline this'],
    ['delete', 'delete this'], ['save', 'save notes']
  ].flatMap(([names, cmd, takes]) => names.split('|').map(name => ({ name, cmd, takes })))
    .sort((x, y) => y.name.length - x.name.length);

  function one(s, part) {
    const W = '(?:slash|slas|flas|flash|slush|command|स्लैश|फ्लैश|कमांड)';
    const m = part.match(new RegExp('^(/|' + W + '(?:\\s+' + W + ')*(?=\\s|$))\\s*(.*)$', 'i'));
    // Unsure words such as "flash" stay as text unless a real command follows ("flash memory").
    const strict = /^(\/|slash\b|स्लैश)/i.test(part);
    if (!m) return handle(s, part, 'literal');
    let words = m[2].trim().split(/[\s-]+/);
    const subLike = /^(?:(?:s[aou]{1,2}[bp]s?|सब)(?:heading)?)+$/i;
    let count = 0, used = 0;
    while (words[used] && subLike.test(clean(words[used]))) count += clean(words[used++]).match(/s[aou]{1,2}[bp]|सब/g).length;
    if (count) words = [count > 1 ? 'subsub' : 'sub', ...words.slice(used + (/^heading$/i.test(clean(words[used] || '')) ? 1 : 0))];
    const level = clean(words.slice(0, 2).join(' ')).match(/^level (1|one|2|two|to|too|3|three)$/);
    if (level) words.splice(0, 2, { 1: 'heading', 2: 'sub', 3: 'subsub' }[{ one: 1, two: 2, to: 2, too: 2, three: 3 }[level[1]] || level[1]]);
    const key = clean(words.join(' '));
    // "slash heading slash roman": a style word right after a heading sets how it is numbered.
    const st = key.match(/^(number|numbers|numbered|roman|alphabet|alphabetical|abc|bullet)(?! list| point)(?: (.+))?$/);
    if (st) {
      const style = /^num/.test(st[1]) ? 'number' : /^(alpha|abc)/.test(st[1]) ? 'alpha' : st[1];
      const h = current(s);
      if (h && h.type === 'h' && (!h.text || (style !== 'bullet' && !st[2]))) {
        checkpoint(s); h.style = style;
        if (st[2]) handle(s, words.slice(1).join(' '), 'literal');
        return 'Heading style: ' + style;
      }
      const result = handle(s, { number: 'numbered list', roman: 'roman list', alpha: 'alphabet list', bullet: 'bullet point' }[style], 'slash');
      if (st[2]) handle(s, words.slice(1).join(' '), 'literal');
      return result;
    }
    const hit = SLASH.find(x => (key + ' ').startsWith(x.name + ' ') && (x.takes || key === x.name));
    if (hit) {
      const result = handle(s, hit.cmd, 'slash');
      const content = words.slice(hit.name.split(' ').length).join(' ');
      if (content) handle(s, content, 'literal');
      return result;
    }
    const t = key.match(/^table (?:of )?(\S+) (?:rows? )?(?:(?:by|and|x|into) )?(\S+?)(?: columns?)?$/);
    const result = handle(s, t ? `table ${t[1]} rows ${t[2]} columns` : m[2], 'slash');
    return !strict && result.startsWith('Unknown command') ? handle(s, part, 'literal') : result;
  }
  // "... some text slash heading Graphs" is split, so no pause is needed before a command.
  const speak = (s, raw) => raw.trim().split(/\s+(?=slash\b|\/(?=[a-z])|command (?:heading|level|s[au]+b\w*|number|roman|alphabet\w*|bullet|end|table|program|algorithm|[1-5] stars?|(?:one|two|three|four|five) stars?)\b)/i).map(p => one(s, p)).pop();
  const marker = (b, k) => {
    if (b.type === 'ul') return '• ';
    if (b.style === 'roman') return ['i','ii','iii','iv','v','vi','vii','viii','ix','x','xi','xii','xiii','xiv','xv','xvi','xvii','xviii','xix','xx'][k] + '. ';
    return (b.style === 'alpha' ? String.fromCharCode(97 + k % 26) : k + 1) + '. ';
  };
  return { speak, marker, newState, handle, numbering, checkpoint, travel, remove, modeOf };
})();
if (typeof module !== 'undefined') module.exports = Core;
