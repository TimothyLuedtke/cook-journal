# Cook Journal

Scale recipes, see what you can cook with what you have, and log each time you cook, inside your own Obsidian notes.

Cook Journal adds three blocks you can put in any note. Your recipes stay plain Markdown, and the plugin has no pages, planners or accounts of its own.

![A recipe scaled to double, with its ingredients grouped by section](docs/scaler.png)

![Recipes you can make now and recipes missing one ingredient](docs/pantry.png)

![A cooking log with two dated entries under a Log a cook button](docs/log.png)

## What it does

- **Scales ingredients.** Choose ×0.5 to ×3 or type any amount. It handles fractions, ranges (`2 to 3 Tbsp`), joined amounts (`1 cup plus 3 Tbsp.`) and equivalents in brackets (`1 cup (240 g)`). Package sizes such as `2 (15-oz) cans` stay as they are.
- **Converts to metric.** Cups, spoons, fluid ounces, ounces and pounds become millilitres and grams. Volumes stay volumes, so a cup of flour becomes 240 ml, not a weight.
- **Matches your pantry.** Lists the recipes you can make now, the ones missing an ingredient or two, and what to buy next.
- **Logs your cooking.** A short form adds a dated entry to the recipe: who made it, a rating, what you changed, how it went and what to do next time.

## Set it up

### 1. Give recipes these properties

| Property | Used for | Example |
| --- | --- | --- |
| `tags` | Finding recipes | `recipe` |
| `ingredients` | Scaling | a list: `2 cups flour`, `3 eggs` |
| `servings` | Scaling | `4`, `6 to 8 servings` |
| `main_ingredients` | Pantry matching | a list: `egg`, `butter` |
| `cuisine`, `total_minutes` | Shown next to matches (optional) | `French`, `25` |
| `tried` | Turned on when you log a cook (optional) | `false` |

```yaml
---
tags:
  - recipe
servings: 4
total_minutes: 25
cuisine: French
main_ingredients:
  - egg
  - butter
ingredients:
  - "-- Filling --"
  - 3 eggs
  - 1 Tbsp butter
---
```

Split ingredients into sections with a line such as `-- Filling --`, `## Filling`, `For the filling:` or `Filling:`.

Keep `main_ingredients` to the few foods that decide whether you can cook the recipe. A recipe without them can be scaled but not matched.

### 2. Add the scaler to a recipe

Run **Insert ingredient scaler** from the command palette, or type:

````markdown
```recipe-scaler
```
````

The amount you choose is remembered for that note until you close Obsidian. The note itself doesn't change.

### 3. List what you have

Create a note called `Pantry` with a `have` property:

```yaml
---
have:
  - eggs
  - butter
  - rice
---
```

### 4. Add the pantry blocks to any note

The command palette has a command for each, or type:

````markdown
```recipe-pantry
show: ready
```

```recipe-pantry
show: missing
count: 1
```

```recipe-pantry
show: shopping
```
````

| Option | Values |
| --- | --- |
| `show` | `ready`: every main ingredient is covered.<br>`missing`: short of exactly `count` ingredients, with at least that many covered.<br>`shopping`: missing ingredients, ranked by how many recipes need them. Counts recipes short of one or two. |
| `count` | For `missing`: how many ingredients short. The default is 1. |
| `empty` | Your own message for when nothing matches. |

The blocks update when you change your pantry or a recipe.

### 5. Log what you cook

Open a recipe and run **Log a cook** from the command palette. Fill in what you like and choose **Save**. The entry goes into the recipe as plain Markdown, newest first:

```markdown
## Cooking Log

### 2026-12-15
- **Made by:** Sam
- **Rating:** 4/5
- **Changes:** Half the sugar
- **How it went:** Set well, a little sharp
- **Next time:** Bake it 5 minutes longer
```

If the recipe has no `Cooking Log` heading, one is added at the end of the note. For a button in the recipe itself, put this block under the heading, or run **Insert cooking log button**:

