import { App, PluginSettingTab, SettingDefinition, SettingDefinitionItem } from 'obsidian';
import { logHeading } from './cookingLog';
import type CookJournalPlugin from './main';

export interface CookJournalSettings {
	recipeFolder: string;
	recipeTag: string;
	pantryNote: string;
	pantryProperty: string;
	ingredientsProperty: string;
	servingsProperty: string;
	mainIngredientsProperty: string;
	cuisineProperty: string;
	totalMinutesProperty: string;
	logHeading: string;
	triedProperty: string;
}

export const DEFAULT_SETTINGS: CookJournalSettings = {
	recipeFolder: '',
	recipeTag: 'recipe',
	pantryNote: 'Pantry.md',
	pantryProperty: 'have',
	ingredientsProperty: 'ingredients',
	servingsProperty: 'servings',
	mainIngredientsProperty: 'main_ingredients',
	cuisineProperty: 'cuisine',
	totalMinutesProperty: 'total_minutes',
	logHeading: 'Cooking Log',
	triedProperty: 'tried',
};

// These may be left empty; the others may not.
const OPTIONAL: (keyof CookJournalSettings)[] = ['recipeFolder', 'recipeTag', 'pantryNote', 'triedProperty'];

/** Saved settings over the defaults, ignoring anything that isn't usable. */
export function readSettings(saved: unknown): CookJournalSettings {
	const settings = { ...DEFAULT_SETTINGS };
	if (saved === null || typeof saved !== 'object') return settings;
	for (const key of Object.keys(settings) as (keyof CookJournalSettings)[]) {
		const value = (saved as Record<string, unknown>)[key];
		if (typeof value === 'string' && (value.trim() || OPTIONAL.includes(key))) settings[key] = value.trim();
	}
	settings.logHeading = logHeading(settings.logHeading) || DEFAULT_SETTINGS.logHeading;
	return settings;
}

export class CookJournalSettingTab extends PluginSettingTab {
	constructor(app: App, private cookJournal: CookJournalPlugin) {
		super(app, cookJournal);
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const propertyName = (name: string, desc: string, key: keyof CookJournalSettings): SettingDefinition => ({
			name,
			desc,
			control: {
				type: 'text',
				key,
				placeholder: DEFAULT_SETTINGS[key],
				validate: (value: string) => (value.trim() ? undefined : 'Enter a property name.'),
			},
		});

		return [
			{
				name: 'Recipe folder',
				desc: 'Where your recipes are, including subfolders. Leave empty to look in the whole vault.',
				control: { type: 'folder', key: 'recipeFolder', includeRoot: true, placeholder: 'Whole vault' },
			},
			{
				name: 'Recipe tag',
				desc: 'Only notes with this tag count as recipes. Leave empty to count every note in the folder.',
				control: { type: 'text', key: 'recipeTag', placeholder: 'No tag needed' },
			},
			{
				name: 'Pantry note',
				desc: 'The note that lists what you have at home.',
				control: {
					type: 'file',
					key: 'pantryNote',
					placeholder: DEFAULT_SETTINGS.pantryNote,
					filter: (file) => file.extension === 'md',
				},
			},
			{
				name: 'Cooking log heading',
				desc: 'New entries go under this heading. If a recipe doesn\'t have it yet, it\'s added at the end of the note.',
				control: {
					type: 'text',
					key: 'logHeading',
					placeholder: DEFAULT_SETTINGS.logHeading,
					validate: (value: string) => (logHeading(value) ? undefined : 'Enter a heading.'),
				},
			},
			{
				type: 'group',
				heading: 'Property names',
				items: [
					propertyName('Pantry items', 'In the pantry note: the list of foods you have.', 'pantryProperty'),
					propertyName('Ingredients', 'In a recipe: the full ingredient list that gets scaled.', 'ingredientsProperty'),
					propertyName('Servings', 'In a recipe: how many it serves or makes.', 'servingsProperty'),
					propertyName('Main ingredients', 'In a recipe: the few foods that are compared with your pantry.', 'mainIngredientsProperty'),
					propertyName('Cuisine', 'In a recipe: shown next to matching recipes.', 'cuisineProperty'),
					propertyName('Total minutes', 'In a recipe: shown next to matching recipes.', 'totalMinutesProperty'),
					{
						name: 'Tried',
						desc: 'In a recipe: a checkbox that logging a cook turns on, if the recipe has it. Leave empty to never change it.',
						control: { type: 'text', key: 'triedProperty', placeholder: 'Don\'t change' },
					},
				],
			},
		];
	}

	getControlValue(key: string): unknown {
		return this.cookJournal.settings[key as keyof CookJournalSettings];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		await this.cookJournal.updateSettings({ [key]: value });
	}
}
