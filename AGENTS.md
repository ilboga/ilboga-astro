# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

ilboga's personal digital garden: a second brain that is also published, loosely inspired by Tiago Forte's PARA (categories) and CODE (Capture, Organize, Distill, Express). Everything — content, routes, field names — is in English. The visual style is ported from the previous personal site (`~/Web/ilboga-front`, Next.js), whose single page is now the home (`/`).

Astro 7, static output, strict TypeScript, Tailwind 4 via `@tailwindcss/vite`. No test runner, no linter.

## Commands

Package manager is **pnpm**; Node >= 22.12.0.

- `pnpm install` — install dependencies
- `pnpm astro check` — type-check and validate content (run before committing)
- `pnpm build` — production build to `./dist/`; also fails on any invalid content
- `pnpm preview` — serve the built site locally

When starting the dev server, use background mode (plain `pnpm dev` blocks):

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`. Dev server runs at `localhost:4321`. A dev server started before `content/` changed structurally (new folders) can serve stale 404s: restart it.

TypeScript is pinned to 6.x because `@astrojs/check` does not support 7 yet.

## Content model

Content lives in `content/` (outside `src/`), one Markdown file per entry, id = file name. Collections are defined in `src/content.config.ts` with strict schemas: an unknown field or a reference to a missing entry fails the build.

| Collection | What it is | Key fields |
|---|---|---|
| `projects` | Work with a goal and an end | `status` (active/paused/done/dropped), `goal`, `areas[]` (min 1), `tools[]` |
| `areas` | Domains tended with no end date | `description`, `question` |
| `tools` | What things are built with; body = usage notes | `kind`, `url?`, `areas[]` |
| `notes` | The atomic unit: notes, links, excerpts | `kind`, `source?`, `areas[]`, `projects[]`, `tools[]`, `stage` (seed/budding/evergreen), `summary?` |

- Relations are written **once**, on the more specific side (a project lists its areas and tools; a note lists what it is about). Reverse links are computed, never stored.
- The archive is not a folder: it is the view of projects with status `done` or `dropped`. Project URLs never change when archived.
- `stage` is both garden maturity and how far a note has been distilled. A note with no relations is an inbox item.
- Note titles are claims ("Configuration lives in the image"), so the title is already the summary.

**Content must stay at method level.** The site is public: no client names or domains, server users/permissions, ports, paths, bot handles, tokens or software versions. Describe the idea, not the installation.

## Code architecture

- `src/lib/garden.ts` is the single entry point pages use to read content: sorted getters, `isArchived`, backlink queries (`projectsInArea`, `notesAboutTool`, …), `resolve()` for stored references (throws a readable error on a missing one), and `hrefOf`/`metaOf` for links and list labels. Add new queries here rather than calling `getCollection` from pages.
- `src/components/Row.astro` is the list row from the old CV (title, dashed leader, muted meta); `EntryList.astro` renders any garden entries with it, `RefLinks.astro` renders a line of linked references.
- `src/pages/<collection>/[id].astro` are the detail pages; `src/pages/index.astro` (the home, ex about page) reads `src/data/cv.ts` (the age in the bio is computed from the birth date at build time, so it changes with the first build after a birthday); `src/pages/digital-garden.astro` is the garden index. There is no i18n: routes are not prefixed by language.
- `src/layouts/Layout.astro` is the frame of every page: all the text on the left in a 36rem column, the tiles on the right (see below), the footer at the bottom. There is no menu, by choice: `Header.astro` is only the logo "ilboga.dev" (Avenue X, 1.5rem) on the first row of tiles, and the garden's pages are reached from links in the text or by address. The top area is `top` tiles tall (prop, 3 by default): the home uses `top={5}` and puts its display-size h1 at the bottom of it through the `title` slot (class `site-title`); the other pages start their content under it. `Footer.astro` is a two-column colophon (credits left, theme switch right) under a dashed rule. The design came out of a round of prototypes with Emil Kowalski's `prototype` skill (variant "Editoriale", tiles "Sfumata").
- `src/components/TruchetPattern.astro` is the decorative pattern, placed in `Layout.astro`, on a 4rem grid (3rem on phones): from 40rem a solid shape anchored to the top-right corner, whose top row is `--top` tiles wide (4 to 7 with the viewport, set in `Layout.astro`) and which tapers with a frayed edge into a 2-tile column, over the top area and, where the viewport leaves room beside the text, a few rows below it, so the fade is long; the column scrolls with the page and then sticks to the top (`position: sticky`, as tall as the viewport). Below 40rem only a 3x2 band next to the logo. Tiles are addressed by column from the right (`--c`) and row (`--r`; the column's rows continue the shape's through `rowOffset`), so shape and column are one grid. Which tiles the shape (`shape="dissolve"`) shows is decided at build time by `dissolveMasks` in `src/lib/truchet.ts`, for each width of the viewport (`stops`: top width, tiles that fit beside the text): solid inside, a frayed edge about 3 tiles wide around a width that shrinks row by row, no hole between two tiles of a row, no tile sticking out of the edge alone or left with no neighbour; each tile gets a bitmask (`--mask`) and the CSS shows the bit of the current `--bp` (set by the layout's breakpoints), scaling hidden tiles to 0. The tile geometry is in `src/lib/truchet.ts`, taken from Book of Shapes' Quarter Arc Truchet, with the rings centred on the grid radii so that tiles meeting on an edge or corner draw one line, not two side by side. The rotation of every tile is computed in CSS (sine hash of the tile index and `--seed`, needs `sin()`/`mod()`/`round()`/`hypot()`/`sqrt()`/`pow()`); `src/components/TruchetSeed.astro` (in the `<head>`) is the only JS: it writes `--seed`, `--prev`, `--turn` and the wave's origin `--oc`/`--or` on the root. A new seed plays a CSS animation from the previous orientation of each tile to the new one, as a radial wave (delay by the square root of the distance from the origin, strong ease-in-out): on every navigation from the top-right corner, and when a tile is hovered from that tile (only with a pointer that can hover and without reduced motion, where the tiles catch the pointer; hovers during a wave are ignored). The column's chunks of rows below the viewport are `display: none` through rem media queries, so only the tiles that can be seen are rendered and animated. `<ClientRouter />` (in `Layout.astro`) makes navigation client-side: the svgs use `transition:persist` (their ids carry the top area's height, so pages with another height do not reuse them), and a navigation during an animation settles the pattern without animating. Bundled scripts run once under the router: a page script that has to run on every page hooks into `astro:page-load`.
- Style tokens are in `src/styles/global.css` (`@theme`): `background`, `foreground`, `muted` (a warm grey, Tailwind stone-600, kept as hex), `pattern` (the tiles: the other theme's muted grey, about 2.3:1 in both themes, so the pattern is a texture a step below the secondary text and the palette gains no colour), `font-sans` (Helvetica), `font-heading` (Avenue X, a local font loaded through Astro's fonts API in `astro.config.mjs`). Headings use Avenue X at its only weight (400: a bold would be synthesized by the browser, the prose headings are reset too), with tight leading and negative tracking; Avenue X has no accented letters, so text that may contain them (the university on the home) uses the body font. Links are underlined with a thin line set a little below the letters; on hover (only with a pointer that can hover) and on keyboard focus it thickens and rises towards them, in 150ms `ease` (no transition with reduced motion), and the logo's underline fades in; the rules are unlayered in `global.css` so they reach prose links too. Markdown bodies use `prose lg:prose-lg`, with the plugin's colors remapped to the tokens. Dark theme: `.dark` / `.light` on `<html>` (`@custom-variant dark`, as in the Tailwind docs) redefines the colour tokens in `global.css` (warm near-black stone-900, light grey stone-400, tiles stone-600), which is all it takes since every colour goes through them; the same dark values also sit in a `prefers-color-scheme` block, so the site is dark with no script, and `@media print` always goes back to light. `src/components/ThemeInit.astro` (in the `<head>`) owns the logic: system preference by default, the choice in `localStorage.theme`, re-applied after every router swap, and a change of theme crossfades the page through a view transition (with reduced motion too, only shorter: it is opacity, and a jump in brightness is what reduced motion should avoid). `ThemeSwitch.astro` is the switch in the footer, after the "Toggle buttons" chapter of Heydon Pickering's Inclusive Components: two named states, so a `role="radiogroup"` labelled "theme" with two native radios whose names, "light" and "dark", are visually hidden text; seen, it is the book's two-part track with a sun and a moon, the chosen one in a filled block that moves between them like a drop (two edges on separate timings, the trailing one on a `linear()` spring, the icons turning on the same spring, 300ms in all; a press scales the track to 0.97), lifted out of the crossfade with its own `view-transition-name`; it never animates on load or after a navigation. The switch has no script of its own: `ThemeInit.astro` checks the right radio and listens to `change` (delegated on `document`, since the router rebuilds the header), and the CSS reacts to `:checked`.

## Astro 7 API notes

`chub get astro/astro` documents Astro 6 and its collection example is outdated. In this project: `defineCollection`/`reference`/`render` from `astro:content`, `glob` from `astro/loaders`, `z` from `astro/zod` (Zod 4). Importing `z` from `astro:content` is deprecated.

## Deploy

Every push to the `staging` branch is built by GitHub Actions (`.github/workflows/deploy.yml`) and published on `staging.ilboga.dev`, served by Caddy on a personal server. Production (`ilboga.dev`, canonical; `www` redirects to it) is on the same server and is published by hand with `.github/workflows/promote.yml`, which puts a staging build's very files (its artifact, kept 7 days) on it. The server side (forced-command deploy script, one key per target, Caddy config) and the runbook are in `deploy/` (`deploy/README.md`).

## Git

- Identity for this repo is the personal GitHub account: `user.name ilboga`, `user.email michaelbogani@gmail.com` (set locally; the global config is the work account).
- Remote: `git@github-ilboga:ilboga/ilboga-astro.git`, using the `github-ilboga` host alias from `~/.ssh/config`. `gh` is logged into the work account, so don't use it for this repo.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)

## Notes

- `CLAUDE.md` is a symlink to `AGENTS.md`; edit `AGENTS.md` (writing through the symlink is refused).
