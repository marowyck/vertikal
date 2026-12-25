# Create a template

A template is a folder. Put it in `templates/` and the API, the worker, the playground and these docs find it on the next start.

```text
templates/quote/
  index.ts          name, fields, files and scenes
  example.json      data that works, checked on start
  scenes.ts         draws each frame
  examples.ts       optional: the example in other languages
  translations.ts   optional: field names and notes in other languages
```

This is a complete one. It shows a sentence for five seconds, in the three formats.

## The fields

Fields are a Zod schema. It checks requests, fills in the reference and builds the form of the playground. Texts in `describe` appear in all of them.

```ts file=examples/templates/quote/index.ts
```

```json file=examples/templates/quote/example.json
```

`media` lists the photos and the music to download, taken from the data. This one has none. Always limit the length of texts: it is what guarantees that they fit.

Two more functions are optional. `brand` says which fields a [saved brand](media) fills in, and `title` gives each video its name in the panel:

```ts
brand: ({ primaryColor }) => ({ primaryColor }),
title: ({ quote }) => quote,
```

## The scenes

A scene is a function that draws one frame on a canvas.

```ts file=examples/templates/quote/scenes.ts
```

The kit in `src/modules/rendering/kit` solves what every template needs:

| Function | What it does |
| --- | --- |
| `layoutOf` | Size, safe area and scale of the format |
| `createTheme` | Readable colours from the client's one |
| `fitText` | Breaks lines and reduces the size until the text fits |
| `sequence` | Puts scenes in order, with transitions |
| `drawLogo`, `drawButton`, `drawIcon` | What their names say |

## One rule

**A frame depends only on the data and on its number.** No clock, no randomness, no network. That is what makes the same request always give the same video.

## See it

Without API or queue:

```sh
docker build --target dev -f docker/Dockerfile -t vertikal-dev .
sh docker/dev.sh "node src/entrypoints/render-cli.ts --template quote --out out/quote.mp4"
sh docker/dev.sh "node scripts/review-sheet.ts quote out/quote.jpg --safe"
```

The second command makes the video. The third puts every scene in the three formats on one image, with the safe area outlined.

Try short and long texts, light and dark colours, and portrait and landscape photos. Then run `npm run build:sdk`, so that the JavaScript library knows the new fields.
