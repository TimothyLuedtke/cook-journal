// The options inside a `recipe-pantry` block, one "name: value" per line.

export interface PantryOptions {
	show: 'ready' | 'missing' | 'shopping';
	/** For `show: missing`: how many ingredients short. */
	count: number;
	/** What to say when nothing matches. */
	empty?: string;
}

/** Reads the options, or throws an Error that says what to fix. */
export function parsePantryOptions(source: string): PantryOptions {
	const options: PantryOptions = { show: 'ready', count: 1 };
	for (const line of source.split('\n').map((text) => text.trim()).filter(Boolean)) {
		const colon = line.indexOf(':');
		const name = (colon < 0 ? line : line.slice(0, colon)).trim().toLowerCase();
		const value = colon < 0 ? '' : line.slice(colon + 1).trim().replace(/^(["'])(.*)\1$/, '$2');
		if (name === 'show') {
			if (value !== 'ready' && value !== 'missing' && value !== 'shopping') {
				throw new Error(`"show" must be ready, missing or shopping, not "${value}".`);
			}
			options.show = value;
		} else if (name === 'count') {
			if (!/^[1-9]\d?$/.test(value)) throw new Error(`"count" must be a whole number from 1 to 99, not "${value}".`);
			options.count = Number(value);
		} else if (name === 'empty') {
			options.empty = value;
		} else {
			throw new Error(`Unknown option "${name}". Use show, count or empty.`);
		}
	}
	return options;
}
