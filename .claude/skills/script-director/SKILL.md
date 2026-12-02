---
name: script-director
description: Script director for short reels. Routes a topic to a reference style (today only Ricks Clips), fact-checks it with real web sources, drafts Macro → Meso → Micro, runs a 5-point review, writes the script and the one-line tool's contract JSON. One idea → one script and a stop for Kai's check (stage 1), or N topics with --auto (stage 2). Use for "script director", "viết kịch bản theo style", "đạo diễn kịch bản", "làm N reel style rick clip".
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

## STAGE 0: HOW MANY REELS

- **One idea** ("Why Bulls Don't Actually Hate Red"): one script, then STOP for Kai's quick check (mode 1, today).
- **N reels** ("làm cho anh 5 reel hôm nay style rick clip"): pick N different topics with the reference's
  **Macro level** (the Paradox Filter: everyday element × counter-intuitive result), across different topic pillars.
  None may repeat another or a film already made:
  `node styles/stick-man/tools/run/scriptdirector-check.mjs taken "<topic 1>" "<topic 2>" ...` (exit 1 names the repeat;
  it reads `films/`). Then run Stages 1-4 for each and hand them on with `--auto` (mode 2: no stop).

---

## STAGE 1: STYLE ROUTING

Route the request to a reference style in `references/`:

1. **Ricks Clips Style (`references/ricksclips.md`)**
   - *Use when:* The prompt involves paradoxes, engineering/physics secrets, legal loopholes, weird experiments, or dark/unsettling reveals (39-65s), or names "rick clip(s)".

That is the only style built. A request for another style: say it is not built yet and offer Ricks Clips.
**A new style is one new file, `references/<style>.md`, plus its format `styles/stick-man/formats/<style>.json`
(limits measured from the reference's own scripts); nothing else changes.**

---

## STAGE 2: FACT-CHECK & RESEARCH VERIFICATION

Before writing a single word of the script:
1. **Verify core scientific/historical facts** with real web sources (papers, encyclopedias, vet or university pages),
   never from memory. Keep each source URL; it goes into `facts[]` and the check fails a fact without one.
2. **Eliminate urban myths:** If the topic is a common misconception (e.g., bulls and red color), explicitly structure the script around debunking the myth.
3. **Formulate Fact-Check Notes:** at least 3 verified facts that ground the script, each `{ claim, url }`.
4. Never take facts from the reference channel's own video on the same topic.

---

## STAGE 3: DRAFT GENERATION

Load the style reference file and apply its **Macro → Meso → Micro** formula strictly. Ensure dual-column structure
(Visual/Animation Cues + Voiceover). Read 2-3 of its real top scripts first and match their length and rhythm:
the measured bar is in the style's format file (`styles/stick-man/formats/ricksclips.json`, written by `measure`), not
a checklist.

---

## STAGE 4: CRITIQUE & REVIEW PASS

Run every generated draft through this 5-point Quality Audit before releasing the final script:
1. **Hook Check (0-3s):** Does it shatter a mental model or establish high stakes immediately?
2. **Pacing Check:** Are sentences short? Is dead weight removed?
3. **Visual Alignment:** Does every voiceover line have a corresponding visual action?
4. **Tone Check:** Does it match the selected channel's specific persona?
5. **No Fluff Ending:** Does it cut immediately after the payoff/twist without weak CTAs or preambles?

Then the machine check (code, not judgment):

```
node styles/stick-man/tools/run/scriptdirector-check.mjs check films/<slug>/script.json
```

It fails on: a contract fault (oneline's own `validate`), total words outside the style's range, a sentence over the
style's word limit, a line with no visual cue, a missing or too long hook, no "You see" pivot, a fact with no source URL. Fix and rerun
until PASS.

---

## FINAL OUTPUT STRUCTURE

Write two files in `films/<slug>/`:

**`script.json`: the contract** oneline reads: a oneline plan (`styles/stick-man/tools/run/oneline-plan.mjs`, top
comment) plus `style`, `topic`, `facts`:

```json
{ "style": "ricksclips", "topic": "...", "title": "...", "mood": "eerie", "lead": "WARREN",
  "facts": [{ "claim": "...", "url": "https://..." }],
  "lines": [{ "id": "L01", "beat": "hook", "text": "VO line", "style": "calm, friendly storyteller", "time": "day",
    "action": "Idle_Stand_Loop", "expr": "shock", "size": "WS", "see": "the visual cue", "sfx": "...", "fact": 0,
    "must_show": [{ "kind": "figure" }] }] }
```

Beats are the format's ids in order (`hook`, `story`, `escalation`, `reveal`); actions, expressions, sizes, leads and
must_show come only from the kit catalog (`catalog()` in oneline-plan.mjs). `fact` points into `facts[]`.

**`script.md`: what Kai reads**:

```markdown
# 🎬 FINAL SCRIPT: [TITLE]
**Selected Style:** [Creator Style]
**Format/Target Length:** [e.g., 45-50s Short, N words]

### 🔍 FACT-CHECK & RESEARCH VERIFICATION
- **Verified Fact 1:** [Detail] [source](url)
- **Verified Fact 2:** [Detail] [source](url)
- **Key Myth Debunked / Core Principle:** [Detail] [source](url)

### 📝 PRODUCTION SCRIPT (SIDE-BY-SIDE)
| Time | Visual / Animation Cue | Voiceover | Audio / SFX Cue |
| :--- | :--- | :--- | :--- |
| **00:00 - 00:04** | [Visual details] | **[Voiceover Line]** | [SFX] |

### 🛡 QUALITY AUDIT SUMMARY
- ✅ Hook Retention Score: [Pass/Notes]
- ✅ Pacing & Word Count: [Pass/Notes]
- ✅ Payoff / Ending Impact: [Pass/Notes]
- ✅ Machine check: [the PASS line]
```

---

## HAND-OFF TO THE ONE-LINE TOOL

- **Mode 1 (today):** STOP after the two files. Kai reads `script.md`. On his OK:
  `node styles/stick-man/tools/run/scriptdirector-check.mjs approve films/<slug>/script.json` (writes
  `script-approved.json` with the script's hash; an edit after it needs a new approval), then
  `node styles/stick-man/tools/run/oneline.mjs "<topic>" --format <style> --script films/<slug>/script.json`.
- **Mode 2 (later):** the same command with `--auto`: no approval, no stop.
- oneline refuses a script that fails the check, or is unapproved without `--auto`. Without `--script` it runs as before.
- The kit today has a street set and one stick figure: write the full picture in `see`, keep the contract's actions
  and must_show to what the catalog can show, and say in `script.md` what the kit cannot show yet.
