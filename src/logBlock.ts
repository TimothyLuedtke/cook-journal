import { Notice } from 'obsidian';
import { LiveBlock } from './liveBlock';
import { LogModal } from './logModal';

export class LogBlock extends LiveBlock {
	protected read(): unknown {
		return null;
	}

	protected draw(): void {
		const button = this.containerEl.createEl('button', { text: 'Log a cook', attr: { type: 'button' } });
		button.addEventListener('click', () => {
			const file = this.plugin.app.vault.getFileByPath(this.sourcePath);
			if (file) new LogModal(this.plugin, file).open();
			else new Notice('Save this note first, then log a cook.');
		});
	}
}
