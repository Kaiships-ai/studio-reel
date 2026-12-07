# Studio: Feedback

You click Feedback. Nine stage chips run from ① Script to ⑨ Make the video. A line says "About: <time>". You type a note and press "Send to stage N". Recent notes show below with a status.

## How to get to it

Click Feedback in the top bar.

## Walk it like a user

1. Pick stage ⑦. Type a note. Click Send. Look: it shows in the recent list as open.
2. Read films/<copy>/lanes/7.jsonl. Look: one line with frame, selection and status.
3. Check "About" matches the playhead and the selection matches what you had selected. Bug if it is stale.

## Try to break it

- Send an empty or whitespace note (it is ignored).
- Switch stage with unsent text.
- Send twice fast.
- Paste a very long note.
- Send right after Check "Go there".

## Source

- styles/stick-man/studio/live.js:21,34
- POST /api/feedback (tools/run/studiolive.mjs:72) appends to films/<name>/lanes/<stage>.jsonl; GET /api/lanes

## Last walked

07/12/2026, on a copy of films/bulls-allout, headed Chrome 1440x900, by hand (no run.mjs, no budget).

- Note to ⑦ written to lanes/7.jsonl as {frame:0, selection:{k:'key',ki:34}, status:'open'}.
- The selection was stale: a camera key of moment 11 while the playhead sat at 0:00 (bug).
- Empty sends were ignored.
