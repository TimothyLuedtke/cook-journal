import assert from 'node:assert/strict';
import { test } from 'node:test';
import { covers, matchRecipes, missingExactly, readyToCook, type Recipe, whatToBuy } from '../src/pantry.ts';

// [in the pantry, covers, doesn't cover]
const FOODS: [string, string[], string[]][] = [
	['egg', ['egg', 'egg white', 'egg yolk'], ['eggplant', 'japanese eggplant']],
	['eggs', ['egg'], ['eggplant']],
	['ham', ['ham'], ['graham cracker']],
	['pea', ['pea'], ['pear', 'peach']],
	['rice', ['rice', 'sticky rice'], ['rice vinegar', 'glutinous rice flour', 'licorice', 'ice']],
	['cream', ['heavy cream'], ['cream cheese', 'sour cream']],
	['butter', ['butter', 'unsalted butter'], ['cookie butter', 'peanut butter', 'buttermilk']],
	['milk', ['milk', 'whole milk'], ['coconut milk']],
	['corn', ['corn'], ['cornstarch', 'corn husk', 'corn muffin mix']],
	['chicken broth', ['chicken broth', 'broth'], ['chicken', 'chicken breast']],
	['chicken', ['chicken breast', 'chicken thigh'], ['chicken broth']],
	['ground beef', ['ground beef', 'beef'], ['beef broth']],
	['beans', ['kidney bean', 'chili bean'], ['green bean']],
	['tomato', ['cherry tomato', 'tomatoes'], ['tomato paste']],
	['chocolate', ['dark chocolate', 'chocolate chip'], []],
	['cheddar', ['cheddar cheese'], ['gruyere cheese']],
	['vinegar', ['apple cider vinegar', 'white wine vinegar'], []],
	['bread', ['sourdough bread'], ['bread flour', 'breadcrumbs']],
	['flour', ['bread flour'], ['almond flour']],
	['lime', ['lime'], ['lime leaf']],
	['pepper', [], ['bell pepper']],
];
for (const [item, yes, no] of FOODS) {
	for (const food of yes) test(`${item} covers ${food}`, () => assert.equal(covers(item, food), true));
	for (const food of no) test(`${item} doesn't cover ${food}`, () => assert.equal(covers(item, food), false));
}

const recipe = (name: string, ...mainIngredients: string[]): Recipe =>
	({ path: `${name}.md`, name, mainIngredients, cuisine: '', totalMinutes: '' });
const names = (matches: { recipe: Recipe }[]) => matches.map((match) => match.recipe.name);

const RECIPES = [
	recipe('Omelette', 'egg', 'butter'),
	recipe('Lemon rice', 'rice', 'lemon', 'butter'),
	recipe('Fried rice', 'rice', 'eggs', 'pea'),
	recipe('Pea soup', 'pea', 'onion', 'mint'),
	recipe('Tart', 'lemons', 'egg', 'butter', 'flour'),
	recipe('Untagged'),
];
const matches = matchRecipes(RECIPES, ['eggs', 'butter', 'rice']);

test('recipes without main ingredients are left out', () => assert.equal(matches.length, 5));
test('ready means every main ingredient is covered', () => assert.deepEqual(names(readyToCook(matches)), ['Omelette']));
test('missing one', () => assert.deepEqual(names(missingExactly(matches, 1)), ['Fried rice', 'Lemon rice']));
test('missing two needs two you have', () => assert.deepEqual(names(missingExactly(matches, 2)), ['Tart']));
test('what to buy ranks by recipes and treats plurals as one food', () => {
	assert.deepEqual(whatToBuy(matches), [
		{ ingredient: 'lemon', recipes: 2 },
		{ ingredient: 'flour', recipes: 1 },
		{ ingredient: 'pea', recipes: 1 },
	]);
});
test('what to buy stops at the limit', () => assert.equal(whatToBuy(matches, 1).length, 1));
test('an empty pantry covers nothing', () => assert.equal(readyToCook(matchRecipes(RECIPES, [])).length, 0));
