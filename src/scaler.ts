// Scales and converts the amounts in an ingredient line. Plain text in, plain text out.

export interface ScaleOptions {
	/** How much to multiply the recipe by. */
	scale: number;
	/** Convert US units (cups, spoons, ounces, pounds) to metric. */
	metric: boolean;
}

export type IngredientLine = { kind: 'section'; text: string } | { kind: 'ingredient'; text: string };

const FRACTIONS: Record<string, number> = {
	'½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅕': 1 / 5, '⅖': 2 / 5, '⅗': 3 / 5, '⅘': 4 / 5,
	'⅙': 1 / 6, '⅚': 5 / 6, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8,
};
const FRACTION_CHARS = Object.keys(FRACTIONS).join('');

// One amount, longest form first: 1½ · 1 1/2 · 1-1/2 · 1/2 · ½ · 1.5 · .5 · 1
const NUMBER = `(?:\\d+\\s*[${FRACTION_CHARS}]|\\d+(?:\\s+|-)\\d+\\/\\d+|\\d+\\/\\d+|[${FRACTION_CHARS}]|\\d*\\.\\d+|\\d+)`;
// A second amount makes a range: 2-3 · 2 – 3 · 2 to 3 · 2 or 3
const RANGE = `(${NUMBER})(?:(\\s*[-–—]\\s*|\\s+(?:to|or)\\s+)(${NUMBER}))?`;

interface Unit {
	pattern: string;
	/** Missing when the unit scales but has nothing to convert to. */
	metric?: { factor: number; unit: string };
}

const UNITS: Unit[] = [
	{ pattern: 'fluid\\s+ounces?|fl\\.?\\s*oz', metric: { factor: 30, unit: 'ml' } },
	{ pattern: 'tablespoons?|tbsps?|tbs', metric: { factor: 15, unit: 'ml' } },
	{ pattern: 'teaspoons?|tsps?', metric: { factor: 5, unit: 'ml' } },
	{ pattern: 'cups?|c(?=\\.)', metric: { factor: 240, unit: 'ml' } },
	{ pattern: 'pounds?|lbs?', metric: { factor: 453.6, unit: 'g' } },
	{ pattern: 'ounces?|oz', metric: { factor: 28.35, unit: 'g' } },
	{ pattern: 'kilograms?|kg|grams?|g|millilit(?:er|re)s?|ml|lit(?:er|re)s?|l' },
	{ pattern: 'sticks?|cloves?|pints?|quarts?|gallons?' },
];
const UNIT_MATCHERS = UNITS.map((unit) => ({ matcher: new RegExp(`^(?:${unit.pattern})`, 'i'), metric: unit.metric }));
const ANY_UNIT = UNITS.map((unit) => unit.pattern).join('|');
const AMOUNT = `${RANGE}([\\s-]*(?:(?:heaped|heaping|packed|scant|level)\\s+)?)(${ANY_UNIT})(?![a-z])(\\.?)`;
const METRIC_UNIT = /^(kilo|k?g|milli|ml|l$|lit)/i;

// Which amounts in a line scale:
//   - the one the line starts with, and any joined to it: "1 cup plus 3 Tbsp.", "1 tsp or 2 tsp", "250 g/8oz"
//   - amounts in brackets, and "about 8": "1 cup (240 g)", "2 Tbsp juice (about 1 lemon)"
// Package and per-item sizes stay put: "2 (15 oz) cans", "1 12-oz can", "(8.8 oz package)", "(8 oz each)".
const LEADING_AMOUNT = new RegExp(`^((?:optional:|about|juice of|zest of)?\\s*)${RANGE}(?!\\s*%)`, 'i');
const JOINED = /(?:\b(?:or|plus|minus|and|about)|[+&]) $/i;
const PER_ITEM = /\b(?:each|per|apiece|packages?|packets?|pkgs?|cans?|jars?|bags?|tins?|box(?:es)?)\b/i;
const STARTS_WITH_AMOUNT = new RegExp(`^${AMOUNT}`, 'i');
const ONLY_RANGE = new RegExp(`^${RANGE}\\s*$`);
const ONLY_AMOUNT_AND_SLASH = new RegExp(`^${AMOUNT}\\s*/\\s*$`, 'i');
// An amount with a unit, or a bare number that isn't a size, time or percentage.
// A bare number only counts after "about " or a slash, which BEFORE_BARE_NUMBER checks separately:
// a lookbehind would do it in one step, but crashes on iOS before 16.4.
const AMOUNT_OR_NUMBER = `${AMOUNT}|${RANGE}(?![\\d./]|[\\s-]*(?:inch|in\\.|cm|mm|"|°|%|x\\b|min|hour))`;
const BEFORE_BARE_NUMBER = /(?:\babout |[a-z]\/)$/i;

