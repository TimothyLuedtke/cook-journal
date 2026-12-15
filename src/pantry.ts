// Matches recipes' main ingredients against what's in the pantry. No Obsidian APIs in here.

// Foods whose name contains another food's. Each counts as one word, so "cream" doesn't cover "cream cheese".
const ONE_FOOD = [
	'cream cheese', 'sour cream', 'ice cream', 'coconut milk', 'almond milk', 'oat milk', 'condensed milk',
	'peanut butter', 'almond butter', 'cookie butter', 'apple butter', 'cocoa butter', 'almond flour', 'rice flour',
	'coconut flour', 'sweet potato', 'green bean', 'vanilla bean', 'bell pepper', 'maple syrup', 'water chestnut',
].map((food) => food.split(' ').map(singular));
// Last words that mean something made from a food, not the food itself:
// "rice" doesn't cover "rice vinegar", nor "chicken broth" "chicken".
const PRODUCTS = new Set(('vinegar broth stock sauce oil paste powder starch noodle cracker husk mix cookie '
	+ 'preserve jam syrup wine chip crumb extract seed flour leaf').split(' '));
// Foods where the plain name does cover it: "chocolate" covers "chocolate chip".
const COVERS_ITS_PRODUCTS = new Set(['chocolate']);

function singular(word: string): string {
	if (word.length < 4 || /(ss|us|is)$/.test(word)) return word;
	return word.replace(/ies?$/, 'y').replace(/oes$/, 'o').replace(/(ch|sh|x|ss)es$/, '$1').replace(/s$/, '');
}

function foodWords(text: string): string[] {
	const words = (text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? []).map(singular);
	for (const food of ONE_FOOD) {
		for (let i = 0; i + food.length <= words.length; i++) {
			if (food.every((word, j) => words[i + j] === word)) words.splice(i, food.length, food.join('_'));
		}
	}
	return words;
}

/**
 * Whether one pantry item covers one recipe ingredient. Compares whole words, in either direction:
 * "beef" covers "ground beef", and "ground beef" covers "beef".
 */
export function covers(item: string, ingredient: string): boolean {
	const a = foodWords(item);
	const b = foodWords(ingredient);
	if (!a.length || !b.length) return false;
	const [small, big] = a.length <= b.length ? [a, b] : [b, a];
	if (!small.every((word) => big.includes(word))) return false;
	const last = big[big.length - 1] ?? '';
	return !PRODUCTS.has(last) || small.includes(last) || small.some((word) => COVERS_ITS_PRODUCTS.has(word));
}

export interface Recipe {
	path: string;
	name: string;
	mainIngredients: string[];
	cuisine: string;
	totalMinutes: string;
}

export interface Match {
	recipe: Recipe;
	matched: number;
	missing: string[];
}

export interface Suggestion {
	ingredient: string;
	recipes: number;
}

/** How each recipe compares with the pantry, best covered first. Recipes without main ingredients are left out. */
export function matchRecipes(recipes: Recipe[], pantry: string[]): Match[] {
	return recipes
		.filter((recipe) => recipe.mainIngredients.length > 0)
		.map((recipe) => {
			const missing = recipe.mainIngredients.filter((ingredient) => !pantry.some((item) => covers(item, ingredient)));
			return { recipe, missing, matched: recipe.mainIngredients.length - missing.length };
		})
		.sort((a, b) => b.matched - a.matched || a.recipe.name.localeCompare(b.recipe.name));
}

export const readyToCook = (matches: Match[]): Match[] => matches.filter((match) => match.missing.length === 0);

/** Recipes short of exactly `count` ingredients, as long as you have at least that many of the others. */
export const missingExactly = (matches: Match[], count: number): Match[] =>
	matches.filter((match) => match.missing.length === count && match.matched >= count);

/** The missing ingredients that the most recipes need, counting only recipes short of one or two. */
export function whatToBuy(matches: Match[], limit = 15): Suggestion[] {
	const suggestions = new Map<string, Suggestion>();
	for (const { missing } of matches) {
		if (missing.length < 1 || missing.length > 2) continue;
		const counted = new Set<string>();
		for (const ingredient of missing) {
			// "egg" and "eggs" are the same thing to buy.
			const key = foodWords(ingredient).join(' ') || ingredient;
			if (counted.has(key)) continue;
			counted.add(key);
			const suggestion = suggestions.get(key) ?? { ingredient, recipes: 0 };
			suggestion.recipes++;
			suggestions.set(key, suggestion);
		}
	}
	return [...suggestions.values()]
		.sort((a, b) => b.recipes - a.recipes || a.ingredient.localeCompare(b.ingredient))
		.slice(0, limit);
}
