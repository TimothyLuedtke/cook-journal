import { Editor, Plugin } from 'obsidian';
import { PantryBlock } from './pantryBlock';
import { PantryOptions, parsePantryOptions } from './pantryOptions';
import { ScaleOptions } from './scaler';
import { ScalerBlock } from './scalerBlock';
import { CookJournalSettings, CookJournalSettingTab, DEFAULT_SETTINGS, readSettings } from './settings';

const SCALER_BLOCK = 'recipe-scaler';
const PANTRY_BLOCK = 'recipe-pantry';

export default class CookJournalPlugin extends Plugin {
	settings: CookJournalSettings = DEFAULT_SETTINGS;
	private settingsListeners = new Set<() => void>();
	private scaleOptions = new Map<string, ScaleOptions>();

	async onload(): Promise<void> {
		this.settings = readSettings(await this.loadData());
		this.addSettingTab(new CookJournalSettingTab(this.app, this));

		this.registerMarkdownCodeBlockProcessor(SCALER_BLOCK, (_source, el, ctx) => {
			ctx.addChild(new ScalerBlock(el, this, ctx.sourcePath));
		});
		this.registerMarkdownCodeBlockProcessor(PANTRY_BLOCK, (source, el, ctx) => {
			let options: PantryOptions;
			try {
				options = parsePantryOptions(source);
			} catch (error) {
				el.createEl('p', { cls: 'cook-journal-error', text: error instanceof Error ? error.message : String(error) });
				return;
			}
			ctx.addChild(new PantryBlock(el, this, ctx.sourcePath, options));
		});

		this.addInsertCommand('insert-scaler', 'Insert ingredient scaler', SCALER_BLOCK);
		this.addInsertCommand('insert-ready', 'Insert recipes I can make now', PANTRY_BLOCK, 'show: ready');
		this.addInsertCommand('insert-missing', 'Insert recipes missing a few ingredients', PANTRY_BLOCK, 'show: missing\ncount: 1');
		this.addInsertCommand('insert-shopping', 'Insert what to buy next', PANTRY_BLOCK, 'show: shopping');
	}

	async onExternalSettingsChange(): Promise<void> {
		this.settings = readSettings(await this.loadData());
		this.notifySettingsChange();
	}

	async updateSettings(changes: Record<string, unknown>): Promise<void> {
		this.settings = readSettings({ ...this.settings, ...changes });
		this.notifySettingsChange();
		await this.saveData(this.settings);
	}

	/** Calls `listener` after every settings change. Returns a function that stops it. */
	onSettingsChange(listener: () => void): () => void {
		this.settingsListeners.add(listener);
		return () => this.settingsListeners.delete(listener);
	}

	/** The scale and units last chosen for a note, until Obsidian closes. */
	scaleOptionsFor(path: string): ScaleOptions {
		const options = this.scaleOptions.get(path) ?? { scale: 1, metric: false };
		this.scaleOptions.set(path, options);
		return options;
	}

	private notifySettingsChange(): void {
		for (const listener of this.settingsListeners) listener();
	}

	private addInsertCommand(id: string, name: string, block: string, content = ''): void {
		this.addCommand({
			id,
			name,
			editorCallback: (editor: Editor) => {
				// A block has to start on its own line.
				const before = editor.getCursor('from').ch > 0 ? '\n' : '';
				editor.replaceSelection(`${before}\`\`\`${block}\n${content ? `${content}\n` : ''}\`\`\`\n`);
			},
		});
	}
}
