// Reads values out of a note's properties, which can hold anything the YAML allows.

/** A property's value, ignoring upper and lower case in its name like Obsidian does. */
export function property(properties: Record<string, unknown> | undefined, name: string): unknown {
	if (!properties) return undefined;
	const wanted = name.trim().toLowerCase();
	const key = Object.keys(properties).find((candidate) => candidate.toLowerCase() === wanted);
	return key === undefined ? undefined : properties[key];
}

/** One value as plain text. Links become the text they show. */
export function asText(value: unknown): string {
	if (typeof value === 'string') return value.replace(/\[\[([^[\]|]*\|)?([^[\]]*)\]\]/g, '$2').trim();
	if (typeof value === 'number' || typeof value === 'boolean') return String(value);
	if (value === null || typeof value !== 'object') return '';
	if (Array.isArray(value)) return value.map(asText).filter(Boolean).join(', ');
	// YAML reads an unquoted "For the crust:" in a list as a key without a value.
	return Object.entries(value).map(([key, inner]) => `${key}: ${asText(inner)}`.trim()).join(', ');
}

/** A list property as lines of text. A single value counts as a list of one. */
export function asLines(value: unknown): string[] {
	return (Array.isArray(value) ? value : [value]).map(asText).filter(Boolean);
}

/** A list of foods, which can also be written as one line: "eggs, butter, flour". */
export function asFoods(value: unknown): string[] {
	const foods = typeof value === 'string' ? asText(value).split(',') : asLines(value);
	return foods.map((food) => food.trim().toLowerCase()).filter(Boolean);
}

/** Whether a note's tags include `wanted` or a tag nested under it, such as recipe/dessert. */
export function hasTag(tags: string[], wanted: string): boolean {
	const name = wanted.replace(/^#/, '').trim().toLowerCase();
	return tags.some((tag) => {
		const candidate = tag.replace(/^#/, '').toLowerCase();
		return candidate === name || candidate.startsWith(`${name}/`);
	});
}
