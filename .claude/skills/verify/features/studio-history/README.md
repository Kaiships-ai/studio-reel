# Studio: Undo, Redo and History

You click the Undo and Redo icons, or press Z, Shift+Z or Cmd+Z. They are disabled when empty. The History popup lists the last 8 writes with "now" on top and "Go back here" on the rest. Going back restores the film file and reloads the page.

## How to get to it

Undo and Redo icons and History in the top bar.

## Walk it like a user

1. Make three camera edits A, B, C. Press Z twice. Look: the picture and film.json go back to A.
2. Press Shift+Z and Cmd+Z too.
3. Open History, click "Go back here" on B. Look: A and B applied, C gone. The picture updates in place (no reload: the restore only changes camera edits, and `external()` swaps those in place, studio.html:578-585). Undo and Redo are disabled (studio.html:583).
4. Separate reload check: make a Light edit, then "Go back here" on the row before it. Look: the page reloads (a non-camera change, studio.html:581) and the light is the old one.
5. Edit People, Things, Words, Light, Place or Effects. Look: Undo stays disabled (only camera edits are on the stack).

## Try to break it

- Click "Go back here" on the "now" row.
- Restore twice.
- Make a multi-shot edit, then restore its first row.
- Press Z after a non-camera edit.
- Each row reads "<Tab> · what changed · when" (for example "Camera · shot 34 (act 3) · size close · 1:12"): ask whether that tells you which edit it was.

## Source

- studio.html:277-282, 477-482 (the stack holds camera edits only; each step re-POSTs /api/edit)
- GET /api/history, POST /api/restore (tools/run/studiolive.mjs:23-29); ids are Date.now()

## Last walked

07/12/2026, on a copy of films/bulls-allout, headed Chrome 1440x900, by hand (no run.mjs, no budget).

- Camera Medium + Orbit, Z twice: film.json byte-equal. Cmd+Z works.
- History "Go back here" on a Wide edit restored size wide.
- Rows all read "camera edit: act 3 'shot 34'".
- Undo stayed disabled after People, Things, Words, Light, Place and Effects edits.
