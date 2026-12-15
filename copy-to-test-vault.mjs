import { copyFileSync, mkdirSync } from 'node:fs';

const target = 'test-vault/.obsidian/plugins/cook-journal';
mkdirSync(target, { recursive: true });
for (const file of ['main.js', 'manifest.json', 'styles.css']) copyFileSync(file, `${target}/${file}`);
console.log(`Copied the plugin to ${target}`);
