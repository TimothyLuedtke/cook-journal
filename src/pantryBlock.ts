import { Keymap } from 'obsidian';
import { LiveBlock } from './liveBlock';
import type CookJournalPlugin from './main';
import { Match, matchRecipes, missingExactly, readyToCook, Suggestion, whatToBuy } from './pantry';
import { PantryOptions } from './pantryOptions';
import { findPantry, findRecipes } from './vaultRecipes';

type Content =
	| { kind: 'message'; text: string; link?: { path: string; name: string }; note?: string }
	| { kind: 'recipes'; matches: Match[]; showMissing: boolean; note?: string }
	| { kind: 'shopping'; suggestions: Suggestion[] };

const NOTHING_FOUND: Record<PantryOptions['show'], string> = {
	ready: 'No recipe is fully covered yet.',
	missing: 'No recipes are this close.',
	shopping: 'No recipe is within one or two ingredients yet. Add more to your pantry first.',
};

export class PantryBlock extends LiveBlock {
	private content: Content = { kind: 'message', text: '' };

	constructor(containerEl: HTMLElement, plugin: CookJournalPlugin, sourcePath: string, private options: PantryOptions) {
		super(containerEl, plugin, sourcePath);
	}

	protected read(): unknown {
		this.content = this.find();
		return this.content;
	}

	private find(): Content {
		const { app, settings } = this.plugin;
		const { show, count, empty } = this.options;

		const pantry = findPantry(app, settings);
		if (!pantry) {
			const wanted = settings.pantryNote ? `Can't find the pantry note "${settings.pantryNote}".` : 'No pantry note is set.';
			return { kind: 'message', text: `${wanted} Choose it in the Cook Journal settings.` };
		}
		if (!pantry.items.length) {
			return {
				kind: 'message',
				text: `List what you have in the "${settings.pantryProperty}" property of `,
				link: { path: pantry.file.path, name: pantry.file.basename },
			};
		}

		const recipes = findRecipes(app, settings);
		if (!recipes.length) {
			return { kind: 'message', text: 'No recipes found. Check the recipe folder and tag in the Cook Journal settings.' };
		}
		const matches = matchRecipes(recipes, pantry.items);
		const unlisted = recipes.length - matches.length;
		if (!matches.length) {
			return { kind: 'message', text: `None of your recipes has a "${settings.mainIngredientsProperty}" property to compare.` };
		}

		const note = show === 'ready' && unlisted
			? `Not compared, because "${settings.mainIngredientsProperty}" is empty: ${unlisted} ${unlisted === 1 ? 'recipe' : 'recipes'}.`
			: undefined;

		if (show === 'shopping') {
			const suggestions = whatToBuy(matches);
			if (suggestions.length) return { kind: 'shopping', suggestions };
		} else {
			const found = show === 'ready' ? readyToCook(matches) : missingExactly(matches, count);
			if (found.length) return { kind: 'recipes', matches: found, showMissing: show === 'missing', note };
		}
		return { kind: 'message', text: empty ?? NOTHING_FOUND[show], note };
	}

	protected draw(): void {
		const { containerEl: root, content } = this;
		root.addClass('cook-journal-pantry');
		if (content.kind === 'message') {
			const message = root.createEl('p', { cls: 'cook-journal-note', text: content.text });
			if (content.link) {
				this.link(message, content.link.path, content.link.name);
				message.appendText('.');
			}
		} else if (content.kind === 'shopping') {
			const rows = this.table(['Ingredient', 'Recipes that need it']);
			for (const { ingredient, recipes } of content.suggestions) {
				const row = rows.createEl('tr');
				row.createEl('td', { text: ingredient });
				row.createEl('td', { text: String(recipes) });
			}
		} else {
			const rows = this.table(['Recipe', ...(content.showMissing ? ['Need to buy'] : []), 'Cuisine', 'Time']);
			for (const { recipe, missing } of content.matches) {
				const row = rows.createEl('tr');
				this.link(row.createEl('td'), recipe.path, recipe.name);
				if (content.showMissing) row.createEl('td', { text: missing.join(', ') });
				row.createEl('td', { text: recipe.cuisine });
				row.createEl('td', { text: /^[\d.]+$/.test(recipe.totalMinutes) ? `${recipe.totalMinutes} min` : recipe.totalMinutes });
			}
		}
		if (content.kind !== 'shopping' && content.note) root.createEl('p', { cls: 'cook-journal-note', text: content.note });
	}

	private table(headings: string[]): HTMLElement {
		const table = this.containerEl.createDiv({ cls: 'cook-journal-table' }).createEl('table');
		const head = table.createEl('thead').createEl('tr');
		for (const text of headings) head.createEl('th', { text, attr: { scope: 'col' } });
		return table.createEl('tbody');
	}

	private link(parent: HTMLElement, path: string, name: string): void {
		const { workspace } = this.plugin.app;
		const link = parent.createEl('a', { cls: 'internal-link', text: name, href: path, attr: { 'data-href': path } });
		const open = (event: MouseEvent) => {
			// Obsidian would open it a second time.
			event.preventDefault();
			event.stopPropagation();
			void workspace.openLinkText(path, this.sourcePath, Keymap.isModEvent(event));
		};
		link.addEventListener('click', open);
		link.addEventListener('auxclick', (event) => {
			if (event.button === 1) open(event);
		});
	}
}