````markdown
```recipe-log
```
````

- **Photos:** add them under an entry the way you add any image in Obsidian.
- **Editing:** entries are ordinary text, so change or delete them as you like. The plugin only ever adds new ones.
- **Plain text:** what you type in the form is saved as plain text, so links and formatting typed there don't work. Add those in the note afterwards.
- **Made by:** each device remembers the last name used.
- **Tried:** if the recipe has a `tried` property that is off or empty, it's turned on. The `rating` property isn't touched.

### Settings

You can change the recipe folder, recipe tag, pantry note, cooking log heading and every property name. Clear the name of the `tried` property to stop the plugin changing it. By default the plugin looks through the whole vault for notes tagged `recipe`.

## How pantry matching works

It compares whole words and ignores plurals. `beef` covers `ground beef`, but `ham` doesn't cover `graham cracker`. It also knows that some foods aren't the food they're named after: `rice` doesn't cover `rice vinegar`, and `butter` doesn't cover `peanut butter`.

The food lists are in English. It doesn't track amounts, so one egg counts the same as a dozen.

**Don't rely on matches, tags or converted amounts for allergies.** Always check the recipe itself.

## Save recipes with Obsidian Web Clipper

The [`web-clipper`](web-clipper) folder has two templates for [Obsidian Web Clipper](https://obsidian.md/clipper). They fill in the properties above from a recipe page and add the scaler and an empty cooking log.

- `recipe.json` uses only the recipe data on the page. Add `main_ingredients` yourself afterwards.
- `recipe-ai.json` also asks an AI model for `main_ingredients`, diet, difficulty and substitutions. Set up [Interpreter](https://obsidian.md/help/web-clipper/interpreter) first.

To use one, open Web Clipper's settings, select any template, choose **Import** and pick the file. Recipes are saved to a `Cookbook` folder, which you can change in the template.

Before you use the AI template:

- **Its diet tags are guesses.** Never treat `gluten-free` or `nut-free` as safe for an allergy.
- **The page's recipe text goes to the AI provider you choose**, unless you use a local model. This happens in Web Clipper, not in this plugin.
- **Web Clipper keeps your AI key unencrypted** in the browser's extension storage, and **Export all settings** includes it. Don't share that file.

The templates remove HTML tags, backticks and code fences from everything they take from a page. This stops a web page from planting code that another plugin, such as Dataview, might run. If you add a field, copy the `replace` filter from a field next to it.

## Privacy

- **Network:** none. The plugin never connects to the internet and collects nothing.
- **Reads:** the properties and tags of notes in your vault, through Obsidian's own index. It reads a recipe's full text only to add a log entry.
- **Writes:** its settings, in the plugin's `data.json`, and the last **Made by** name, in Obsidian's storage on your device. It changes a note only when you save a log entry or run one of the **Insert** commands.
- **Safety:** text from notes is always shown as plain text. The plugin never runs code from a note, and it doesn't need Dataview.

## Compatibility

Needs Obsidian 1.13 or later. Tested on macOS with Obsidian 1.15.1. The phone layout was checked with Obsidian's mobile emulation, not on a real iPhone or Android phone. [Open an issue](https://github.com/TimothyLuedtke/cook-journal/issues) if something looks wrong on yours.

## Install by hand

Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/TimothyLuedtke/cook-journal/releases/latest) into `<your vault>/.obsidian/plugins/cook-journal/`. Restart Obsidian, then turn on **Cook Journal** under **Settings → Community plugins**.

## Development

Needs Node.js 22.18 or later.

```bash
npm ci
npm run check
npm run test-vault
```

`check` runs Obsidian's lint rules, the tests and the build. `test-vault` builds the plugin into [`test-vault`](test-vault), a small vault of made-up recipes you can open in Obsidian.

To release, run `npm version <x.y.z>` and push the commit and tag. GitHub then builds the plugin and drafts a release for you to publish.

## License

[MIT](LICENSE)
