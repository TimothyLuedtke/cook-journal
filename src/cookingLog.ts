// Adds entries to the cooking log in a recipe's Markdown. Every edit only inserts text:
// nothing that is already in the note is changed, moved or removed.

export interface LogEntry {
	/** Like 2026-12-15. */
	date: string;
	madeBy: string;
	/** "1" to "5", or empty. */
	rating: string;
	changes: string;
	howItWent: string;
	nextTime: string;
}

interface Line {
	text: string;
	start: number;
	/** Where the next line starts. */
	end: number;
}

interface Heading {
	level: number;
	text: string;
	/** Its first and last line. An underlined heading has more than one. */
	line: number;
	last: number;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATED_HEADING = /^(?:\[\[)?(\d{4}-\d{2}-\d{2})(?!\d)/;
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*))?$/;
const DIVIDER = /^ {0,3}(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$/;
const UNDERLINE = /^ {0,3}(=+|-+)[ \t]*$/;
const LIST_ITEM = /^( {0,3}(?:[-+*]|\d{1,9}[.)]))([ \t]+(?=\S)|[ \t]*$)/;
const QUOTE = /^ {0,3}>/;
const HTML_BLOCK = /^ {0,3}<\/?(?:address|article|aside|blockquote|center|dd|details|dialog|div|dl|dt|figcaption|figure|footer|form|h[1-6]|header|hr|iframe|li|main|nav|ol|p|section|summary|table|tbody|td|tfoot|th|thead|tr|ul)(?=[\s/>]|$)/i;
const LONE_TAG = /^ {0,3}<\/?(?!(?:pre|script|style|textarea)\b)[a-z][\w-]*(?:\s[^<>]*)?\/?>[ \t]*$/i;

const escapeAll = (text: string): string => text.replace(/./g, '\\$&');
const isWord = (character: string | undefined): boolean => /[\p{L}\p{N}]/u.test(character ?? '');

/** Typed text as Markdown that shows exactly that text, on one or more lines of a list item. */
export function asPlainMarkdown(typed: string): string {
	return typed
		.split(/[\n\r\v\f\u0085\u2028\u2029]+/)
		.map((line) => line.replace(/\s+/g, ' ').trim())
		.filter(Boolean)
		.map((line, i) => {
			const escaped = line
				.replace(/[\\`*[\]<$|]/g, '\\$&')
				.replace(/&(?=#?\w+;)/g, '\\&')
				// Inside a word or web address, these two mean nothing special.
				.replace(/_/g, (mark, at: number, all: string) => (isWord(all[at - 1]) && isWord(all[at + 1]) ? mark : '\\_'))
				.replace(/#/g, (mark, at: number, all: string) => (isWord(all[at - 1]) || all[at - 1] === '/' ? mark : '\\#'))
				// Pairs of these hide, strike through or highlight text. "<%" starts a Templater command.
				.replace(/%{2,}|~{2,}|={2,}/g, escapeAll)
				.replace(/<%/g, '<\\%')
				// At the end of a line, this names the line so that links can point to it.
				.replace(/(^| )\^(?=[\w-]+$)/, '$1\\^');
			if (i === 0) return escaped;
			// The first line follows a label. Later ones could start a list, quote or heading.
			return `  ${escaped.replace(/^[-+>=]/, '\\$&').replace(/^(\d+)([.)])/, '$1\\$2')}`;
		})
		.join('\n');
}

function entryLines(entry: LogEntry, level: number): string[] {
	const field = (label: string, value: string) => `- **${label}:** ${value}`.trimEnd();
	return [
		`${'#'.repeat(level)} ${entry.date}`,
		field('Made by', asPlainMarkdown(entry.madeBy)),
		field('Rating', `${entry.rating}/5`),
		field('Changes', asPlainMarkdown(entry.changes)),
		field('How it went', asPlainMarkdown(entry.howItWent)),
		field('Next time', asPlainMarkdown(entry.nextTime)),
	].join('\n').split('\n');
}

function splitLines(note: string): Line[] {
	const lines: Line[] = [];
	let start = 0;
	while (start < note.length) {
		const newline = note.indexOf('\n', start);
		const end = newline < 0 ? note.length : newline + 1;
		lines.push({ text: note.slice(start, end).replace(/\r?\n$/, ''), start, end });
		start = end;
	}
	return lines;
}

/** The line after the properties at the top of the note, or 0 if there are none. */
function bodyStart(lines: Line[]): number {
	if (lines[0]?.text.replace(/^\uFEFF/, '').trimEnd() !== '---') return 0;
	const close = lines.findIndex((line, i) => i > 0 && line.text.trimEnd() === '---');
	return close < 0 ? 0 : close + 1;
}

/** How far a line is indented. A tab goes to the next multiple of four. */
function indentOf(text: string): number {
	let columns = 0;
	for (const character of text) {
		if (character === ' ') columns++;
		else if (character === '\t') columns += 4 - (columns % 4);
		else break;
	}
	return columns;
}

interface Block {
	/** Whether a line ends the block. */
	closes: (text: string) => boolean;
	/** What to call it, if anything below it is lost until it's closed. */
	name?: string;
}

/** The code, comment, formula or HTML that starts on this line and runs on past it. */
function opensBlock(text: string, afterParagraph: boolean): Block | undefined {
	const start = text.match(/^ {0,3}(`{3,}|~{3,}|%%(?!%)|<!--|\$\$|<(pre|script|style|textarea)(?=[\s>]|$))(.*)$/i);
	if (start) {
		const [, marker = '', tag, rest = ''] = start;
		if (/^[`~]/.test(marker)) {
			if (marker.startsWith('`') && rest.includes('`')) return undefined;
			const closes = (line: string) => line.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/)?.[1]?.startsWith(marker) ?? false;
			return { closes, name: 'code block' };
		}
		const end = tag ? `</${tag.toLowerCase()}>` : marker === '<!--' ? '-->' : marker;
		const closes = (line: string) => line.toLowerCase().includes(end);
		if (closes(rest)) return undefined;
		return { closes, name: tag ? `<${tag}> block` : marker === '$$' ? 'formula' : 'comment' };
	}
	if (HTML_BLOCK.test(text) || (!afterParagraph && LONE_TAG.test(text))) return { closes: (line) => !line.trim() };
	return undefined;
}

interface Structure {
	headings: Heading[];
	/** For each line, whether it's inside something, such as code, a list or a quote. */
	nested: boolean[];
	/** Something that starts on this line and never ends, so nothing below it shows. */
	unclosed: { line: number; name: string } | undefined;
}

/** Finds a note's headings the way Obsidian does. */
function readStructure(lines: Line[], from: number): Structure {
	const headings: Heading[] = [];
	const nested: boolean[] = lines.map(() => false);
	let block: (Block & { line: number }) | undefined;
	let listIndent: number | undefined;
	// The kind of text the previous line ended with, which this line may continue.
	let previous: 'nothing' | 'paragraph' | 'container' = 'nothing';
	let paragraph = from;

	for (let i = from; i < lines.length; i++) {
		const text = lines[i]?.text ?? '';
		if (block) {
			nested[i] = true;
			if (block.closes(text)) block = undefined;
			continue;
		}
		if (!text.trim()) {
			previous = 'nothing';
			continue;
		}
		if (listIndent !== undefined && indentOf(text) >= listIndent) {
			nested[i] = true;
			previous = 'container';
			continue;
		}
		if (indentOf(text) >= 4 && previous !== 'paragraph') {
			// Indented code, or more of the item or quote above.
			nested[i] = true;
			continue;
		}
		const underline = text.match(UNDERLINE)?.[1];
		if (underline && previous === 'paragraph' && paragraph === i - 1) {
			headings.push({ level: underline.startsWith('=') ? 1 : 2, text: (lines[i - 1]?.text ?? '').trim(), line: i - 1, last: i });
			previous = 'nothing';
			continue;
		}
		const marked = text.match(HEADING);
		const opened = opensBlock(text, previous === 'paragraph');
		const item = DIVIDER.test(text) ? null : text.match(LIST_ITEM);
		if (marked || opened || DIVIDER.test(text)) {
			listIndent = undefined;
			previous = 'nothing';
			if (marked) headings.push({ level: marked[1]?.length ?? 1, text: headingText(marked[2] ?? ''), line: i, last: i });
			if (opened) {
				block = { ...opened, line: i };
				nested[i] = true;
			}
		} else if (item) {
			const gap = item[2]?.length ?? 0;
			listIndent = (item[1]?.length ?? 1) + (gap >= 1 && gap <= 4 ? gap : 1);
			nested[i] = true;
			previous = 'container';
		} else if (QUOTE.test(text)) {
			listIndent = undefined;
			nested[i] = true;
			previous = 'container';
		} else if (previous === 'container') {
			// Text straight below a list item or quote still belongs to it.
			nested[i] = true;
		} else {
			listIndent = undefined;
			if (previous !== 'paragraph') paragraph = i;
			previous = 'paragraph';
		}
	}
	return { headings, nested, unclosed: block?.name ? { line: block.line, name: block.name } : undefined };
}

/** Every heading in a note, with its level and the number of the line it starts on. */
export function listHeadings(note: string): { level: number; text: string; line: number }[] {
	const lines = splitLines(note);
	return readStructure(lines, bodyStart(lines)).headings.map(({ level, text, line }) => ({ level, text, line }));
}

const headingText = (text: string): string => text.replace(/(?:^|[ \t]+)#+[ \t]*$/, '').trim();

/** Puts `added` at `at`, with a blank line on each side. */
function insertLines(note: string, at: number, added: string[]): string {
	const newline = note.includes('\r\n') ? '\r\n' : '\n';
	const before = note.slice(0, at);
	const after = note.slice(at);
	let gap = '';
	if (before && !/\n$/.test(before)) gap = newline + newline;
	else if (before && !/(?:^|\n)[ \t]*\r?\n$/.test(before)) gap = newline;
	const tail = after && !/^[ \t]*\r?(?:\n|$)/.test(after) ? newline : '';
	return before + gap + added.join(newline) + newline + tail + after;
}

/** Cleans up a heading name from the settings: "## Cooking Log" and "Cooking Log" mean the same. */
export const logHeading = (name: string): string => headingText(name.replace(/\s+/g, ' ').replace(/^[ #]+/, ''));

const sameHeading = (text: string): string => text.normalize().replace(/\s+/g, ' ').toLowerCase();

/**
 * Adds an entry to the note's log, newest first, starting the log at the end of the note if there is none.
 * Throws an Error that says what to fix if the entry can't be added safely.
 */
export function addLogEntry(note: string, name: string, entry: LogEntry): string {
	if (!DATE.test(entry.date)) throw new Error('Choose a date.');
	const heading = logHeading(name);
	const lines = splitLines(note);
	const body = bodyStart(lines);
	const { headings, nested, unclosed } = readStructure(lines, body);
	const insertAt = (line: number, added: string[]) => {
		if (unclosed && unclosed.line < line) {
			throw new Error(`This note has a ${unclosed.name} that never ends, starting on line ${unclosed.line + 1}. Close it, then try again.`);
		}
		return insertLines(note, lines[line]?.start ?? note.length, added);
	};

	const logIndex = headings.findIndex(({ text }) => sameHeading(text) === sameHeading(heading));
	const log = headings[logIndex];
	if (!log) return insertAt(lines.length, [`## ${heading}`, '', ...entryLines(entry, 3)]);

	const rest = headings.slice(logIndex + 1);
	const next = rest.findIndex(({ level }) => level <= log.level);
	const inside = next < 0 ? rest : rest.slice(0, next);
	let dated = inside.flatMap((found) => {
		const date = found.text.match(DATED_HEADING)?.[1];
		return date ? [{ ...found, date }] : [];
	});
	// Entries someone typed by hand may use another heading level. Follow it.
	const level = dated.length ? Math.min(...dated.map((found) => found.level)) : Math.min(log.level + 1, 6);
	dated = dated.filter((found) => found.level === level);
	const added = entryLines(entry, level);

	const before = dated.find(({ date }) => date <= entry.date) ?? (dated.length ? undefined : inside[0]);
	if (before) return insertAt(before.line, added);

	// Below whatever the section holds, but above a divider, such as one before a footer.
	let end = next < 0 ? lines.length : rest[next]?.line ?? lines.length;
	const from = (dated[dated.length - 1] ?? log).last + 1;
	const divider = lines.findIndex(({ text }, i) => i >= from && i < end && !nested[i] && DIVIDER.test(text));
	if (divider >= 0) end = divider;
	while (end > from && !lines[end - 1]?.text.trim()) end--;
	return insertAt(end, added);
}

/** Today's date where the cook is, like 2026-12-15. */
export function localDate(now: Date): string {
	const pad = (value: number, length: number) => String(value).padStart(length, '0');
	return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1, 2)}-${pad(now.getDate(), 2)}`;
}

/**
 * Turns an empty or false checkbox property on, leaving the rest of the properties exactly as written.
 * Notes without the property, or where it holds something else, stay as they are.
 */
export function tickProperty(note: string, name: string): string {
	const wanted = name.trim().toLowerCase();
	if (!wanted) return note;
	const lines = splitLines(note);
	const body = bodyStart(lines);
	for (let i = 1; i < body - 1; i++) {
		const line = lines[i];
		const m = line?.text.match(/^(["']?)([^\s"':#-][^"':]*)\1([ \t]*:)([ \t]*)(false|no|off|null|~)?([ \t]*(?:#.*)?)$/i);
		if (!line || !m || m[2]?.trim().toLowerCase() !== wanted) continue;
		// An empty value followed by an indented line or a list item isn't empty.
		if (!m[5] && /^(?:[ \t]|-[ \t])/.test(lines[i + 1]?.text ?? '')) return note;
		const label = line.text.slice(0, line.text.indexOf(m[3] ?? ':') + (m[3]?.length ?? 1));
		const comment = m[6]?.trim() ? ` ${m[6].trim()}` : '';
		const lineEnd = note.slice(line.start + line.text.length, line.end);
		return `${note.slice(0, line.start)}${label} true${comment}${lineEnd}${note.slice(line.end)}`;
	}
	return note;
}
