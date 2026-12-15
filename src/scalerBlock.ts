import { LiveBlock } from './liveBlock';
import { asLines, asText, property } from './properties';
import { ScaleOptions, scaleIngredients, servingsText } from './scaler';

const PRESETS = [0.5, 1, 1.5, 2, 3];

export class ScalerBlock extends LiveBlock {
	private ingredients: string[] = [];
	private servings = '';

	protected read(): unknown {
		const { app, settings } = this.plugin;
		const file = app.vault.getFileByPath(this.sourcePath);
		const properties = file ? app.metadataCache.getFileCache(file)?.frontmatter : undefined;
		this.ingredients = asLines(property(properties, settings.ingredientsProperty));
		this.servings = asText(property(properties, settings.servingsProperty));
		return [this.ingredients, this.servings, settings.ingredientsProperty];
	}

	protected draw(): void {
		const root = this.containerEl;
		root.addClass('cook-journal-scaler');
		if (!this.ingredients.length) {
			root.createEl('p', {
				cls: 'cook-journal-note',
				text: `This note has no "${this.plugin.settings.ingredientsProperty}" property to scale.`,
			});
			return;
		}

		// Kept by the plugin, because Obsidian rebuilds blocks as you scroll.
		const options = this.plugin.scaleOptionsFor(this.sourcePath);

		const controls = root.createDiv({ cls: 'cook-journal-controls' });
		const presets = controls.createDiv({ cls: 'cook-journal-presets', attr: { role: 'group', 'aria-label': 'Scale recipe' } });
		const buttons = PRESETS.map((scale) => {
			const button = presets.createEl('button', { text: `×${scale}`, attr: { type: 'button' } });
			button.addEventListener('click', () => {
				options.scale = scale;
				custom.value = String(scale);
				show();
			});
			return { button, scale };
		});

		const customLabel = controls.createEl('label', { text: 'Custom' });
		const custom = customLabel.createEl('input', {
			type: 'number',
			attr: { min: '0.1', step: 'any', inputmode: 'decimal' },
		});
		custom.value = String(options.scale);
		custom.addEventListener('input', () => {
			const scale = custom.valueAsNumber;
			options.scale = Number.isFinite(scale) && scale > 0 ? scale : 1;
			show();
		});

		const metricLabel = controls.createEl('label');
		const metric = metricLabel.createEl('input', { type: 'checkbox' });
		metric.checked = options.metric;
		metricLabel.appendText('Metric');
		metric.addEventListener('change', () => {
			options.metric = metric.checked;
			show();
		});

		const servings = root.createDiv({ cls: 'cook-journal-note', attr: { 'aria-live': 'polite' } });
		const list = root.createDiv();

		const show = () => {
			for (const { button, scale } of buttons) {
				button.toggleClass('mod-cta', scale === options.scale);
				button.setAttribute('aria-pressed', String(scale === options.scale));
			}
			servings.setText(servingsText(this.servings, options.scale));
			this.drawIngredients(list, options);
		};
		show();
	}

	private drawIngredients(container: HTMLElement, options: ScaleOptions): void {
		container.empty();
		let items: HTMLElement | undefined;
		for (const { kind, text } of scaleIngredients(this.ingredients, options)) {
			if (kind === 'section') {
				container.createDiv({ cls: 'cook-journal-section', text, attr: { role: 'heading', 'aria-level': '4' } });
				items = undefined;
			} else {
				items ??= container.createEl('ul');
				items.createEl('li', { text });
			}
		}
	}
}
