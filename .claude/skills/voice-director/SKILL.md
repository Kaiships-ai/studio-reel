---
name: voice-director
description: Voice director for short reels. Runs right after script-director, never changes a word. Gives every script line a delivery tag (1-3 words), at most one emphasis word a sentence, pauses before the turn and the last line, and the narrator-voiced character parts; then the format's own voice reads it (Ricks Clips = Roger on ElevenLabs eleven_v4) and the take is measured. Use for "voice director", "chỉ đạo giọng", "đọc diễn như rick", "thẻ giọng", "tag the script for TTS".
triggers:
  - "voice director"
  - "chỉ đạo giọng"
  - "đọc diễn như rick"
---

# SKILL: VOICE-DIRECTOR

Script-director writes what is said. Voice-director decides how each line is said, in fields the code checks. The
tagged text for the TTS and the clean text for captions are both derived in code (`tools/run/voicedirect.mjs`); you never
write a tag or a `**` into `text`.

```
script-director script.json ──► voice-director: delivery · emphasis · pause_before · who/parts
        │                                   │
        │                   scriptdirector-check.mjs check   (contract: faults · Kai's lessons: WARN)
        ▼                                   ▼
   Kai approves (script-approved.json) ──► oneline.mjs --script s.json
                                              ├─ voicetake.mjs: the format voice reads the tagged text once
                                              └─ voiceqa.mjs: seconds · words heard · mood drops · warning pitch (WARN)
```

## 1. The contract (per line, beside the script-director fields)

| Field | Rule | Checked by |
|---|---|---|
| `text` | the clean spoken words only: no `[tag]`, no `**` | `directionFaults` (fault) |
| `delivery` | 1-3 words, each in the format's `voice.direction.words` (`"warm, amused"`, `"matter-of-fact"`) | `directionFaults` |
| `emphasis` | `["word"]`: words of the line said harder; at most 1 a sentence, 2 a line; first free match, case kept | `directionFaults` |
| `pause_before` | optional, 0-2 s: a beat before the turn ("You see") and before the last line | `directionFaults` |
| `parts` | optional, when the voice changes inside a line: `[{ text, delivery?, who? }]`; joined with spaces = `text` | `directionFaults` |
| `who` | optional: the character the narrator voices in this line; a `who` part reads `[as the <who>, <delivery>]` | `directionFaults` |
| `class` | `narrate`, `character`, `escalation`, `warning`, `you-see`: the measure labels | voiceqa, warnings |

Character lines: the format says how many (`voice.direction.character_lines`; Ricks Clips 1-2). A line counts when one of
its parts has a `who`.

Example (bulls-r2 L03, approved by Kai 02/12):

```json
{ "id": "L03", "class": "character", "who": "farmer", "delivery": "excited, grinning", "emphasis": ["red", "picnic"],
  "text": "Loudest of all, an old farmer on the fence holds out a red cape. \"Hey, picnic boy! Is the bull coming for lunch?\"",
  "parts": [ { "text": "Loudest of all, an old farmer on the fence holds out a red cape." },
             { "text": "\"Hey, picnic boy! Is the bull coming for lunch?\"", "who": "farmer", "delivery": "laughing" } ] }
```

