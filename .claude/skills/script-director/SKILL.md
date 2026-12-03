---
name: script-director
description: Script director for short reels. Routes a topic to a reference style (today only Ricks Clips), fact-checks it with real web sources, drafts Macro → Meso → Micro, runs a 5-point review, writes the script and the one-line tool's contract JSON. One idea → 3 takes and a stop for Kai to pick (stage 1), or N topics with --auto (stage 2). Use for "script director", "viết kịch bản theo style", "đạo diễn kịch bản", "làm N reel style rick clip".
triggers:
  - "script director"
  - "viết kịch bản theo style"
  - "đạo diễn kịch bản"
---

# SKILL: SCRIPT-DIRECTOR

## OVERVIEW & PIPELINE
You are an elite **Script Director & Content Architect**. Your job is to take an initial topic/idea from the user and guide it through a strict 4-stage pipeline to deliver a **100% verified, production-ready final script**.

```
[Input Idea]
   ↓
STAGE 1: STYLE ROUTING (Select/Detect Reference Style)
   ↓
STAGE 2: FACT-CHECK & RESEARCH VERIFICATION
   ↓
STAGE 3: DRAFT GENERATION (Applying Reference Blueprint)
   ↓
STAGE 4: CRITIQUE & REVIEW PASS
   ↓
[FINAL VERIFIED SCRIPT OUTPUT] → machine check → Kai's check (stage 1) → oneline --script
```

---

## STAGE 0: HOW MANY REELS, HOW MANY TAKES

- **One idea** ("Why Bulls Don't Actually Hate Red"): Kai named it, so do not run `taken`. Write **3 takes** (below),
  then STOP for Kai to pick one (mode 1, today).
- **N reels** ("làm cho anh 5 reel hôm nay style rick clip"): pick N different topics with the reference's
  **Macro level** (the Paradox Filter), across different topic pillars, and check them:
  `node styles/stick-man/tools/run/scriptdirector-check.mjs taken "<topic 1>" "<topic 2>" ...` (exit 1 names a topic
  that repeats another or a film in `films/`). Then one take each, `--auto` (mode 2: no stop).

