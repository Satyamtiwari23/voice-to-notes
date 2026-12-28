(() => {
  for (let k = 0; k < 32; k++) $('wave').append(el('i', { style: `animation-delay:${-(k * 0.37) % 2}s` }));
  const demo = [['command heading Database', '1. Database'], ['command sub Definition', 'I. Definition ★★★★★'],
    ['command roman list', 'i. …'], ['command algorithm', 'Algorithm: 1. Start']];
  let n = 0, c = 0;
  (function type() {
    const [said, made] = demo[n];
    $('heard').textContent = said.slice(0, ++c);
    if (c === 1) $('made').className = '';
    if (c < said.length) return setTimeout(type, 60);
    $('made').textContent = made; $('made').className = 'pop';
    n = (n + 1) % demo.length; c = 0; setTimeout(type, 1800);
  })();
  $('enter').onclick = () => $('home').classList.add('gone');
  $('goHome').onclick = () => $('home').classList.remove('gone');
})();
