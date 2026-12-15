import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addLogEntry, asPlainMarkdown, localDate, logHeading, tickProperty, type LogEntry } from '../src/cookingLog.ts';

const cook = (date: string, more: Partial<LogEntry> = {}): LogEntry => (
	{ date, madeBy: '', rating: '', changes: '', howItWent: '', nextTime: '', ...more }
);
const blank = (date: string, marks = '###') => `${marks} ${date}
- **Made by:**
- **Rating:** /5
- **Changes:**
- **How it went:**
- **Next time:**
`;
const add = (note: string, date: string, heading = 'Cooking Log') => addLogEntry(note, heading, cook(date));
const order = (note: string) => [...note.matchAll(/^#+ (\d{4}-\d{2}-\d{2}.*)$/gm)].map((match) => match[1]);

/** Whether `after` is `before` with one piece of text put in. */
function onlyInserted(before: string, after: string): boolean {
	let same = 0;
	while (same < before.length && before[same] === after[same]) same++;
	return after.length > before.length && after.endsWith(before.slice(same));
}

test('starts a log at the end of a note without one', () => {
	assert.equal(add('# Soup\n\nStir.\n', '2026-12-15'), `# Soup\n\nStir.\n\n## Cooking Log\n\n${blank('2026-12-15')}`);
	assert.equal(add('Stir.', '2026-12-15'), `Stir.\n\n## Cooking Log\n\n${blank('2026-12-15')}`);
	assert.equal(add('', '2026-12-15'), `## Cooking Log\n\n${blank('2026-12-15')}`);
});

test('writes what was typed', () => {
	const entry = cook('2026-12-15', { madeBy: 'Sam', rating: '4', changes: 'Less salt', howItWent: 'Good\nA bit dry', nextTime: 'More stock' });
	assert.ok(addLogEntry('', 'Cooking Log', entry).endsWith(`### 2026-12-15
- **Made by:** Sam
- **Rating:** 4/5
- **Changes:** Less salt
- **How it went:** Good
  A bit dry
- **Next time:** More stock
`));
});

test('puts the first entry below the button and above a divider', () => {
	const top = '## Cooking Log\n```recipe-log\n```\n';
	const footer = '\n---\n*Source: a book*\n';
	assert.equal(add(top + footer, '2026-12-15'), `${top}\n${blank('2026-12-15')}${footer}`);
});

test('keeps entries newest first, including two on one day', () => {
	let note = '## Cooking Log\n\nOur notes.\n\n## Source\n\nA book.\n';
	for (const date of ['2026-03-01', '2026-12-15', '2025-01-01', '2026-06-01']) note = add(note, date);
	assert.deepEqual(order(note), ['2026-12-15', '2026-06-01', '2026-03-01', '2025-01-01']);
	assert.ok(note.indexOf('Our notes.') < note.indexOf('2026-12-15') && note.indexOf('2025-01-01') < note.indexOf('## Source'));
	const again = addLogEntry(note, 'Cooking Log', cook('2026-06-01', { madeBy: 'Second' }));
	assert.deepEqual(order(again), ['2026-12-15', '2026-06-01', '2026-06-01', '2026-03-01', '2025-01-01']);
	assert.ok(again.indexOf('Second') < again.indexOf('2026-06-01', again.indexOf('2026-06-01') + 1));
});

test('leaves hand-edited entries and their photos alone', () => {
	const note = `## cooking log ##

#### 2026-05-01 (birthday)
Burnt it. ![[burnt.jpg]]
- **Rating:** 2

#### [[2026-04-01]]
* ok

#### Ideas
Try lime.

# Other
`;
	const newer = add(note, '2026-06-01');
	assert.equal(newer, note.replace('#### 2026-05-01', `${blank('2026-06-01', '####')}\n#### 2026-05-01`));
	const between = add(note, '2026-04-15');
	assert.equal(between, note.replace('#### [[2026', `${blank('2026-04-15', '####')}\n#### [[2026`));
	const oldest = add(note, '2026-01-01');
	assert.equal(oldest, note.replace('# Other', `${blank('2026-01-01', '####')}\n# Other`));
});

test('keeps Windows line endings', () => {
	for (const note of ['# Soup\r\n\r\nStir.\r\n', '## Cooking Log\r\n\r\n### 2026-01-01\r\nGood\r\n']) {
		const after = addLogEntry(note, 'Cooking Log', cook('2026-12-15', { howItWent: 'One\nTwo' }));
		assert.ok(!/[^\r]\n/.test(after));
		assert.ok(onlyInserted(note, after));
	}
});

test('ignores headings in code, comments and properties', () => {
	const decoys = [
		'```markdown\n## Cooking Log\n### 2020-01-01\n```\n',
		'~~~~\n```\n## Cooking Log\n~~~\n~~~~\n',
		'> ```\n> x\n> ```\n\n    ## Cooking Log\n',
		'%%\n## Cooking Log\n%%\n',
		'<!--\n## Cooking Log\n-->\n',
		'---\nnote: |\n  x\n# Cooking Log\n---\n',
		'Use `%%` and 100%% here.\n',
		'- ```\n  ## Cooking Log\n  ```\n',
		'- a\n\n\t## Cooking Log\n\t```\n\t## Cooking Log\n\t```\n',
		'> ## Cooking Log\n> <!--\n',
		'$$\n# Cooking Log\n$$\n',
		'<div>\n## Cooking Log\n</div>\n',
		'<pre>\n\n## Cooking Log\n</pre>\n',
	];
	for (const decoy of decoys) {
		assert.equal(add(decoy, '2026-12-15'), `${decoy}\n## Cooking Log\n\n${blank('2026-12-15')}`, decoy);
		const real = `${decoy}\n## Cooking Log\n\n${blank('2026-01-01')}`;
		assert.equal(add(real, '2026-12-15'), real.replace('### 2026-01-01', `${blank('2026-12-15')}\n### 2026-01-01`), decoy);
	}
});

test('a code block inside the log is not mistaken for an entry', () => {
	const note = '## Cooking Log\n\n```\n### 2020-01-01\n## Next\n```\n\n## Next\n';
	assert.equal(add(note, '2026-12-15'), note.replace('\n## Next\n', '\n## Next\n').replace(/\n## Next\n$/, `\n${blank('2026-12-15')}\n## Next\n`));
});

test('understands underlined headings', () => {
	const note = 'Cooking Log\n---\n\nHello\n\nSource\n===\n\n### 2020-01-01\n';
	assert.equal(add(note, '2026-12-15'), note.replace('Source', `${blank('2026-12-15')}\nSource`));
	const list = '## Cooking Log\n\n### 2026-05-01\n- one\n  two\n---\nfooter\n';
	assert.equal(add(list, '2026-01-01'), list.replace('---\n', `\n${blank('2026-01-01')}\n---\n`));
});

test('refuses to add to a note where the entry would be hidden', () => {
	assert.throws(() => add('```\nnever closed\n', '2026-12-15'), /code block that never ends, starting on line 1\./);
	assert.throws(() => add('$$\nx\n', '2026-12-15'), /formula that never ends/);
	assert.throws(() => add('<!-- never closed\n', '2026-12-15'), /comment that never ends/);
	assert.throws(() => add('', ''), /Choose a date/);
	const below = `## Cooking Log\n\n## Next\n\`\`\`\nnever closed\n`;
	assert.equal(add(below, '2026-12-15'), below.replace('## Next', `${blank('2026-12-15')}\n## Next`));
});

test('uses the heading from the settings', () => {
	assert.equal(logHeading(' ## Our  log ## '), 'Our log');
	assert.equal(logHeading('##'), '');
	const note = add('## Cooking Log\n', '2026-12-15', '## Our log');
	assert.equal(note, `## Cooking Log\n\n## Our log\n\n${blank('2026-12-15')}`);
	assert.deepEqual(order(add(note, '2026-12-16', 'our LOG')), ['2026-12-16', '2026-12-15']);
});

test('typed text stays plain text', () => {
	const typed: [string, string][] = [
		['1/2 cup, 350°F & 20 min!', '1/2 cup, 350°F & 20 min!'],
		['https://example.com/a_b#c', 'https://example.com/a_b#c'],
		['`=1` [[x]] *b* _i_ <b> $x$ a|b', '\\`=1\\` \\[\\[x\\]\\] \\*b\\* \\_i\\_ \\<b> \\$x\\$ a\\|b'],
		['#tag (#tag) %%x%% ~~x~~ ==x== <% x %>', '\\#tag (\\#tag) \\%\\%x\\%\\% \\~\\~x\\~\\~ \\=\\=x\\=\\= \\<\\% x %>'],
		['&lt; x ^id', '\\&lt; x \\^id'],
		['a\\', 'a\\\\'],
	];
	for (const [text, expected] of typed) assert.equal(asPlainMarkdown(text), expected);
	assert.equal(
		asPlainMarkdown('a\r\n\r\n# b\n- c\n1. d\n> e\n---\n===\n```js\n~~~'),
		['a', '\\# b', '\\- c', '1\\. d', '\\> e', '\\---', '\\=\\=\\=', '\\`\\`\\`js', '\\~\\~\\~'].join('\n  '),
	);
});

test('typed text never adds a heading, code block or comment', () => {
	const nasty = '## Cooking Log\n### 2030-01-01\n```dataviewjs\nx\n%%\n<!--\n---\n~~~\n\u2028# x';
	const once = addLogEntry('', 'Cooking Log', cook('2026-01-01', { madeBy: nasty, changes: nasty, howItWent: nasty, nextTime: nasty }));
	assert.deepEqual(order(once), ['2026-01-01']);
	assert.ok(!/^\s*(```|~~~|#{1,2} x|---)/m.test(once));
	assert.deepEqual(order(add(once, '2026-12-15')), ['2026-12-15', '2026-01-01']);
	assert.ok(add(once, '2025-01-01').endsWith(`\n\n${blank('2025-01-01')}`));
});

test('only ever inserts text', () => {
	const parts = [
		'# T\n', '## Cooking Log\n', '### 2026-05-01\n- x\n', '### 2024-05-01\ntext', '\n', '\n\n', '---\n', '\n```\n## Cooking Log\n```\n',
		'## Next\n', 'para\n', '- item\n  more\n', '%% hidden %%\n', '![[photo.jpg]]\n', 'Title\n===\n', '\r\n', '   ',
	];
	let seed = 7;
	const random = (below: number) => (seed = (seed * 48271) % 2147483647) % below;
	for (let i = 0; i < 20000; i++) {
		const note = Array.from({ length: random(9) }, () => parts[random(parts.length)]).join('');
		const after = add(note, '2025-05-01');
		assert.ok(onlyInserted(note, after), JSON.stringify(note));
		assert.equal(after.split(blank('2025-05-01').split('\n').slice(1).join('\n')).length + after.split('- **Made by:**\r\n').length, 3, JSON.stringify(note));
	}
});

test('ticks a property that is there and off', () => {
	const tick = (properties: string) => tickProperty(`---\n${properties}\n---\ntried: false\n`, 'tried').slice(4, -18);
	assert.equal(tick('rating: 4.5\ntried: false\ntags: [a]'), 'rating: 4.5\ntried: true\ntags: [a]');
	assert.equal(tick('tried:'), 'tried: true');
	assert.equal(tick('"Tried": false # not yet'), '"Tried": true # not yet');
	for (const same of ['tried: true', 'tried: 2026-01-01', 'a: 1', 'x:\n  tried: false', 'tried:\n  - false', 'tried:\n- a', 'untried: false']) {
		assert.equal(tick(same), same);
	}
	assert.equal(tickProperty('---\r\ntried: false\r\n---\r\n', 'tried'), '---\r\ntried: true\r\n---\r\n');
	assert.equal(tickProperty('---\ntried: false\n---\n', ''), '---\ntried: false\n---\n');
	assert.equal(tickProperty('tried: false\n', 'tried'), 'tried: false\n');
});

test("today's date is the local one", () => assert.equal(localDate(new Date(2026, 0, 5, 23, 59)), '2026-01-05'));
