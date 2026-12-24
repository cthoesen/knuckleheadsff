---
name: Knuckleheads Fantasy Football
description: Game Program. An old game-day program on the outside, a clean scorecard on the inside.
colors:
  newsprint: "#f1e7d0"
  press-ink: "#231a14"
  vermilion: "#b93a1e"
  practice-olive: "#5f6439"
  wheat: "#ddb468"
  dark-background: "#1e1713"
  dark-card: "#2a211b"
  dark-raised: "#372b23"
  dark-input-border: "#94806d"
  dark-text-secondary: "#cfc1aa"
  dark-text-muted: "#b3a48f"
  success-on-dark: "#b7c784"
  danger: "#a3134f"
  danger-text-on-dark: "#ff9cc0"
typography:
  heading:
    fontFamily: "Pridi, Rockwell, serif"
    fontWeight: 700
    letterSpacing: "0.045em"
  body:
    fontFamily: "Public Sans, Helvetica Neue, Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  none: "0"
components:
  button-primary:
    backgroundColor: "{colors.vermilion}"
    textColor: "#ffffff"
    rounded: "{rounded.none}"
    height: "44px"
    padding: "0 20px"
  button-primary-hover:
    backgroundColor: "#9c2e15"
  input:
    backgroundColor: "{colors.dark-card}"
    textColor: "{colors.newsprint}"
    rounded: "{rounded.none}"
    height: "44px"
---

# DESIGN.md

Source of truth for knuckleheadsff.com. Tokens live in `app/game-program.css`, adapted from the approved
Claude Design export. Use a token, not a raw value.

**Moving over page by page.** A page has the new look when its route is wrapped in `<GameProgram>`
(`app/components/gp/GameProgram.tsx`). So far: `/draft-order/*`. Every other page still uses the old arcade
tokens in `app/globals.css` and `app/components/kff/`. Don't build anything new on those, and don't mix the
two on one page. The MFL skins in `public/css/` are separate and not covered here.

## Overview

- Vintage football first, sports tech second: a screen-printed program that holds a very good stats tool.
- Voice: a cocky commissioner who has read every line of the bylaws. Short and funny in headlines and empty
  states; plain and exact about money, rules, deadlines and errors.
- The homepage is light. Tools and league hubs are dark, under the same cream header.
- The four leagues share one palette. Crests, names and codes tell them apart, never color.

## Colors

- **Vermilion** is the brand: primary button, active navigation, header rule, large light-mode headings. On
  dark it is for fills and rules, never small text. It never means something is wrong.
- **Wheat** is the accent on dark: links, focus rings, active tabs, group dividers, "Projected".
- **Practice Olive** fills stitched league patches and the active filter. Small text on it is Newsprint or
  white, never Wheat.
- **Flag Berry** (`destructive`) is the only error color. Use `destructive-text` for words on dark.
- `success` is a light olive for good news such as "Alive".
- Every status has an icon and words. Color is only the third signal.

## Typography

- **Pridi** for headings and the wordmark, through `heading-hero` and `heading-1` to `heading-6`. They set the
  letter spacing for each size and turn kerning and ligatures off, so don't restyle them by hand.
- **Public Sans** for everything else, including buttons, labels and tables.
- Numbers use the `num` utility (tabular figures). No monospace.
- Prose stays near `max-w-[56ch]`, about 75 characters.

## Layout

- Content is `max-w-page` (84rem) with 16px side padding on phones and 32px from `md`.
- Phones get `SiteTabBar`: Home, Leagues, Tools, History, the same on every page. League links go in
  `LeagueTabs` under the page header.
- Wide tables become a list below `lg`: the columns people came for on top, the rest on a second line. No
  sideways scrolling.
- On phones the data comes before the explanation.
- Per-league data pages build on `app/components/gp/LeaguePage.tsx`: title, facts, loading, error, refresh and
  Copy for Excel. Tools use the same parts and get `DarkLayout` from their `layout.tsx`. League rules are in
  `lib/kkl.ts`, `lib/kdl.ts`, `lib/mmh.ts` and `lib/bsb.ts`. `gp/TradeAnalyzer.tsx` serves every league; pass `caps` if it has a salary cap.
- Every restyled page ends with `SiteFooter`. League names, tools and MFL links come from `lib/leagues.ts`; add
  a new tool there and it shows on the homepage and the league's hub.

## Elevation & Depth

- Flat. Borders and rules do the separating: 2px `input` around tables and controls, 1px `border` between rows.
- `shadow-plate`, the solid vermilion offset, is only for the homepage hero plate.
- Halftone goes on the hero plate and empty states, never behind table text or fields.

## Shapes

- Square corners everywhere.
- The stitched wheat border (`StitchedPatch`) is only for league hub headers and homepage league cards.

## Components

- `app/components/ui/`: shadcn/ui parts restyled for this system. Add more with `npx shadcn add <name>`, then
  remove shadows and match the 2px borders and 44px height.
- `app/components/gp/`: `GameProgram`, `SiteHeader`, `SiteTabBar`, `LeagueTabs`.
- Table header is Newsprint with ink text. Rows are 44px with a `surface-raised` hover. Numbers align right.
- Every data page needs loading, empty, failed, and "refresh failed, showing older data" states.

## Do's and Don'ts

- Do use the logo files in `public/images/brand/` as they are. Never redraw them.
- Do use `kff-logo.svg` by default, `-detailed` only when large, `-one-dark` on dark and `-one-light` on light.
- Don't use pixel art, neon, glow, scanlines or per-league colors.
- Don't add other skulls, or crowns beyond the ones in the crests.
- Don't use NFL marks as decoration, or anything that suggests betting.
- Don't use emoji as icons. Icons come from lucide.
