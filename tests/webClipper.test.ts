import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

interface Template {
	noteContentFormat: string;
	properties: { name: string; value: string }[];
}

// What the templates do to text taken from a page, as Web Clipper's `replace` filter runs it.
const FILTER = /`+|~{3,}|<+[^\s<\d=][^>]*>?/g;
const FILTER_TEXT = '|replace:\\"/`+|~{3,}|<+[^\\\\s<\\\\d=][^>]*>?/g\\":\\" \\"';

for (const name of ['recipe.json', 'recipe-ai.json']) {
	const text = readFileSync(new URL(`../web-clipper/${name}`, import.meta.url), 'utf8');
	const template = JSON.parse(text) as Template;

	test(`${name} adds the scaler and no Dataview code`, () => {
		assert.ok(template.noteContentFormat.includes('```recipe-scaler\n```'));
		assert.ok(!/dataview/i.test(text));
	});
	test(`${name} adds an empty cooking log`, () => {
		assert.ok(template.noteContentFormat.includes('\n\n## Cooking Log\n```recipe-log\n```\n\n---\n'));
	});
	test(`${name} fills in the default property names`, () => {
		const names = template.properties.map((property) => property.name);
		for (const wanted of ['tags', 'ingredients', 'servings', 'main_ingredients', 'cuisine', 'total_minutes', 'tried']) {
			assert.ok(names.includes(wanted), wanted);
		}
	});
	test(`${name} uses the filter tested here`, () => assert.ok(text.includes(FILTER_TEXT)));
}

test('the filter removes code and tags but keeps amounts', () => {
	for (const planted of ['```dataviewjs\nx\n```', '~~~js', '`$= x`', '<script>x</script>', '<img src=x onerror=x>', '<% x %>', '<<b>b>']) {
		assert.ok(!/`|~~~|<[a-z%/]/i.test(planted.replace(FILTER, ' ')), planted);
	}
	assert.equal('bake < 10 minutes, <=2 cups'.replace(FILTER, ' '), 'bake < 10 minutes, <=2 cups');
});
