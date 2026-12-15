import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parsePantryOptions } from '../src/pantryOptions.ts';
import { asFoods, asLines, asText, hasTag, property } from '../src/properties.ts';

test('property names ignore case', () => assert.equal(property({ Servings: 4 }, 'servings'), 4));
test('a missing property is undefined', () => {
	assert.equal(property({ a: 1 }, 'constructor'), undefined);
	assert.equal(property(undefined, 'a'), undefined);
});

test('text of plain values', () => {
	assert.equal(asText(40), '40');
	assert.equal(asText(null), '');
	assert.equal(asText(undefined), '');
	assert.equal(asText(' 4 servings '), '4 servings');
});
test('text of links', () => {
	assert.equal(asText('2 cups [[Flour]]'), '2 cups Flour');
	assert.equal(asText('[[Foods/Eggs|eggs]] and [[Milk]]'), 'eggs and Milk');
});

test('a single ingredient counts as a list', () => assert.deepEqual(asLines('1 egg, beaten'), ['1 egg, beaten']));
test('no ingredients is an empty list', () => {
	assert.deepEqual(asLines(undefined), []);
	assert.deepEqual(asLines(['', null]), []);
});
test('an unquoted section heading survives YAML', () => {
	assert.deepEqual(asLines([{ 'For the crust': null }, { 'Optional': '2 limes' }]), ['For the crust:', 'Optional: 2 limes']);
});

test('foods from a list or a line', () => {
	assert.deepEqual(asFoods(['Egg', ' Butter ']), ['egg', 'butter']);
	assert.deepEqual(asFoods('Egg, butter,'), ['egg', 'butter']);
	assert.deepEqual(asFoods(null), []);
});

test('tags match nested tags but not longer words', () => {
	assert.equal(hasTag(['#recipe'], 'recipe'), true);
	assert.equal(hasTag(['#Recipe/dessert'], '#recipe'), true);
	assert.equal(hasTag(['#recipes'], 'recipe'), false);
	assert.equal(hasTag([], 'recipe'), false);
});

test('an empty block shows what is ready', () => assert.deepEqual(parsePantryOptions('\n'), { show: 'ready', count: 1 }));
test('reads every option', () => {
	assert.deepEqual(parsePantryOptions('show: missing\ncount: 2\nempty: "Nope: nothing"'), { show: 'missing', count: 2, empty: 'Nope: nothing' });
});
for (const [source, message] of [
	['show: all', /"show" must be/],
	['show', /"show" must be/],
	['count: 0', /"count" must be/],
	['count: two', /"count" must be/],
	['colour: red', /Unknown option "colour"/],
] as const) {
	test(`explains what is wrong with "${source}"`, () => assert.throws(() => parsePantryOptions(source), message));
}