derives `[excited, grinning] Loudest of all, ... a **red** cape. [as the farmer, laughing] "Hey, **picnic** boy! ..."`
and, for eleven_v4, `... a RED cape. ... "Hey, PICNIC boy! ..."` (`forModel`: `**w**` → capitals, `[PAUSE x s]` → `...`
after the line's tag; v4 takes no SSML break).

## 2. Kai's lessons (02/12): keep them in every script

1. **Keep the energy across beats.** Never tag a narration line `[plain]` (or flat, neutral) right after a laugh or a
   high-energy line. Bulls r2: L02 `[brisk, amused]` then L03 `[plain]` fell **12 semitones**; Kai heard "đang vui tự
   nhiên buồn". The fix kept the words, bridged the beat ("Loudest of all,") and tagged L03 `[excited, grinning]`:
   −1.95 semitones. Checked: `directionWarnings` (WARN), control `test/fixtures/voice-director/drop-L02-L03.json`.
2. **Rick never drops the warning line's pitch.** The warning ("So he drops the tablecloth and freezes.") is quieter and
   slower, never lower. Tag it with the warning recipe below; never `lower`, `deep`, `grave`. Roger read `[hushed, slow]`
   7.84 semitones under L06 and 7.04 under L08 (bulls-r2 approved take): voiceqa's `warning pitch` flags it.
3. **1-2 narrator-voiced character lines, normal "lầy".** The narrator does the character's voice for one short quoted
   line (`[as the farmer, laughing]`), playful, not a cartoon. Never 0, never 3.
4. **One emphasis a sentence.** Two capitals in one sentence and v4 shouts the whole sentence.
5. **Pause before the turn and the last line**: `pause_before` 0.5 s on "You see", 1 s on the last line. v4's `...` gives
   about 0.5 s; do not stack more dots.
6. **Never change words to act.** If the take is long, script-director cuts a story beat; never speed the voice up first.

## 3. Rick's delivery table (the target, measured on 10 real Ricks Clips reels)

Relative to the narration median of the same take (p1q/sd/voice-acting/RESULT.md):

| Line class | pitch | loudness | rate | Tags that got there on Roger v4 |
|---|---|---|---|---|
| narrate | 0 | 0 | 1.0× | `[warm, amused]`, `[brisk, amused]`, `[matter-of-fact]` |
| escalation | +6 st | +1 dB | 1.08× | `[faster, rising]` (Roger rises only +1 st: push it) |
| warning | **+5 st**, never under | −1 dB | 0.84× | none yet: `[hushed, slow]` fell 7.84 st; the recipe below is next |
| character | +12 st | ≈0 | 1.09× | `[as the farmer, laughing]` |
| you see | +2 st | 0 | 0.90× | `[slower, knowing]` |

### The warning recipe (Roger eleven_v4)

Rick's warning: **+5 st** over his narration, −1 dB, 0.84× the rate. The tag has to keep the pitch up and take only the
volume and the speed down:

| Do | Why |
|---|---|
| `delivery: "tense, quieter, slower"` | `tense` holds the pitch up; `quieter` takes the volume, `slower` the rate |
| keep one `emphasis` on the beat word (`freezes`) | the capitals lift that word; never two |
| never `hushed`, `whispering`, `softly` on a warning | on Roger they turn breathy and fall 6-8 st (bulls-r2 L07) |
| never `lower`, `deep`, `grave`, `dark` | `directionWarnings` warns before any audio |

After the take, voiceqa's `warning pitch` warns when a warning line sits more than `mood_drop.st` (2) semitones under the
line before **or** after it. The recipe is not yet measured on a Roger take: the first take with it confirms or changes
it (L07 proposal: `p1q/sd/exp/r2/L07-proposal.md`).

## 4. The voice per format

`styles/stick-man/formats/<name>.json` `voice` holds the provider, model, voice id, settings, the measured speaking rate
and the fallback. Ricks Clips: Roger `CwhRBWXzGAHq8TQ4Fs17` on `eleven_v4`, `{ stability: 0 }`, `mp3_44100_128`,
`/with-timestamps`, 2.88 words/s (the approved take: 192 words, 66.64 s); fallback Gemini Achird. A new format = a new
voice block, no code. The key is `ELEVENLABS_API_KEY` in the library root's `.env`; it is never printed or logged.

Length is measured in **seconds on the real take**: `target.seconds` 60-66. `target.words` is only the estimate at
`rate_wps` (scriptdirector-check warns on it before any audio).

## 5. Run

```bash
node styles/stick-man/tools/run/scriptdirector-check.mjs check films/<x>/script.json   # faults exit 1; WARN lines print
node styles/stick-man/tools/run/oneline.mjs "<topic>" --format ricksclips --script films/<x>/script.json
node styles/stick-man/tools/run/voiceqa.mjs films/<slug> --format ricksclips            # again, after a re-take
```

The format's voice is oneline's default whenever the format names a `voice.provider` (ricksclips: Roger on ElevenLabs),
then Gemini, then Kokoro, each step down logged with its reason (a real run against faked voices in
`test/unit/voicedirector.test.mjs`); `--voice kokoro` goes straight to Kokoro, `--take` reuses an approved take.
The format voice: `voicetake.mjs` sends the tagged text once (one call, whole script, no splicing, no speed-up), writes
`vo/take.mp3`, `vo/vo.wav`, `vo/words.json` (the rows align.py writes, from the provider's character times),
`vo/take.json` (settings and the bill, no key). Any failure (provider, key, the direction.json write) → oneline logs `voice_format_error` and falls back
to Gemini / Kokoro. Then `voiceqa.mjs` writes `vo/voice-qa.json` and a section of `vo/voice-qa.md`: the take's seconds
against `target.seconds`, words heard (faster-whisper, ≥ `asr_min_pct`), and each line's narration pitch and loudness
against the line before (`mood_drop`: 2 semitones, 2 dB), and each warning line's pitch against both neighbours
(`warning pitch`: at most 2 semitones under either; it may be quieter, never lower). Warnings only,
for now: Kai's ear is the judge; the numbers point at the line to re-tag.

## 6. Done means

- `scriptdirector-check.mjs check` PASS, no `mood drop` or `warning` WARN.
- The take: inside 60-66 s, words heard ≥ 95 %, the mood-drop and warning-pitch warnings read and either fixed by a tag
  or named to Kai.
- Kai listens on the table-read page and approves; `script-approved.json` holds the script's hash.
