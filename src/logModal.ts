import { ButtonComponent, Modal, Notice, Setting, TFile } from 'obsidian';
import { localDate, LogEntry } from './cookingLog';
import type CookJournalPlugin from './main';

// Kept on this device, not in the synced settings, because each cook may have their own.
const MADE_BY_KEY = 'cook-journal-made-by';

export class LogModal extends Modal {
	private entry: LogEntry;
	private saving = false;
	private saved = false;
	private saveButton: ButtonComponent | undefined;
	private errorEl: HTMLElement | undefined;

	constructor(private plugin: CookJournalPlugin, private file: TFile) {
		super(plugin.app);
		const madeBy: unknown = this.app.loadLocalStorage(MADE_BY_KEY);
		this.entry = plugin.logDrafts.get(file) ?? {
			date: localDate(new Date()),
			madeBy: typeof madeBy === 'string' ? madeBy : '',
			rating: '',
			changes: '',
			howItWent: '',
			nextTime: '',
		};
	}

	onOpen(): void {
		const { contentEl, entry } = this;
		this.setTitle('Log a cook');
		contentEl.createEl('p', { cls: 'cook-journal-note', text: this.file.basename });

		new Setting(contentEl).setName('Date').addText((text) => {
			text.inputEl.type = 'date';
			text.inputEl.addClass('cook-journal-log-date');
			text.inputEl.setAttribute('aria-label', 'Date');
			text.setValue(entry.date).onChange((value) => { entry.date = value; });
		});
		new Setting(contentEl).setName('Made by').addText((text) => {
			text.inputEl.setAttribute('aria-label', 'Made by');
			text.setValue(entry.madeBy).onChange((value) => { entry.madeBy = value; });
		});
		new Setting(contentEl).setName('Rating').addDropdown((dropdown) => {
			dropdown.selectEl.setAttribute('aria-label', 'Rating');
			dropdown.addOption('', 'Not rated');
			for (const rating of ['5', '4', '3', '2', '1']) dropdown.addOption(rating, `${rating}/5`);
			dropdown.setValue(entry.rating).onChange((value) => { entry.rating = value; });
		});
		this.addTextArea('Changes', 'changes');
		this.addTextArea('How it went', 'howItWent');
		this.addTextArea('Next time', 'nextTime');

		this.errorEl = contentEl.createEl('p', { cls: 'cook-journal-error', attr: { role: 'alert' } });
		this.errorEl.hide();
		new Setting(contentEl).addButton((button) => {
			this.saveButton = button.setButtonText('Save').setCta().onClick(() => this.save());
		});
		this.scope.register(['Mod'], 'Enter', () => {
			void this.save();
			return false;
		});
	}

	onClose(): void {
		const { changes, howItWent, nextTime, rating } = this.entry;
		// Closing by accident shouldn't lose what was typed.
		if (!this.saved && (changes || howItWent || nextTime || rating)) this.plugin.logDrafts.set(this.file, this.entry);
		else this.plugin.logDrafts.delete(this.file);
		this.contentEl.empty();
	}

	private addTextArea(name: string, key: 'changes' | 'howItWent' | 'nextTime'): void {
		new Setting(this.contentEl).setName(name).setClass('cook-journal-log-field').addTextArea((area) => {
			area.inputEl.rows = 2;
			area.inputEl.setAttribute('aria-label', name);
			area.setValue(this.entry[key]).onChange((value) => { this.entry[key] = value; });
		});
	}

	private async save(): Promise<void> {
		if (this.saving || this.saved) return;
		this.saving = true;
		this.saveButton?.setDisabled(true);
		this.errorEl?.hide();
		try {
			await this.plugin.saveLogEntry(this.file, this.entry);
		} catch (error) {
			this.errorEl?.setText(error instanceof Error ? error.message : String(error));
			this.errorEl?.show();
			this.saveButton?.setDisabled(false);
			return;
		} finally {
			this.saving = false;
		}
		this.saved = true;
		this.plugin.logDrafts.delete(this.file);
		this.app.saveLocalStorage(MADE_BY_KEY, this.entry.madeBy.trim() || null);
		new Notice('Added to the cooking log.');
		this.close();
	}
}
