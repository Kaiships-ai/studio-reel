# Stick-man one line -> draft reel

`node styles/stick-man/tools/run/oneline.mjs "<line>" --format <name> [--out films/<slug>] [--plan <plan.json>]` makes a
270x480 draft from one line. The AI writes only the script and the shot list (one `claude -p` Sonnet call, one repair at
most, with the format file and the compact catalog of `oneline-plan.mjs`); scripts do the set, casting, blocking, cameras,
timing, voice, music, mix and render. Per-stage seconds, tokens and $ land in `films/<slug>/oneline.json`.

## Sub-features

- Script-director scripts: `--script <script.json> [--auto]` takes a `.claude/skills/script-director` script instead of the
  model call; `tools/run/scriptdirector-check.mjs` checks it with the same `validate` plus the style's measured bar and
  source URLs, and refuses it unless `script-approved.json` holds its hash or `--auto` is passed.
- Voice-director: script lines carry `delivery`, `emphasis`, `pause_before`, `parts`/`who` (`tools/run/voicedirect.mjs`;
  `.claude/skills/voice-director`); a format with a `voice.provider` reads the tagged script with its own voice by default (`voicetake.mjs`,
  ElevenLabs; any failure, the direction.json write included, falls back to Gemini, then Kokoro; a missing key skips a
  provider; no Kokoro model stops the voice stage naming the missing file and `pixi run fetch voice`) and `voiceqa.mjs` measures
  the take (seconds, words heard, mood drops, a warning line's pitch against both neighbours).
- Reused take: `--take <take.mp3>` (its `<take>-timeline.json` beside it; `voicetake.mjs` `reuseTake`) is the film's voice
  with no provider call and no `.env`: the take's lines must be the script's word for word, and the take the script's approval
  names; `mix.py` clips each word span to the decoded wav (a provider's last word may end past it).
- The `acting` layer (`tools/run/oneline-acting.mjs`, `ACTING`): each line acts one feeling at its stressed word (the first `emphasis`
  word, else the middle one): the feeling comes from the line's `delivery`, else its `expr`; it gives a face, a face-on motion-lib clip
  and a head mark as beats (marks hold `MIN_HOLD` frames, `engine/expressions.js`), and sets `headMarks: 'bold'`. A line with no aligned
  word is skipped and logged in `acting` (`skipped`). Layer off, the build is main's byte for byte.
- Staging (the `stage` layer, `tools/run/oneline-staging.mjs`): each line's `stage` lists who does what to whom on which word
  (`{ who, verb, target, word }`: actors lead, other, crowd or an animal of `ANIMALS`; verbs `VERBS`). A plan without it gets one
  `claude -p` staging call before the build (a failed call leaves the film unstaged, logged as `staging_error`). The build keys
  each action on its word's frame: a person plays the verb's clip turned to the target, an animal (`kit/fx/creature.js`, a stand-in
  quadruped) walks, runs or charges a path that stays inside the act, head down on a charge. A line whose action reaches past the
  lead keeps its planned views while the action stays in them (`inShot`); only around an action that leaves its shot does a
  `stage` view frame the actors and targets together (`STAGE_LEAD_F` before its word to `STAGE_TAIL_F` after it), then the planned
  views come back. A stage view gets no foreground object at the lens, and the fill keeps out of its sight line (`SIGHT`). `stageGate` warns (never stops) when an action is out
  of the shot camera's view on its word or for most of its frames, or covers the frame; rows in `oneline.json` `staging`.
  Casting: the bull's body is the kit's toon bull (`kit/cast/animals.js` `toonBull`: hump, curved horns, nose ring, a walk and
  a gallop leg cycle, head down and a snort on a charge, stretch on the run); other animals stand in until they have a body. The
  staging call also names the other person's `wear` (`WEAR`: farmer, police, scientist, or none); the stage layer dresses `p1` in
  that role's spec (`kit/cast/rolewear.js` `FARMER`: straw hat, denim bib, red kerchief).
  Acting: a staged wave, point, throw, flinch or freeze by the lead or the other is keyed as a pose set (`oneline-poses.mjs`
  `POSE_SETS`): anticipation before the word against the move, an overshoot past the settle, follow-through after; a one-hand set
  lets the arms go `RELEASE_F` frames after. Hold: an action `with: "hero"` takes the line's hero off the floor into the hands
  (`hands: 2`: between both, else the right; `kit/cast/hold.js` makes any pantry prop a hand prop, a flat one gripped by its top
  edge); a prop over `HOLD_MAX` stays on the floor and the gate warns. A hero held in a place is held from the act's first key
  and off the floor for every line there; a charge at it goes through it (`HELD_AT`).
  Cloth: a hero whose catalog entry has `cloth` (the bulls tablecloth, capote, muleta) held in two hands hangs from both hands as
  a verlet cloth with folds (`kit/fx/heldcloth.js` `heldCloth`, `CLOTH`), and the line cuts to an insert on it around the word
  (`INSERT_F`, `INSERT_CAM`), unless an animal in that line comes at the holder.
  `with` may name another object of the line (the farmer's red cape: `capote`); a person keeps what they hold through every act
  they are in, from its first key. A staged crowd action the planned view misses gets a view that frames the crowd with the lead
  (`CROWD_HOLD_F`).
  A hold is decided only for a holder the place has, and starts in the act of its line; a `with` name matches a catalog
  slug or a whole word of one (`namedProp`); a held prop has no floor copy in the acts it is held (one object, one owner).
  A place where the script stages a crowd action gets watchers in its crew (`crewFaults`); the stage gate warns when under
  `IN.crowd` of the crowd is in frame on its word. Columns (`restSpot`, `clearX`, `LANE`): an animal that stops stands in its own
  column, its body `LANE.side` clear of every person on x (a charge at a person or the hero passes it; a walk with no target
  after the first goes off, `OFF`), a person who walks ends clear of the others (wider with a held cloth, `LANE.cloth`), so from
  the front nobody stands in front of or behind anyone; a move ends before the same mover's next action (up to run speed).
  Proof for a staging change: `node tools/run/slicegate.mjs regress --sha <head>` (the fixed bulls plan,
  `test/fixtures/regress/bulls/`, built and rendered on the Pro as a projob at that sha, frames 609-926; blind stills at every
  staged verb's word frame, at least `SLICE.min`, against both golden masters `b1/b.mp4` and `b1/c.mp4`), then a fresh
  visual-only reviewer per master and `slicegate.mjs verdict`: its line goes in the PR body, and `tools/run/slicecheck.mjs`
  (the checks job) fails a PR that changes the pipeline (`PIPELINE`) without it, or whose projob id names a commit not on the
  branch or one after which the pipeline changed.
  Layer off, the build is main's byte for byte.
- Lip sync (the `acting` layer, `talkBeats`): each voiced line gets a `talk` beat per speaker. The narrator's words are the lead's;
  a character's part (`parts[].who`) goes to the act's person of that name, else its first other person, else the lead (the
  beat's `words: [from, to]`, the word indices of the part). Acts set `talkMix: 'viseme'`: while a figure speaks, the face's own
  open mouth gives way to the visemes (`TALK_RELAX` in `engine/faces.js`, eased over `RELAX_RAMP` frames off a word), the
  corners stay the face's. `talkFaults` runs before the render and stops oneline (`stopped: 'lip sync'`): a voiced line with
  no talk beat, a word with no mouth or two, a narrator's word in another mouth, a mouth open more than `OPEN_MIN` over
  `SLACK` frames off its own words.
- Emanata (the `emanata` layer, with `stage` and `acting`; `tools/run/oneline-emanata.mjs`, `RULES`): marks, faces and small
  effects follow the staged verbs. A run or charge gets sand dust (`DUST`, the kit's `smoke`) where it starts, passes a person and
  stops (a charge also paws first), and speed lines over `SPEED_LINES.from` m/s (`kit/fx/speedlines.js`); a person near its path
  gets "!" and a gape as it starts, sweat (a scream when close) as it passes, the old face back once it stops; an animal walking
  past someone gives a "?" and a puzzled face; a flinch, climb or fall gives "!" and sweat; a crowd freeze gapes the crowd one face
  after the other and marks the other person; the lead who waves the hero an animal runs at grins (`e_proud`) on the swing, smirks
  after a pass and loses the act's fear marks and faces; the bull's pupils turn to its target (`gaze` on the creature,
  `kit/cast/animals.js` `look`). Only s2 faces (`e_shock`, `e_scream`, `e_proud`, `e_smug`, `e_confused`, and `happy` for the face back). A puff that would cover
  a face in the shot camera is left out (`coverFaults`). The "!" of a scare leads the run by `SCARE_LEAD_F` (with the paw), and a
  mark's own face never cuts it (`markFace`). After the camera, a head mark whose owner's head is out of frame or behind a body
  for all but `SIGHT.markSeen` of the frames play.js draws it (`markSpan`: its hold, cut `MARK_CLEAR` before the next face)
  moves up to `MARK_SHIFT_F` later, else is left out (`seenMarks`; the row says `moved_to` or `dropped`).
  `emanataFaults` stops oneline before the render (`stopped: 'emanata'`): a mark seen under `SIGHT.markSeen` frames,
  an effect whose line has no staged verb its rule names, a puff in front of a face, a fear mark or face on that lead; rows in
  `oneline.json` `emanata`. Layer off, the staged film is as before.
- The cat (`stage` layer; `oneline-staging.mjs` `ANIMALS.cat`, `PERCH`, `perchOf`; `kit/cast/animals.js` `toonCat`;
  `kit/fx/knock-path.js` `knockAt`): a script that names a cat gets `{ who: 'cat', verb: 'swipe', target: 'hero' }` from the
  staging call (each animal's `can` list is in the catalog; `sit` and `swipe` are for animals only, `stageFaults`). A small hero
  stands on the place's own furniture (`STANDS`, `standOf`: a kitchen's table, a study's desk, a living room's night stand; a crate
  only where the place names none, which the dressing gate refuses in a home), one per place, the same hero named again is the same
  one. A cat that swipes it perches on that stand: it walks in from the line start (`PERCH.enter` m along the top, jumping up
  when it was on the floor), sits, turns 3/4 to the lens, and its paw lands on the swipe word (`SWIPE_KEYS`); the hero slides off
  the edge toward the lens on the lead's side, falls with gravity, lands on its side (`KNOCK`). The pupils look the lead in the
  eye before, follow the falling object, then go back to him (`KNOCK_GAZE`); a puff lands with it (`crash`); a person's flinch,
  freeze or fall in that line waits for the crash (`KNOCK_REACT`). The camera pushes in on the cat and the hero
  (`COVER.knock`) and pulls back after the landing; `cameraFaults` fails a hold that cuts the lead at the frame edge (`cropped`),
  and the pictures gate checks the knocked hero, not the lead, in that one view (`skip` on the figure promise). A cat scares
  nobody (`scares` only on the big animals). Proof: `test/unit/oneline-cat.test.mjs`.
- The `crowd` and `dress` layers (`tools/run/oneline-crowd.mjs`): each script place gets a `crew` { jobs: role, watch|work, n; dress:
  identity-card ids of its era that stand on the floor } in the `crew` stage, kept from the script when `crewFaults` passes, else one
  Sonnet call (`pickCrew`, one repair), cached in `films/.crew/` by the sha256 of model and prompt so a re-run pays nothing. A failed
  call (offline, timeout, error, bad JSON twice) never stops the film: those places get no crowd and no dress (`LOG.crew.skipped`,
  `why`). An era `eraOf` cannot answer (Roman, Victorian, the 1990s, Y2K, cyberpunk, none) is held as station 4 holds it: no dress
  rows, the crew's `dress` is `[]`, the world class's own list stays. `oneline-crowd.mjs pick <script> --out <script>` picks it ahead for a machine with no model
  login. The crowd layer stands the jobs' people (`crowdSpots`: watchers in two rows behind the lead, never straight behind it, workers
  at the act's ends; Quầy looks through the fits table, `crowdCast`; calm faces); the dress layer hands the act's `dense` the crew's
  list (`dressList`, `worlds.js` `list`, `xs`, `backY`) instead of the world class's. The `crowd` stage (`crowdReport`) warns, never
  stops the render, when a line of a place with jobs shows no extra for `SEEN_F` frames or a place is not dressed from its own list.
- Sound and small effects (the `acting` layer, `tools/run/oneline-sfx.mjs`): an action word of the line (`VERB_CUES`: bangs,
  charges, swings ...) and the stressed word's feeling (`FEEL_CUES`) each give a library sound, a few also an effect (`FX`:
  dust on an impact, a sparkle on a smug or proud punchline), as beats on the word in the act's `beats` (`do: 'sound'`, or
  `do: 'fire'` with `sound` on a `make` effect); at most `PER_LINE` a line, `CUE_GAP_S` apart, verbs first; a whoosh on each
  whip between acts (`WHIP_SOUNDS`). Each row lists its sounds best first: a sound already played within `SAME_SOUND_GAP_S`
  gives way to the next, and a cue with none left is dropped. The `cues` stage writes `audio/cues.json` with `shot.mjs --cues`
  before the mix; `sfxFaults` stops oneline (`stopped: 'sound cues'`) when a cue is more than `CUE_SLACK_F` frames off its
  word, a cue is missing, a sound is not in the library or the film has no frames, and only warns (`sfx.warnings`, the render
  goes on) when the film has fewer cues a minute than `FLOOR_PER_MIN` (rick's quietest clip, `sound/RESEARCH.md`).
  `oneline.json` `sfx` has each cue's line, word, sound, effect and frame offset. Proof: `audio/cues.json` and
  `audio/levels.txt`, the film with sound.
- Formats are data: `styles/stick-man/formats/<name>.json` (README there); a new format is one file.
- Set: `styles/stick-man/kit/sets/street.js` (day / night; `blackoutF`, `lightF` + `win`, `chair` + `prop` in setOpts).
- Cameras: `FRAMING`, `camera` in `oneline-plan.mjs` (STANDARD.md §6, Camera angle).
- Recipes (`styles/stick-man/recipes/<format>.json`, `tools/run/recipe.mjs`): a format's golden path, format + look + layers +
  world + status. `--format ricksclips` with no look flag runs `recipes/ricksclips.json`: the Ricks Clips look v1
  (`looks/ricksclips.js`: light, grade, framing, one-camera-an-act glide from Hot Money Ep1, tokens only) and the layers
  light, frame, camera, set, world, hero, beat, surface, mood, fill, acting, crowd, dress; status candidate. `oneline.json` `recipe` logs
  `{ id, look, version, status, overridden }`; `--template`, `--layers`, `--world`, `--link`, `--join`, `--dof`, `--pantry`
  override it and land in `overridden`; `--recipe none` is the plain street, byte for byte. The other five formats have no
  recipe and build bare. A `--script` under the recipe must name each line's world and hero, else the run stops at the
  script stage with the list. The format -> recipe table in `formats/README.md` is generated (`recipe.mjs readme`).
- The bar (`tools/run/recipebar.mjs`): `render <format> v1|bare <out>` builds the fixed bar script
  `recipes/bar/<format>.script.json` at 720x1280 with the recipe or `--recipe none` (a Mac Pro job) and writes
  `<kind>.pipeline.json` (the git sha and the pipeline hash); `judge` builds the halves and degraded halves of each rick clip,
  shows reference sheets (abtest.mjs rows: R on top, A and B below, both orders, several frame offsets; the question in
  `recipebar.question.txt`) to fresh blind reads, and writes `recipes/bar/<format>.json` (every read, the numbers, the mp4
  sha256s and where they are kept, the pipeline and gate hashes), advice only: it never sets the status. `pairs <format> --kept
  <dir> --out <dir>` checks the kept mp4s against the AI row's sha256s and cuts `KAI.pairs` silent pairs of v1 against bare,
  each at the same script line (`oneline.json` `sheet_frames`), sides and order random, plus a reference cut of a rick clip
  (no pair against rick: v1 is still far from it): `pairs.json` (who is where, kept local) and `page.json` (files and sha256 only,
  for the blind page). The page stores one `picks/<pair>` document per pair in its artifact db (`side`, both sides' sha256,
  `at`, `by`, `owner`); `ArtifactData list` of `picks` with `out_dir <d>` saves one `<pair>.json` each, then `kai <format>
  --pairs <out>/pairs.json --picks <d>/picks --artifact <url>` writes `recipes/bar/<format>.kai.json` and the status (UNMEASURED, exit 2, while a pair is
  unpicked). The rule is generated into `formats/README.md` (`recipebar.mjs readme`). `recipebar.mjs check [--kept <dir>]`
  fails a `default` recipe with no Kai row, a stale pipeline or recipe, numbers or a verdict its picks do not give, or a kept
  mp4 whose sha256 changed; an mp4 not in `--kept` prints UNMEASURED, and exits 2 for a `default` recipe.
- Look layers (`--template h2` = light, frame, camera, set, world; `--layers light,frame,camera,set` for an A|B, `--size 360x640`):
  the look from `looks/ricksclips.js`, the street dressing from `kit/templates/h2.js`. Its sun travels down (`light.sunDir`);
  the street's own `SUN_DIR` points up (no sunlight).
- World layer (`--template h2` includes `world`): one place per story beat from `kit/templates/worlds.js` (home, city,
  office, nature, hall, ruins, rooftop: own palette, practical lights, props), built by `kit/sets/worlds.js`; the model picks
  `world` and `people` per line; the lead restarts at x 0 in each world, worlds change by a 10-frame dissolve, a dark or light
  promise carries `src` (the world's lamps) and `pictures.mjs` reads those pixels, not the frame's warm share.
- Beside the rick clips: `tools/gates/rickbar.py <mp4...> --bar <rows of the refs>` measures luma, colour, detail, cuts and
  colour script and says in / low / high against the rick clips' band (a measure, not a stagegate gate).
- Hero layer (opt-in, `--layers light,frame,camera,set,world,hero`; `--template h2` alone stays the world draft): the one
  model call (low effort) also returns per line `hero` (a catalog prop name; an unknown noun falls back to a slug match, else
  a text-free sign), `insert`, `expr` (faces the kit face sheet approved only) and `others` (0-2). The hero stands at real size
  0.9 m left of the lead (a prop under 0.45 m on a crate); a still line glides establish (a world's first line) -> the lead's
  MCU (lens 35 at 2.4 m) -> an insert on the hero with the lead in frame (`insertCam`: the lead fills `INSERT.leadShare` of
  the frame height, neither hides the other, and the camera turns from the lead's front only as far as the hero needs to reach
  `INSERT.heroShare`, up to `INSERT.faceDeg`), and
  promises the hero's size on screen in that insert; the people stand behind the lead's right shoulder and react to each line's face.
- Beat layer (opt-in, with hero: `--layers light,frame,camera,set,world,hero,beat`): every world gets a seeded scatter of its own
  dressing in three bands (fore: low things on the camera side, mid: behind the lead's line, back: to the back wall), kept clear
  of the lead's spots, the people, the heroes, every camera and the practicals; each still line's views take turns (a wide from
  above on a world's first line, then cu / high / low / mcu for the lead), never one type twice in a
  row; a lead the plan leaves standing acts instead (points at the hero, reacts, claps, shakes no); the hero drops into its
  insert (hidden before, falls in 7 frames, squashes); worlds change on an 8-frame whip that switches at its peak (`snap`, no
  frame holds two places). A walk or run is tracked from 2.6 m up.
- Surface layer (opt-in, with world: `...,beat,surface`): `kit/sets/surfaces.js` draws every world surface with its own toon
  pattern (boards, damask wallpaper with a wainscot, carpet tiles and panels, marble and stone courses, asphalt with cracks and
  crossings, grass with blades and flowers, brick shells, quarry tiles), lays a rug or runner where the lead stands, and swaps
  the sky for a cartoon dome with shaded clouds (stars by night). Without it the worlds are round 4's.
- Mood layer (opt-in, with world: `...,surface,mood`): the reel imports `LOOKS_MOOD` (kit/templates/worlds.js): a weaker fill
  and sky against the key, a low side sun in the day worlds (golden in the meadow), a little more bloom, lens blur when the
  camera is under 5.5 m (`dofAuto`), sun shafts in the meadow, ruins, office and hall; the set adds a directional rim from behind the lead's line (`RIM`).
- Music: `tools/run/bed.py` (eerie / sad / upbeat at -26 LUFS); `mix.py --music-stem` brings a stem off -26 +-2 LUFS to -26.
- Story reel (station 3, `tools/run/oneline-storyreel.mjs`): after the voice, the shot list goes into `storyboard.json`
  (`scenes`, `shots`, one engine still per shot in `review/panels/`), `animatic.mjs` cuts `review/animatic_v001.mp4` to the
  real voice, and the check (S1 voice length, S2 hook, S3 shot length, S4 promise room, S5 twist hold, S6 the reel itself)
  stops the run before build (`review/storyreel.md`; `--storyreel warn` builds anyway, `--stop storyreel` ends there). A
  Gemini take that runs long gets one more take. `prepro.mjs` runs beside it, advisory.
- `--size 720x1280` renders at review size; `oneline.json` `generated` holds each generated file's hash.
- Scoreboard: `tools/review/scoreboard.mjs --rick <mp4> --before <mp4> --after <mp4> --out <dir>` (6 blind judges vs rick,
  machine minutes, $, manual fixes, first-pass gates, voidgate when on the branch).
- Words have pictures: `tools/gates/pictures.mjs` measures each line's `must_show` on the mp4 and the dbg rows (figure size in
  every camera view of `VIEW_F` frames or more, so a view with no one in it fails; bright share after a blackout, the rise when a window lights, a prop's size on screen); fails the draft when one is missing.

## Verify

- `node --test test/unit/oneline-storyreel.test.mjs test/unit/scoreboard.test.mjs` (each story reel check has a control that fails).
- `node --test test/unit/scriptdirector.test.mjs` (10 reference scripts pass, one control per check fails, flag-off hash).
- `node --test test/unit/voicedirector.test.mjs` (bulls-r2 derives Kai's approved tagged text, a control per rule, mocked ElevenLabs;
  each limit at and one step past it; a real oneline run up to the voice stage against faked Gemini / Kokoro, flag off
  equal to main before #255, flag on falling back on every failure).
- `node --test test/unit/oneline.test.mjs` (the P0 draft's measured rows FAIL on the blackout, the window and the chair).
- `node --test test/unit/recipebar.test.mjs` (Kai's threshold and its controls, v1-vs-bare pairs cut at the same line, picks bound to the mp4s and the owner, the AI ladder and null as advice, the check's controls).
- `node --test test/unit/recipe.test.mjs` (no flag = the recipe's layers and build, overrides logged, `--recipe none` bare,
  a script without worlds stops, the generated table matches).
- The recipe: `oneline.mjs "Why Bulls Don't Actually Hate Red" --format ricksclips --size 720x1280`; `oneline.json` `recipe`
  names Ricks Clips v1 with nothing overridden.
- A real run: `oneline.mjs "What if you were the last human on Earth ?" --format what-if`; look at `renders/contact.jpg`.
- The template: the same with `--template h2 --size 360x640`, then `rickbar.py` on its mp4 with `--bar`.
- The hero layer: the same with `--layers light,frame,camera,set,world,hero`; look at an insert frame per line (the named thing big).
- The beat layer: the same with `--layers light,frame,camera,set,world,hero,beat`; step through a world change (one frame
  smeared out of the old place, the next smeared into the new one) and an insert (the hero falls in).
- Fill layer (opt-in, with beat: `...,fill`): the beat layer's dressing bands 0.6 as far apart (more things on the floor).
- Surface and mood: `--layers light,frame,camera,set,world,hero,beat,surface,mood`; beside the same plan without them
  (`--plan`), every floor and wall carries a pattern and the close shots soften the room behind the lead.
- Cast and pantry (P1q, opt-in: `...,cast` and `...,cast,pantry`, `kit/templates/pantry.js`): with `cast` the lead and the
  people beside it are `person()`s of the Quầy's parts (an outfit per role, a toon hair style, the s2 face); `castOf` in
  `oneline-plan.mjs` takes a role's first look whose face, garments, clips and hair through each clip the fits table holds
  usable, and the page's `person()` checks them again (a refused pair throws before the render). With `pantry` and `--pantry
  <a film's asset folder>` (H2.1's `r5/world/assets` in its git-ignored copy) the outdoor worlds get that film's night
  skyline rows and the hall its bank counter (a missing file leaves its row out; the kit names no film). Proof: the same `--plan` with and without them, side by side; the reel files start with
  one `person(` line per person and the lead wears the role's outfit.
- One world (P1q A1, opt-in: `--world one` with the camera and world or hero layers, `kit/templates/oneworld.js`,
  `kit/sets/oneworld.js`): the plan names one `world` (the reel's light and sky) and a `spot` per line; every spot is built
  once side by side along x (no two overlap), the camera flies spot to spot (a `flyCam` hop out of the spot's open front, over
  the city, into the next), at most two acts (one hard cut). Proof: step through a spot change (no frame jumps more than a few
  metres), the act change is the only cut, and the draft's map (spots, lead marks, camera path) shows one city.
- One world links (P1q world r1, opt-in: `--link portal|city|mixed` with `--world one`): `portal` leaves a spot through a dark
  doorway on its far side and arrives through one on the next spot's camera side, the one frame that jumps is inside the dark
  on both sides; `city` stands the spots on one avenue in a city of blocks (interiors in a building with a shop front) and flies
  along it (a hop over 2 m a frame falls back to a doorway); `mixed` takes doorways round an interior, the avenue between two
  outdoor spots. All three push the world's haze out (near x2, far x2.5). Proof: `node styles/stick-man/tools/gates/voidgate.mjs
  films/<slug>` (no 3 frames in a row over 10 % void or 0.5 % set backs) and a strip at each spot change (the doorway goes black,
  no window or wall shows inside it).
- Roles and crowd (P1 A1, opt-in: `...,hero,...,cast,roles`): the one model call also writes `cast: { lead, roles (2-4),
  crowd }` and each line's `with` (0-2 of the roles beside the lead) and `crowd`; each role is the first look of its list in
  `kit/templates/pantry.js` (`ROLES`, the Quầy's job look first) that the fits table holds for its clips, and an act whose
  lines ask for a crowd gets `CROWD_N` people at the back dressed from `CROWDS[crowd]` in turn. Proof: the reel files hold a
  `person(` per role and crowd member, the roles' ids in the acts' casts, and the frames show the job outfits.
  Round 1 (same layers): a look whose clip the fits table blocks plays the first passing stand-in of the same beat
  (`STAND_INS` in `oneline-plan.mjs`: a clap becomes a wave, a run a walk, a jump a surprise), so the job looks reach the
  screen; a named role walks in from the side 3 s before the line that names it and out on the first line that does not;
  the crowd is 4 standers in a back row plus 4 walkers crossing behind the lead (lanes y 1.35 and 2.0); the rows and the
  render run side by side. Proof: `reel.js` / `reel2.js` play no clip the person's `person(` list leaves out, a role's keys
  read stand off, walk in, its line, walk out; `oneline.json` stages show `rows+render`.
- The dbg rows' `cross` ray (`engine/play.js`) is cast with `castSet` (`engine/visible.js`): hidden subtrees, shown figures
  and held props are never cast, so the rows stage no longer grows with people x people (150 frames with 9 people: 37.8 s ->
  13.9 s, the rows equal but for the random light ids). Proof: `test/unit/stick-cast-set.test.mjs`.
- `reel.html?…&sil=1` (`shot.mjs --query sil=1`): every figure flat black on white, nothing else drawn, no captions: the
  silhouette test of who is who.
- Place layer, `--join`, `--dof` (P1q world r2, opt-in: `...,place` with the world or hero and camera layers;
  `--join cut|d6|d12`, `--dof off|light|rick`): every shot gets an object at the lens (`FG_PROPS`, a tall one at 0.6 of the
  frame's half width, else a low one across the bottom, `SILL_FG`), shown only through its own shot (`during` in
  `kit/sets/worlds.js`), clear of every face and hero at the shot's start, middle and end; shots meet on cuts and each pushes
  in 30 % and orbits 12 deg (`PLACE_MOVE`, `LOOK.flight` of `looks/ricksclips.js`, glide 0 and arc); interior wides stay under the walls' top. Places
  meet on a plain cut or a 6 / 12 frame dissolve instead of the whip; `--dof` sets the lens blur of every shot. Proof:
  `layergate.mjs` and `voidgate.mjs` on the draft, a strip at a place change, and the shots' frames: no object on a face.
- Round 3 layers (P1q r3, all opt-in with the world or hero layers): `clutter` fills each world with many small things of its
  own (`kit/sets/clutter.js`: wall frames, shelves, desk tops, grass, rubble, stalls; a ring of low things round each hero;
  far ridges and skylines outdoors), never over 0.35 m between the camera and the lead; `palette` puts the mood worlds on one
  film palette (`LOOKS_FILM`: shade, haze and grade shadow moved toward `FILM`) and lights each place brighter or darker by its
  key (`KEY`: sun, sky and fill; never a grade on the picture), saturation down to rick's, and writes `bible.json`;
  `establish` opens each place on a high wide (1.8 s) unless its first view is already wide; `hero1` builds the reel's one
  hero finer (a clock: turned brass, a painted dial, a ticking second hand, ~27k triangles) with its own key and rim light on
  only through its insert; `jobs` dresses the crowd in uniforms (`CROWDS.uniforms`, every look still from the fits table);
  `hook` gives the first line the reel's hero and opens on a close of it. The void pass now also counts the objects and
  meshes in view per frame (`objs` in `review/void.json`). Proof: `voidgate.mjs` (0 runs) and the objects per frame against
  the draft without the layers, a strip of each place, the hero insert frames.
- A/B layers (P1q A/B, opt-in with the world or hero layers): `tex` puts a textured CC0 model (Poly Haven, its own base-colour
  photo kept; `assets/props-tex/`, imported by `tools/run/import_props_tex.py` from the tracked `list.json`, CC0 only, each file
  <= 400 KB) in place of each flat catalog prop, dress.js piece or clutter.js small thing its row names (`kit/props/textured.js`:
  scaled to the height of what it replaces, the flat one kept when that needs over 2x or under 0.4x; the random draws stay the
  same, so the layout does not move). `unify` makes the reel one world: every outdoor place is part of one city at one hour (the
  same brick-and-stone towers `ARCH` behind the park, round the street and as the wrecked shells; one golden-hour sky `ONE_SKY`; a
  park of broadleaf trees instead of a forest and green ridges) and every place takes one palette (`LOOKS_ONE`: 0.9 of the film's
  shade, lit, sky, ground, haze, fill and shadow, one saturation), keeping its own key. Proof: `voidgate.mjs` on the draft, a strip
  of each place beside the draft without the layer, `test/unit/oneline.test.mjs` (no layer = byte for byte the same files).
- Asset stations (`--stations on|dry`, off by default; `tools/run/oneline-stations.mjs`): after the story reel, breakdown
  (lookup inside) -> shotcheck per candidate -> order -> spec -> per missing prop make-prop (code path, `--prop-cap` minutes,
  default 45; the limit ledger must still pass after it) -> assetdoctor -> dailies -> accept `--built --judge 3` -> pantry. Each
  station writes one row in oneline.json `stations` (start, end, s, machine, usd, tokens from the judge reads or the maker,
  state, manual_fixes); any non-PASS or a maker past its cap stops the run (exit 2, `failed.stage: stations`). `dry` runs the
  free stations and lists the rest as `DRY` rows with their command. `--refs <dir>` gives a reference picture per need,
  `--bible`/`--era` the world. Flag off: nothing loads and oneline.json gains no key. Proof: a `--stations dry` run's rows,
  `test/unit/oneline-stations.test.mjs` (the cap stop and its control, the $ and tokens a row counts).
- Places (`tools/run/oneline-places.mjs`, every recipe film with the world or hero layer, after the script): the script's
  `places` -> `bible/WORLD.md` (its era, places, palette) -> `order.json` (one set line per place) -> each place's set from the
  pantry when the place names it at the set's hour and the place's era (`stations/places.mjs` `placeFits`: the head noun
  and qualifiers of a kit world's `words` or an accepted set's phrase, no qualifying noun the set lacks), else a reference photo (`--refs <dir>/<id>.jpg`, or Wikimedia Commons), a set made in code by make-prop
  (`kit/sets/places/<slug>.js`, `places.mjs check`), its dailies (`setdailies.mjs`, three 720p stills) and station 5
  (`accept.mjs --set --judge 3`); the film is then built in it (`kit/sets/worlds.js` loads the module). A set that cannot be
  made or accepted stops the run (`failed.stage: places`). `--stop places` ends after it. oneline.json `places` rows: how,
  set, why, usd, tokens, s, machine, ref, verdict, kept. Proof: `test/unit/stick-stations-places.test.mjs` (bulls bible says bullring, the
  gold set with its near places and true matches, the set contract and its outside loads, the place step with a fake maker), the made set's still and its verdict.
- Dressing (`kit/templates/dressing.js`, `tools/run/oneline-dress.mjs`): a place is dressed only by what belongs to it, its
  kit world's `DENSE` scatter or its kind of place's `PLACE_DRESS` pieces (a bullring: straw bales, a water bucket, a flag),
  never a free pick from the era's cards; the crew's dress list is filtered to them (`placeRows`). A `PLACE_DRESS` piece stands
  against the built set's own boundary, found at render time by a level ray from the lead's line (`kit/sets/worlds.js`
  `firstSolidBehindLead`), clear of the act's keep-outs, and is tracked as `dress:<piece>#<i>` in the dbg rows. `dressFaults`
  stops the run before render on a piece that does not belong; `coverFaults` fails the run when a piece hides over
  `COVER.share` of a face in front of it. A place naming one part of a place (`the fence of a bullring`) stands in a set that
  shows that part (`stations/places.mjs` `showsPart`, `PART_WORDS`): the gate facade keeps the bull gate, the arena takes the sand
  and the fence. Re-run the slice: `node tools/run/slicegate.mjs regress --sha <sha>`.
- Cover layer (ricksclips recipe, `tools/run/oneline-camera.mjs`): one Catmull-Rom flight per act whose keys follow the staged
  action (`COVER` by verb: a low lens on a charge, a track on a walk, close on a held-prop swing then back 1.2 m and up 0.5 m, a
  dolly on a run, a crane over the hats and a pan across the crowd on its reaction), the base flight between actions, places
  meeting on a plain cut (no whip); the film opens on line 1's strongest action, refit on the act's first frame. Each key is
  trucked sideways (`CLEAR.dx`, `clearFit`, `clearKey`) until its action's people and any marked head are in frame, off the
  sides (`CLEAR.edge`), and no lead, other or animal is hidden behind another body (`tools/run/oneline-sight.mjs`: people,
  animals and held cloths as boxes; a person read from `BODY.read` up); keys are filled every `FLY.step` so the curve does not
  swing round a held pose, then `CLEAR.rounds` repairs add a cleared key where `sightFaults` still finds someone hidden.
  `cameraFaults` stops the run before render on a jump inside an act, an actor or target out of frame on its word, the camera
  in a figure or at a head, screen left/right flipped, a lead, other or animal over `SIGHT.max` covered by a body that is not
  running past (`SIGHT.pass`) for `SIGHT.hold` frames (`covered`), or a first frame without the whole lead (`hook`); after render `cutRate` measures hard cuts a minute against `RICK_CUTS_PER_MIN`, and `hookEnd` line 1's first sentence
  against the format's `hook_seconds_max`. The format's `caption_mode: word` shows one word at a time. Proof:
  `test/unit/oneline-camera.test.mjs`, `test/unit/oneline-sight.test.mjs`, `tools/run/slicegate.mjs regress` (the bulls slice
  against `b1/b.mp4` and `b1/c.mp4`).
