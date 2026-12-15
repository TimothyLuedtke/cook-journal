import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scaleIngredient, scaleIngredients, sectionName, servingsText } from '../src/scaler.ts';

const scaled = (line: string, scale: number, metric = false) => scaleIngredient(line, { scale, metric });

// [as written, ×1, ×2]
const LINES: [string, string, string][] = [
	// mixed numbers
	['5¼ cups (656 g) plain flour', '5 1/4 cups (656 g) plain flour', '10 1/2 cups (1312 g) plain flour'],
	['1 ¼ cups oats', '1 1/4 cups oats', '2 1/2 cups oats'],
	['1-1/2 cups stock', '1 1/2 cups stock', '3 cups stock'],
	['4 1/2-5 cups rye flour', '4 1/2-5 cups rye flour', '9-10 cups rye flour'],
	// ranges and joined amounts
	['2 to 3 teaspoons honey', '2 to 3 teaspoons honey', '4 to 6 teaspoons honey'],
	['1 - 3 tsp chili paste', '1 - 3 tsp chili paste', '2 - 6 tsp chili paste'],
	['1/2-3/4 tsp pepper', '1/2-3/4 tsp pepper', '1-1 1/2 tsp pepper'],
	['1 cup plus 3 Tbsp. oat milk', '1 cup plus 3 Tbsp. oat milk', '2 cup plus 6 Tbsp. oat milk'],
	['2½ tsp. coarse or 1¼ tsp. fine sea salt', '2 1/2 tsp. coarse or 1 1/4 tsp. fine sea salt', '5 tsp. coarse or 2 1/2 tsp. fine sea salt'],
	// equivalents scale
	['250 g/8oz mushrooms', '250 g/8oz mushrooms', '500 g/16oz mushrooms'],
	['300 g (2 heaped cups) walnuts', '300 g (2 heaped cups) walnuts', '600 g (4 heaped cups) walnuts'],
	['1½ cups (packed; 300 g) dark sugar', '1 1/2 cups (packed; 300 g) dark sugar', '3 cups (packed; 600 g) dark sugar'],
	['45 g ghee (3 tbsp. Melted)', '45 g ghee (3 tbsp. Melted)', '90 g ghee (6 tbsp. Melted)'],
	['¾ to 1 cup semolina ((98g to 130g))', '3/4 to 1 cup semolina ((98g to 130g))', '1 1/2 to 2 cup semolina ((196g to 260g))'],
	['500 grams spelt ((4 cups plus 2 tablespoons))', '500 grams spelt ((4 cups plus 2 tablespoons))', '1000 grams spelt ((8 cups plus 4 tablespoons))'],
	['thickener (1 tbsp arrowroot - 2 tbsp water)', 'thickener (1 tbsp arrowroot - 2 tbsp water)', 'thickener (2 tbsp arrowroot - 4 tbsp water)'],
	['5 cups (1.2 liters) cider', '5 cups (1.2 liters) cider', '10 cups (2.4 liters) cider'],
	['2 Tbsp lime juice (about 1 lime)', '2 Tbsp lime juice (about 1 lime)', '4 Tbsp lime juice (about 2 lime)'],
	['2 pounds/3 to 4 medium parsnips', '2 pounds/3 to 4 medium parsnips', '4 pounds/6 to 8 medium parsnips'],
	['1 1/2 c. (300 g.) barley', '1 1/2 c. (300 g.) barley', '3 c. (600 g.) barley'],
	// package and per-item sizes don't
	['4 dumplings (about 17 - 20 g each)', '4 dumplings (about 17 - 20 g each)', '8 dumplings (about 17 - 20 g each)'],
	['1½ lb (three 8-oz packages) paneer', '1 1/2 lb (three 8-oz packages) paneer', '3 lb (three 8-oz packages) paneer'],
	['1 (15-oz) can lentils', '1 (15-oz) can lentils', '2 (15-oz) can lentils'],
	['3 (15 ounce) cans chickpeas', '3 (15 ounce) cans chickpeas', '6 (15 ounce) cans chickpeas'],
	['1 12-oz can soda water', '1 12-oz can soda water', '2 12-oz can soda water'],
	['32 oat biscuits (8.8 oz package)', '32 oat biscuits (8.8 oz package)', '64 oat biscuits (8.8 oz package)'],
	['4 salmon fillets (8 oz each)', '4 salmon fillets (8 oz each)', '8 salmon fillets (8 oz each)'],
	// measurements and plain text are left alone
	['2 leeks, cut into 5 x 0.5cm strips', '2 leeks, cut into 5 x 0.5cm strips', '4 leeks, cut into 5 x 0.5cm strips'],
	['Pinch saffron', 'Pinch saffron', 'Pinch saffron'],
	['2% yogurt', '2% yogurt', '2% yogurt'],
	['3 shallots', '3 shallots', '6 shallots'],
];
for (const [line, one, two] of LINES) {
	test(`×1 ${line}`, () => assert.equal(scaled(line, 1), one));
	test(`×2 ${line}`, () => assert.equal(scaled(line, 2), two));
}

