const assert = require('assert');
const Core = require('./core.js');
const s = Core.newState(), say = (...a) => a.forEach(t => Core.handle(s, t));

say('New heading.', 'Introduction', 'new subheading', 'Definition', 'new sub-subheading', 'First',
    'next subsubheading', 'Second', 'नया सबहेडिंग', 'Types', 'new subsubheading', 'x', 'Naya heading banao', 'Working', 'new subheading');
assert.deepStrictEqual(Core.numbering(s.blocks), ['1.', 'I.', 'a.', 'b.', 'II.', 'a.', '2.', 'I.']);

say('the next heading of this chapter is important for us');
assert.strictEqual(s.blocks.at(-1).type, 'h'); // fills the empty title, not a command

say('make a table of 5 rows and 3 columns', 'Fill at 1,1 this: Student Name', 'fill at row 2 column 1 Asha', 'fill at 13 this Marks', 'next cell');
const t = s.blocks.at(-1);
assert.deepStrictEqual([t.rows.length, t.rows[0][0], t.rows[1][0], t.rows[0][2]], [5, 'Student Name', 'Asha', 'Marks']);
say('end table', 'start algorithm', 'Start', 'Step 2: initialize low and high', 'end algorithm');
assert.deepStrictEqual(s.blocks.at(-1).steps, ['Start', 'initialize low and high']);
say('undo', 'undo');
assert.strictEqual(s.blocks.at(-1).steps.length, 1);
const h = Core.newState(), run = (...a) => a.forEach(x => Core.handle(h, x, true));
run('Heading.', 'Graphs', 'new heading Hamiltonian Cycle', 'next sub heading Definition', '5 stars', 'start algorithm', 'new heading Trees');
assert.deepStrictEqual(h.blocks.filter(b => b.type === 'h').map(b => b.text), ['Graphs', 'Hamiltonian Cycle', 'Definition', 'Trees']);
assert.strictEqual(h.blocks[2].stars, 5);
const g = Core.newState();
Core.handle(g, 'heading hamiltonians cycle');
assert.deepStrictEqual([g.blocks[0].type, g.blocks[0].text], ['h', 'Hamiltonians cycle']);
const d = Core.newState(), go = (...a) => a.forEach(x => Core.handle(d, x));
go('heading', 'heading', 'new heading');
assert.strictEqual(d.blocks.length, 1);
go('delete this');
assert.strictEqual(d.blocks.length, 0);
go('bullet point', 'one item'); d.blocks.push({ type: 'p', text: '' }); d.active = 1;
go('after clicking elsewhere');  // used to crash
assert.strictEqual(d.blocks[1].text, 'after clicking elsewhere');
const v = Core.newState(), sp = (...a) => a.forEach(x => Core.speak(v, x));
sp('slash heading graphs', 'heading is just a word here', 'Slash sub Definition', '/subsub Example', 'slash 5 stars');
assert.deepStrictEqual(Core.numbering(v.blocks).filter(Boolean), ['1.', 'I.', 'a.']);
assert.strictEqual(v.blocks[1].text, 'heading is just a word here');
assert.strictEqual(v.blocks.at(-1).stars, 5);
sp('slash roman list', 'first', 'second slash alphabetical list third', 'slash table 2 by 3', 'slash fill 1,1 Name');
const lists = v.blocks.filter(b => b.type === 'ol');
assert.deepStrictEqual(lists.map(b => [b.style, b.items]), [['roman', ['first', 'second']], ['alpha', ['third']]]);
assert.strictEqual(v.blocks.at(-1).rows[0][0], 'Name');
sp('slash algorithm', 'start', 'slash heading Trees');
assert.strictEqual(v.blocks.at(-1).text, 'Trees');
const w = Core.newState(), sw = (...a) => a.forEach(x => Core.speak(w, x));
sw('slash heading slash roman Graphs', 'slash heading Trees', 'slash sub slash number', 'Types');
assert.deepStrictEqual(Core.numbering(w.blocks), ['I.', 'II.', '1.']);
assert.deepStrictEqual(w.blocks.map(b => b.text), ['Graphs', 'Trees', 'Types']);
sw('some text', 'slash number', 'item');
assert.deepStrictEqual(w.blocks.at(-1).items, ['item']);
const f = Core.newState(), sf = (...a) => a.forEach(x => Core.speak(f, x));
sf('command heading Graphs', 'flash sub Types', 'flas 5 stars', 'flash flash paragraph', 'flash memory is fast');
assert.deepStrictEqual(f.blocks.map(b => b.type), ['h', 'h', 'p']);
assert.strictEqual(f.blocks[1].stars, 5);
assert.strictEqual(f.blocks[2].text, 'flash memory is fast');
const m = Core.newState(), sm = (...a) => a.forEach(x => Core.speak(m, x));
sm('command heading A', 'command sab B', 'command sab sab C', 'command suubsub D', 'command sub heading E', 'command level 3 F', 'command heading command roman G');
assert.deepStrictEqual(m.blocks.map(b => b.level), [1, 2, 3, 3, 2, 3, 1]);
assert.deepStrictEqual(m.blocks.map(b => b.text), ['A', 'B', 'C', 'D', 'E', 'F', 'G']);
console.log('All tests passed');
