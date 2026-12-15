import { App, TFile, getAllTags, normalizePath } from 'obsidian';
import { Recipe } from './pantry';
import { asFoods, asText, hasTag, property } from './properties';
import { CookJournalSettings } from './settings';

const propertiesOf = (app: App, file: TFile): Record<string, unknown> | undefined =>
	app.metadataCache.getFileCache(file)?.frontmatter;

export function findRecipes(app: App, settings: CookJournalSettings): Recipe[] {
	const folder = settings.recipeFolder ? normalizePath(settings.recipeFolder) : '/';
	return app.vault.getMarkdownFiles()
		.filter((file) => folder === '/' || file.path.startsWith(`${folder}/`))
		.filter((file) => {
			if (!settings.recipeTag) return true;
			const cache = app.metadataCache.getFileCache(file);
			return cache !== null && hasTag(getAllTags(cache) ?? [], settings.recipeTag);
		})
		.map((file) => {
			const properties = propertiesOf(app, file);
			return {
				path: file.path,
				name: file.basename,
				mainIngredients: asFoods(property(properties, settings.mainIngredientsProperty)),
				cuisine: asText(property(properties, settings.cuisineProperty)),
				totalMinutes: asText(property(properties, settings.totalMinutesProperty)),
			};
		});
}

export interface Pantry {
	file: TFile;
	items: string[];
}

export function findPantry(app: App, settings: CookJournalSettings): Pantry | null {
	if (!settings.pantryNote) return null;
	const path = normalizePath(settings.pantryNote);
	const file = app.vault.getFileByPath(path) ?? app.vault.getFileByPath(`${path}.md`);
	if (!file) return null;
	return { file, items: asFoods(property(propertiesOf(app, file), settings.pantryProperty)) };
}