// No real ingredient is this long. It keeps the matching fast on a note with pasted-in nonsense.
const MAX_LINE = 1000;

function parseQuantity(text: string): number {
	const s = text.trim();
	const single = FRACTIONS[s];
	if (single !== undefined) return single;
	let m = s.match(new RegExp(`^(\\d+)\\s*([${FRACTION_CHARS}])$`));
	if (m) return Number(m[1]) + (FRACTIONS[m[2] ?? ''] ?? 0);
	m = s.match(/^(\d+)(?:\s+|-)(\d+)\/(\d+)$/);
	if (m) return Number(m[1]) + Number(m[2]) / Number(m[3]);
	m = s.match(/^(\d+)\/(\d+)$/);
	if (m) return Number(m[1]) / Number(m[2]);
	return parseFloat(s);
}

const KITCHEN_FRACTIONS: [number, string][] = [
	[1 / 8, '1/8'], [1 / 4, '1/4'], [1 / 3, '1/3'], [3 / 8, '3/8'],
	[1 / 2, '1/2'], [5 / 8, '5/8'], [2 / 3, '2/3'], [3 / 4, '3/4'], [7 / 8, '7/8'],
];

function formatQuantity(n: number): string {
	if (n === 0) return '0';
	if (n < 0.05) return 'trace';
	if (Math.abs(n - Math.round(n)) < 0.02) return String(Math.round(n));
	const whole = Math.floor(n);
	const rest = n - whole;
	const [value, text] = KITCHEN_FRACTIONS.reduce((a, b) => (Math.abs(rest - b[0]) < Math.abs(rest - a[0]) ? b : a));
	if (Math.abs(rest - value) < 0.04) return whole > 0 ? `${whole} ${text}` : text;
	return n < 10 ? n.toFixed(2).replace(/\.?0+$/, '') : String(Math.round(n));
}

// Metric amounts read better as decimals than as fractions.
const formatMetric = (n: number): string => String(n < 10 ? Math.round(n * 10) / 10 : Math.round(n));
// Converted amounts are approximate anyway.
const roundToFive = (n: number): number => (n < 100 ? n : Math.round(n / 5) * 5);

interface Range {
	from: string;
	separator?: string;
	to?: string;
}

interface UnitText {
	gap: string;
	unit: string;
	dot: string;
}

function writeRange(range: Range, factor: number, format: (n: number) => string): string {
	const first = format(parseQuantity(range.from) * factor);
	return range.to === undefined ? first : first + (range.separator ?? '') + format(parseQuantity(range.to) * factor);
}

function writeAmount(range: Range, unit: UnitText, factor: number, metric: boolean): string {
	const conversion = UNIT_MATCHERS.find(({ matcher }) => matcher.test(unit.unit + unit.dot))?.metric;
	if (metric && conversion) {
		return writeRange(range, factor, (n) => formatMetric(roundToFive(n * conversion.factor))) + conversion.unit;
	}
	const unitText = unit.gap + unit.unit + unit.dot;
	if (METRIC_UNIT.test(unit.unit)) {
		// Leave an unscaled weight exactly as the recipe wrote it.
		if (factor === 1) return range.from + (range.to === undefined ? '' : (range.separator ?? '') + range.to) + unitText;
		return writeRange(range, factor, formatMetric) + unitText;
	}
	return writeRange(range, factor, formatQuantity) + unitText;
}

/** Text of the outermost bracket still open at `at`, and what comes before it. */
function bracketAt(s: string, at: number): { before: string; text: string } | null {
	let depth = 0;
	let open = -1;
	for (let i = 0; i < s.length; i++) {
		if (i === at && depth === 0) return null;
		if (s[i] === '(') {
			if (depth === 0) open = i;
			depth++;
		} else if (s[i] === ')' && depth > 0) {
			depth--;
			if (depth === 0 && i > at) return { before: s.slice(0, open), text: s.slice(open, i) };
		}
	}
	return { before: s.slice(0, open), text: s.slice(open) };
}

