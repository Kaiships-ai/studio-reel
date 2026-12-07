# Studio: Things (held props)

You open the Things tab. Each held prop of the moment is a row (for example cloth_you). Prop chips swap it (capote, muleta, tablecloth) and Hide removes it. "Moving a prop on stage" says coming soon. The picture rebuilds in place.

## How to get to it

Open the studio on a COPY of the film (see "Manual walk" in the Studio section of `.claude/skills/verify/SKILL.md`), go to moment 1, click the Things tab.

## Walk it like a user

1. Look at the held cloth in the hand. Click the capote chip. Look: the picture changes, the pose stays.
2. Click Hide. Look: the prop goes and its whole row leaves the pane: Hide deletes `acts[i].things.<id>` (people.js:68 sends null), and the pane lists only entries that still have a prop (people.js:36). There is no chip left to bring it back.
3. Bring it back through History: open History, click "Go back here" on the edit before the Hide. Look: the prop is back in the hand and its row is back in the pane.
4. Click another prop chip. Look: the swap works again.

## Try to break it

- Hide, then swap.
- Swap props rapidly.
- Check the same id in the next act: it is a separate entry, so it should not change.
- Not on Undo: Z does nothing.

## Source

- styles/stick-man/studio/people.js:34-38
- same commit path as People: POST /api/people, tools/run/studio.mjs:137

## Last walked

07/12/2026, on a copy of films/bulls-allout, headed Chrome 1440x900, by hand (no run.mjs, no budget).

- tablecloth to capote at moment 1: 698 ms, picture changed, pose kept, 0 page errors.
