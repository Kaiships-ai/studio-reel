# Studio: English only, every string from the locale

You open the studio and read English only. Every word on screen comes from `styles/stick-man/locales/<lang>.json`, so another language is one new file. The run scans the studio's own code for text that skips `t('key')` and for Vietnamese letters. Then it opens real Chrome, walks the 7 tabs, the Make dialog and the Help popup, and loads `?lang=zz` (every value upper-cased: any lower-case letter left is text the locale did not supply) and `?lang=xx` (a one-key file: the rest must fall back to English and log once, never show a raw key).

## Budget (budget.json)

- hardcoded_ui_strings <= 0 and vietnamese_chars <= 0 (static scan)
- live_vietnamese_chars <= 0, live_strings_not_from_locale <= 0, live_missing_key_fallback = 1 (live walk)

## Run it

```sh
node .claude/skills/verify/features/studio-i18n/run.mjs [--static-only] [--port N] [--out <dir>]
```

Without `--port` it starts its own studio on 5197-5199 (not 5194-5196 like the other studio folders; never 5180). `--static-only` skips Chrome and the three live rows. Exit 1 on a missed budget. Through the harness: `node .claude/skills/verify/journeys.mjs --only=studio-i18n`.

## Walk it like a user

1. The studio ships only `locales/en.json`: `zz` and `xx` exist only inside `run.mjs` (temp files served by a Playwright route, run.mjs:52-56). By hand: run `node .claude/skills/verify/features/studio-i18n/run.mjs`, or serve your own upper-cased copy at `/locales/zz.json` and open `?lang=zz`. Look at every tab, the Make dialog and Help. Bug: any lower-case word.
2. Open with `?lang=xx` (one key). Look: that label changes, the rest stay English, the console warns once per missing key.

## Known drift (07/12/2026)

- `budget.json` has no `current` block.
- `run.mjs` reads `B.allowed_vietnamese`, which `budget.json` does not define, so the allowance is always empty.
- The static scan reads only `studio.html` (plus `engine/camedit.js` for Vietnamese letters). It does not read `studio/people.js`, `words.js`, `world.js` or `live.js`, where the edit tabs live.
- The run starts its own server on 5197-5199.

## Source

- `features/studio-i18n/run.mjs`, `scan.mjs` (tokenizer over the module script), `budget.json`
- `styles/stick-man/locales/en.json`