test('halves', () => assert.equal(scaled('1 cup sugar', 0.5), '1/2 cup sugar'));
test('converts a mixed number', () => assert.equal(scaled('5¼ cups flour', 1, true), '1260ml flour'));
test('converts a range', () => assert.equal(scaled('2 to 3 teaspoons honey', 1, true), '10 to 15ml honey'));
test('converts and scales joined amounts', () => assert.equal(scaled('1 cup plus 3 Tbsp. oat milk', 2, true), '480ml plus 90ml oat milk'));
test('converts a package size without scaling it', () => assert.equal(scaled('1 (15-oz) can lentils', 2, true), '2 (425g) can lentils'));

// [servings, ×1, ×2]
for (const [servings, one, two] of [
	['4', 'Serves 4', 'Serves 8 (recipe ×2)'],
	['6 to 8 servings', 'Makes 6 to 8 servings', 'Makes 12 to 16 servings (recipe ×2)'],
	['1 1/4 cups', 'Makes 1 1/4 cups', 'Makes 2 1/2 cups (recipe ×2)'],
	['8-10', 'Serves 8-10', 'Serves 16-20 (recipe ×2)'],
	['', '', 'Scaled ×2'],
] as const) {
	test(`servings ×1 "${servings}"`, () => assert.equal(servingsText(servings, 1), one));
	test(`servings ×2 "${servings}"`, () => assert.equal(servingsText(servings, 2), two));
}

for (const [line, name] of [
	['-- Crust --', 'Crust'],
	['---- Crust ----', 'Crust'],
	['## Filling', 'Filling'],
	['### Filling', 'Filling'],
	['For the glaze:', 'For the glaze'],
	['FOR THE GLAZE:', 'For the GLAZE'],
	['Topping:', 'Topping'],
	['2 cups rice', null],
	['Salt, to taste:', null],
	['Optional: 2 limes', null],
	['-----', null],
] as const) {
	test(`section name of "${line}"`, () => assert.equal(sectionName(line), name));
}

test('sections are kept apart from ingredients', () => {
	assert.deepEqual(scaleIngredients(['-- Dough --', '2 cups flour'], { scale: 2, metric: false }), [
		{ kind: 'section', text: 'Dough' },
		{ kind: 'ingredient', text: '4 cups flour' },
	]);
});

// A clipped page decides this text, so no line may freeze the app.
test('awkward text stays fast', () => {
	const start = performance.now();
	for (const piece of ['1', '1 ', '-', '- ', ' ', '(', '1(', '()', '1/', '1 to ', '1 cup ', '½', 'about 1 ', '--a', '1.', '#', 'A ', '⁄']) {
		for (const length of [900, 100_000]) {
			const body = piece.repeat(length / piece.length);
			for (const line of [body, `1 ${body}x`, `--${body}x`, `For the ${body}`]) {
				scaleIngredients([line], { scale: 2, metric: true });
				servingsText(line, 2);
			}
		}
	}
	const elapsed = performance.now() - start;
	assert.ok(elapsed < 5000, `took ${Math.round(elapsed)} ms`);
});
