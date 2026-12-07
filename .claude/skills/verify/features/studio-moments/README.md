# Studio: Moments rail and timeline

The left rail has a card per moment (thumbnail, number, title, part, length). Under the picture a timeline has a ruler and lanes: Words, Moments, Camera keys, Voice waveform, Sound chips. Transport buttons ⏮ ▶ ⏭ and a time readout sit beside it. You can switch Select and Camera mode, show Guides (thirds), and open Help. Quick frame is a stub.

## How to get to it

Open the studio on a COPY of the film (see "Manual walk" in the Studio section of `.claude/skills/verify/SKILL.md`); the rail and timeline are always on screen.

## Walk it like a user

1. Wait for the cards. Look: every card has a thumbnail. Bug if one stays blank.
2. Click moment 3. Look: the playhead jumps and the card is marked.
3. Click a word, a camera key and a sound chip. Look: the right pane follows each.
4. Drag the playhead fast and release. Look: the picture lands on the release frame.
5. Play the last 2 s. Look: the time readout stops at the film length.
6. Toggle Guides. Look: a thirds overlay.
7. Open Help. Look: Select, Save, Shortcuts.

## Try to break it

- Click a card while thumbnails load.
- Drag the playhead past both ends.
- Hold ← and →.
- Press Space with a button focused.
- Drag to turn and scroll to zoom in the frame: the Camera tab hint promises it.

## Source

- studio.html:318 (rail), :518 (click), :644 (thumbs at idle, 92x164)
- lanes :389-402; drag :556-563; shortcuts :565-571; Guides :56,:337,:545; Quick frame stub :325,:512

## Last walked

07/12/2026, on a copy of films/bulls-allout, headed Chrome 1440x900, by hand (no run.mjs, no budget).

- Thumbnails stayed blank on all 12 cards for 30+ minutes across reloads (bug).
- After playing to the end the readout said "2:14.0 / 1:07.3" (bug).
- Sound chips overlap ("whoosh"/"ting", "slide"/"sh").
- Drag-to-turn and scroll-to-zoom in the frame changed nothing (bug).
- Guides works.
