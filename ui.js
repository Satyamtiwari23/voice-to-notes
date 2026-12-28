// Clean screen: tools live in the ☰ drawer, commands in their own drawer.
(() => {
  const menu = document.querySelector('aside:not(#help)'), help = $('help');
  menu.id = 'menu';
  menu.insertBefore(document.querySelector('header'), $('new'));
  menu.insertBefore($('typed'), $('new'));
  const btn = (id, text, label) => el('button', { id, textContent: text, ariaLabel: label });
  const burger = btn('burger', '☰', 'Menu'), cmd = btn('cmdBtn', 'Commands', 'Voice commands'), theme = btn('themeBtn', '◐', 'Light or dark theme');
  const shade = el('div', { id: 'shade' });
  document.body.append(el('nav', { id: 'top' }, burger, el('span'), cmd, theme), shade, el('div', { id: 'dock' }, $('mic'), $('stop')));
  const show = panel => {
    [menu, help].forEach(p => p.classList.toggle('open', p === panel && !p.classList.contains('open')));
    shade.classList.toggle('open', !!document.querySelector('aside.open'));
  };
  burger.onclick = () => show(menu);
  cmd.onclick = () => show(help);
  shade.onclick = () => show(null);
  menu.querySelectorAll('[data-say]').forEach(b => b.addEventListener('click', () => show(null)));
  const paint = t => { document.documentElement.dataset.theme = t; try { localStorage.setItem('theme', t); } catch {} };
  try { paint(localStorage.getItem('theme') || 'dark'); } catch { paint('dark'); }
  theme.onclick = () => paint(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  const speak = el('button', { id: 'speakNow', textContent: '🎤 Start speaking', onclick: () => { $('enter').click(); $('start').click(); } });
  $('home').append(speak);
})();
