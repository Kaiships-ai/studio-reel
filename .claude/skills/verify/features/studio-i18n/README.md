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

1. Make the two test locales (the studio ships only `en.json`; `run.mjs:52-56` makes them in a temp dir and serves them with a Playwright route, so by hand you must write them yourself). In a worktree, never Kai's checkout:
   `node -e "const f='styles/stick-man/locales/',e=require('./'+f+'en.json'),fs=require('fs');fs.writeFileSync(f+'zz.json',JSON.stringify(Object.fromEntries(Object.entries(e).map(([k,v])=>[k,k.startsWith('_')?v:String(v).replace(/(\{\w+\})|(<[^>]*>)|([^{<]+)/g,(m,a,b,x)=>x?x.toUpperCase():m)]))));fs.writeFileSync(f+'xx.json',JSON.stringify({_locale:'en-US','tl.words':'XX-WORDS'}))"`
   It upper-cases text only and keeps `{placeholders}` and `<tags>`, like `run.mjs:33`. The studio server serves the files like any file under the repo.
2. Open with `?lang=zz`. Look at every tab, the Make dialog and Help. Bug: any lower-case word (text the locale did not supply).
3. Open with `?lang=xx` (one key). Look: the Words lane label reads XX-WORDS, the rest stays English, the console warns once per missing key, no raw key shows.
4. Delete both files: `rm -f styles/stick-man/locales/zz.json styles/stick-man/locales/xx.json`. Never commit them. Or skip steps 1-4 and run `node .claude/skills/verify/features/studio-i18n/run.mjs`, which does all of it.

## Known drift (07/12/2026)

- `budget.json` has no `current` block.
- `run.mjs` reads `B.allowed_vietnamese`, which `budget.json` does not define, so the allowance is always empty.
- The static scan reads only `studio.html` (plus `engine/camedit.js` for Vietnamese letters). It does not read `studio/people.js`, `words.js`, `world.js` or `live.js`, where the edit tabs live.
- The run starts its own server on 5197-5199.

## Source

- `features/studio-i18n/run.mjs`, `scan.mjs` (tokenizer over the module script), `budget.json`
- `styles/stick-man/locales/en.json`