const tidy = (line: string): string => line.replace(/⁄/g, '/').replace(/\s+/g, ' ').trim();

/** Writes one ingredient line with its amounts scaled and, if asked, converted to metric. */
export function scaleIngredient(line: string, { scale, metric }: ScaleOptions): string {
	const s = tidy(line);
	if (s.length > MAX_LINE) return s;
	const lead = s.match(LEADING_AMOUNT);
	const leadStart = lead?.[1]?.length ?? -1;

	const scales = (at: number): boolean => {
		if (at === leadStart) return true;
		const bracket = bracketAt(s, at);
		if (bracket) return !PER_ITEM.test(bracket.text) && !ONLY_RANGE.test(bracket.before);
		const before = s.slice(0, at);
		return lead !== null && (JOINED.test(before) || ONLY_AMOUNT_AND_SLASH.test(before));
	};

	let out = '';
	let written = 0;
	if (lead && !STARTS_WITH_AMOUNT.test(s.slice(leadStart))) {
		// A leading count without a unit: "3 eggs"
		out = (lead[1] ?? '') + writeRange({ from: lead[2] ?? '', separator: lead[3], to: lead[4] }, scale, formatQuantity);
		written = lead[0].length;
	}

	const amounts = new RegExp(AMOUNT_OR_NUMBER, 'gi');
	amounts.lastIndex = written;
	let m: RegExpExecArray | null;
	while ((m = amounts.exec(s))) {
		const isAmount = m[1] !== undefined;
		if (!isAmount && !BEFORE_BARE_NUMBER.test(s.slice(Math.max(0, m.index - 7), m.index))) {
			amounts.lastIndex = m.index + 1;
			continue;
		}
		const factor = scales(m.index) ? scale : 1;
		out += s.slice(written, m.index) + (isAmount
			? writeAmount({ from: m[1] ?? '', separator: m[2], to: m[3] }, { gap: m[4] ?? '', unit: m[5] ?? '', dot: m[6] ?? '' }, factor, metric)
			: writeRange({ from: m[7] ?? '', separator: m[8], to: m[9] }, factor, formatQuantity));
		written = m.index + m[0].length;
	}
	return out + s.slice(written);
}

/**
 * The name of a section such as "Crust", or null if the line is an ingredient.
 * Sections can be written as "-- Crust --", "## Crust", "For the crust:" or "Crust:".
 */
export function sectionName(line: string): string | null {
	const s = tidy(line);
	if (s.length > MAX_LINE) return null;
	if (s.startsWith('--') && s.endsWith('--')) {
		let start = 0;
		let end = s.length;
		while (s[start] === '-') start++;
		while (end > start && s[end - 1] === '-') end--;
		return s.slice(start, end).trim() || null;
	}
	let m = s.match(/^#{2,3} (.+)$/);
	if (m?.[1]) return m[1];
	m = s.match(/^for the (.+):$/i);
	if (m?.[1]) return `For the ${m[1].trim()}`;
	if (/^[A-Z][A-Za-z ]{0,40}:$/.test(s)) return s.slice(0, -1).trim();
	return null;
}

export function scaleIngredients(lines: string[], options: ScaleOptions): IngredientLine[] {
	return lines.map((line) => {
		const section = sectionName(line);
		return section === null
			? { kind: 'ingredient', text: scaleIngredient(line, options) }
			: { kind: 'section', text: section };
	});
}

/** "4" → Serves 8 · "6 to 8 servings" → Makes 12 to 16 servings · "1 1/4 cups" → Makes 2 1/2 cups */
export function servingsText(servings: string, scale: number): string {
	const base = servings.trim();
	const m = base.match(new RegExp(`^${RANGE}`));
	if (!m) {
		if (scale === 1) return base && `Serves ${base}`;
		return `Scaled ×${scale}`;
	}
	const rest = base.slice(m[0].length);
	const amount = writeRange({ from: m[1] ?? '', separator: m[2], to: m[3] }, scale, formatQuantity);
	const text = `${rest ? 'Makes' : 'Serves'} ${amount}${rest}`;
	return scale === 1 ? text : `${text} (recipe ×${scale})`;
}