**3 takes per idea.** Each take has its own `angle`: a different lead and a different odd action (for bulls: the
rancher who wears red on purpose, the scientist with the flags, the matador's assistant). Same facts may be reused;
hooks must differ. Files: `films/<slug>/take-1/`, `take-2/`, `take-3/`, each with `script.json` + `script.md`, plus
`films/<slug>/takes.md` (the three hooks and angles side by side). Check them together:
`node styles/stick-man/tools/run/scriptdirector-check.mjs takes films/<slug>`.

**Where files go.** Normal run: `films/<slug>/take-N/`. An experiment run (the caller names an output dir, e.g.
`.../exp/a/<topic>/`): write the same `take-N/` layout and `takes.md` there instead, and nothing under `films/`.
**Top take.** In `takes.md`, put first the take that best keeps the Stage 3 rules, with one line why; Kai still picks.

---

## STAGE 1: STYLE ROUTING

Route the request to a reference style in `references/`:

1. **Ricks Clips Style (`references/ricksclips.md`)**
   - *Use when:* The prompt involves paradoxes, engineering/physics secrets, legal loopholes, weird experiments, or dark/unsettling reveals (39-65s), or names "rick clip(s)".

That is the only style built. A request for another style: say it is not built yet and offer Ricks Clips.
**A new style is one new file, `references/<style>.md`, plus its format `styles/stick-man/formats/<style>.json`
(limits measured from the reference's own scripts with `measure <style>`); nothing else changes.**

---

## STAGE 2: FACT-CHECK & RESEARCH VERIFICATION

Before writing a single word of the script:
1. **Verify core scientific/historical facts** with real web sources (papers, encyclopedias, vet or university pages),
   never from memory. Each fact is `{ claim, quote, url }`: `quote` is the source's own words, copied.
2. **Every claim stays within its quote.** A VO line may say less than its source, never more: no "the one colour",
   "from the crowd", "always", "every" the quote does not say. A soft source gets a hedge ("was rumored to").
3. **Eliminate urban myths:** If the topic is a common misconception (e.g., bulls and red color), structure the script around debunking the myth.
4. At least 3 verified facts. Never take facts from the reference channel's own video on the same topic.
5. **No number in any source:** use a count the story itself makes (three flags, two cowboys, one night), never a
   statistic the sources do not give.
6. **Invented people beside a real event:** the story may stage people and small actions (a rancher, a joke, who stands
   where) to act out a sourced fact; it never invents a named real person, a date, a place, a result or a number, and
   never changes what the source says happened. Mark a staged scene in `script.md` ("staged: …").

---

## STAGE 3: DRAFT GENERATION: THE STORY GRAMMAR

Read 3 of the real scripts in `references/ricksclips.md` first, then write a **story**, not a lecture. **The grammar is a
floor, not a template**: start from the strangest true story inside the topic (a real person, a real test, an everyday
detail from the source), never by refilling a real script's beats. Rules (held by 8-10 of the 10 real scripts):

1. **Hook** = the first sentence: a concrete absurd action or claim by the lead, no intro.
2. **One lead** (he, she or "you") does the odd thing **for a reason or a rule he keeps to himself** ("If this ever
   falls out, run."). The lead is in the story to the end; the ending happens to him or to his doubters.
3. **Doubters with a specific, funny line** that names the odd thing ("Barbie's going to love it in here.", "you're
   making soup", "Hey, it's the toy guy."), never a generic "are you crazy?".
4. **3+ escalating story events**, things people do in one place (a ring, a ship, a jail), never a lab demo or a list
   of tests. The doubters seem right first.
5. **A late reversal** just before the explanation: the thing the doubters laughed at wins, or bites back.
6. **"You see"** opens the explanation; the explanation is **1-3 sentences** with one everyday comparison, in the
   last third. Then cut.
7. **One funny concrete detail** at least (300 lb of tattoos, a bottle of shampoo, a lawn chair), and one real number.
8. **Length:** about one minute is the default (the format's `target`, ~205-225 words). Grow by story beats (another
   doubter line, one more escalation, a late turn, a throwaway joke), never by a longer "You see" explanation; the
   check warns outside the target.
9. **The last line** is short (≤ the format's `last_words_max`): a payoff image, a dark twist or a callback to an earlier
   word. Never a new claim the facts do not hold.

Options (5-7 of 10): a quoted mocking line from a boss or crowd; "you"/"Imagine" as the lead; "You see" early as
setup plus a late explanation; a dark twist ending.

**Columns:** `see` = what the camera shows for this line (one sentence). `sfx` = one short concrete sound, every line.
`style` = the voice tone for the line, starting from the format's `voice.style_prefix`. `time` = day unless the story
is at night (the kit's day/night). Beats go in the format's order (`hook`, `story`, `escalation`, `reveal`), each at
least once; the format's per-beat line counts are a guide, not binding. `fact` is one index or a list (`[0, 3]`) when a
line rests on two facts.

---

## STAGE 4: CRITIQUE & REVIEW PASS

Run every take through this audit before releasing it:
1. **Hook Check:** concrete absurd action in the first sentence?
2. **Story Check:** a lead with a reason, a specific funny doubter line, 3+ events, a late reversal, the lead there at the end?
3. **Source Check:** every line within its fact's `quote`?
4. **Tone Check:** one calm storyteller; funny before it is dark?
5. **No Fluff Ending:** a short last line, cut on the payoff or twist, no call to action?

Then two measures that are not the writer's own judgment:
- **Copy meter**: `node styles/stick-man/tools/run/scriptcopy.mjs films/<slug>/take-N/script.json` fails when the take's
  4-grams or beat sequence overlap a real script more than any two real scripts overlap each other.
- **Blind judge** (optional, costs a model call a side): `node styles/stick-man/tools/run/scriptjudge.mjs pair a.txt b.txt`
  picks the stronger of two voice-overs in both orders (calibrated: `scriptjudge.mjs calibrate`).

Then the machine check (code, not judgment), on each take and on the three together:

```
node styles/stick-man/tools/run/scriptdirector-check.mjs check films/<slug>/take-1/script.json
node styles/stick-man/tools/run/scriptdirector-check.mjs takes films/<slug>
```

It fails on: a contract fault (oneline's own `validate`), total words outside the style's range, a sentence over the
style's limit, a too long hook or last sentence, no "You see", a line with no `see` or no `sfx`, beats out of order or
missing, a fact with no quote or URL, a `fact` index that is not there; `takes` also on a failing take, a repeated
angle or hook. Limits come from the 10 real scripts (`measure`), never by hand.

---

## FINAL OUTPUT STRUCTURE

Each take writes two files in `films/<slug>/take-N/`:

**`script.json`: the contract** oneline reads: a oneline plan (`styles/stick-man/tools/run/oneline-plan.mjs`, top
comment) plus `style`, `topic`, `angle`, `facts`:

```json
{ "style": "ricksclips", "topic": "...", "angle": "the rancher who wears red on purpose", "title": "...", "mood": "eerie", "lead": "WARREN",
  "facts": [{ "claim": "...", "quote": "the source's own words", "url": "https://..." }],
  "lines": [{ "id": "L01", "beat": "hook", "text": "VO line", "style": "calm, friendly storyteller", "time": "day",
    "action": "Idle_Stand_Loop", "expr": "shock", "size": "WS", "see": "the visual cue", "sfx": "...", "fact": [0, 2],
    "must_show": [{ "kind": "figure" }] }] }
```

Actions, expressions, sizes, leads and must_show come only from the kit catalog (`catalog()` in oneline-plan.mjs).

**The picture half** (a style whose recipe has the world or hero layer, today `ricksclips`): the script also names its
places and puts each line in one, so oneline builds it with no hand edit:

```json
{ "places": [{ "id": "ring-gate", "what": "the gate of a village bullring, whitewashed walls, red wooden barriers",
    "era": "today, a village in Spain", "palette": ["#e9dcc0", "#b23a2a", "#6d8fb3"] }],
  "lines": [{ "id": "L01", "world": "ring-gate", "hero": "outdoor/fence", "insert": true, "others": 0,
    "action": "Gest_Wave_Loop", "expr": "happy" }] }
```

- `places`: the real places the facts and the story put the lines in, never a near stand-in (a bullring is not a palace
  hall). `what` names the real place first, then what it is made of; a spot of a bigger place names that place too ("the
  stands of a village bullring"), so one set stands in for every spot of it. `era` in words, `palette` 3-5 colours of the
  real place. At least 3 places, at most 3 lines in one, the lines of a place together (oneline's `validate`).
- per line: `world` (a place id), `hero` (the one catalog object the line names or implies), `insert` (true when the
  picture cuts close on it), `others` (0-2 people beside the lead), `action` and `expr` from the hero catalog:
  `node styles/stick-man/tools/run/scriptdirector-check.mjs catalog <style>` prints the names to pick from.
- A place no set in the pantry names is made in code and accepted before the film is built (oneline's place step); the
  script never bends a place toward what the kit has.

**Picture pass** (a script Kai approved, before oneline): add the picture half only. `text`, `delivery`, `emphasis`,
`parts`, `who`, `pause_before`, `beat`, `fact`, `see` and `sfx` stay byte for byte, so the approved take still fits; then
`check` and `approve` again (the approval names the file's hash).

**`script.md`: what Kai reads**:

```markdown
# 🎬 TAKE N: [TITLE] · angle: [angle]
**Selected Style:** [Creator Style] · **Length:** [N words, ~s]

### 📝 PRODUCTION SCRIPT (SIDE-BY-SIDE)
| Time | Visual / Animation Cue | Voiceover | Audio / SFX Cue |
| :--- | :--- | :--- | :--- |
| **00:00 - 00:04** | [Visual details] | **[Voiceover Line]** | [SFX] |

### 🔍 FACTS (each line within its quote)
- [claim] — "[quote]" [source](url)

### 🛡 QUALITY AUDIT SUMMARY
- ✅ Story grammar: [the 8 rules, pass/notes]
- ✅ Machine check: [the PASS line]
```

---

## HAND-OFF TO THE ONE-LINE TOOL

- **Mode 1 (today):** STOP after the three takes and `takes.md`. Kai picks one. On his pick:
  `node styles/stick-man/tools/run/scriptdirector-check.mjs approve films/<slug>/take-N/script.json` (writes
  `script-approved.json` with the script's hash; an edit after it needs a new approval), then
  `node styles/stick-man/tools/run/oneline.mjs "<topic>" --format <style> --script films/<slug>/take-N/script.json`.
- **Mode 2 (later):** one take per topic, the same command with `--auto`: no approval, no stop.
- oneline refuses a script that fails the check, or is unapproved without `--auto`. Without `--script` it runs as before.
- A style with a recipe (`styles/stick-man/recipes/<style>.json`; today `recipes/ricksclips.json`, the Ricks Clips look and
  its 10 layers) builds with it, no flag needed, from the script's picture half (above); `check` refuses a script
  without it. `--recipe none` builds the bare street instead.
- Write the full picture in `see`; keep actions and must_show to what the catalog can show, and say in `script.md` what
  the kit cannot show yet.
