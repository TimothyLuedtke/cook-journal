import { MarkdownRenderChild, debounce } from 'obsidian';
import type CookJournalPlugin from './main';

/** A block in a note that redraws when the notes or settings it depends on change. */
export abstract class LiveBlock extends MarkdownRenderChild {
	private drawn: string | undefined;
	private refreshSoon = debounce(() => this.refresh(), 250, true);

	constructor(containerEl: HTMLElement, protected plugin: CookJournalPlugin, protected sourcePath: string) {
		super(containerEl);
	}

	onload(): void {
		const { metadataCache, vault } = this.plugin.app;
		this.registerEvent(metadataCache.on('changed', this.refreshSoon));
		this.registerEvent(metadataCache.on('resolved', this.refreshSoon));
		this.registerEvent(vault.on('rename', (file, oldPath) => {
			if (oldPath === this.sourcePath) this.sourcePath = file.path;
			this.refreshSoon();
		}));
		this.registerEvent(vault.on('delete', this.refreshSoon));
		this.register(this.plugin.onSettingsChange(() => this.refresh()));
		this.register(() => this.refreshSoon.cancel());
		this.refresh();
	}

	private refresh(): void {
		const content = this.read();
		// Redrawing for nothing would lose the reader's keyboard focus and place.
		const signature = JSON.stringify(content);
		if (signature === this.drawn) return;
		this.drawn = signature;
		this.containerEl.empty();
		this.draw();
	}

	/** Everything the block shows, read fresh from the vault. */
	protected abstract read(): unknown;

	/** Fills the empty container with what `read` last found. */
	protected abstract draw(): void;
}
