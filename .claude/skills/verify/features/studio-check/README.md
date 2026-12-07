# Studio: Check

You click the Check button (a red badge shows the count). A popup "Check the film" says never run, stale, N red or green. FAIL rows have "Go there →" and seek the playhead. WARN rows are not clickable. Run Check starts the gates. Make the video stays disabled until Check is green.

## How to get to it

Click Check in the top bar.

## Walk it like a user

1. Click Run Check. Look: it finishes in about 3 s with a count.
2. Click a red row's "Go there →". Look: the playhead moves to that place and the frame gets a red border with the row's text; it goes away on the next click, seek or play.
3. Make any edit, reopen Check. Look: it says stale.
4. Look at Make the video: disabled while any row is red.

## Try to break it

- Stop the server mid-run: the client gives up after 100 s and shows "Check did not finish" with Run Check enabled again.
- Click Run Check twice.
- Close the popup mid-run.
- Click a WARN row: nothing should happen.

## Source

- styles/stick-man/studio/live.js:17,31
- POST /api/check (tools/run/studiolive.mjs:38-52): 4 gates (scriptlint, timing, textgate, voidgate), each killed after 20 s; GET /api/check is cached

## Last walked

07/12/2026, on a copy of films/bulls-allout, headed Chrome 1440x900, by hand (no run.mjs, no budget).

- Run Check took 3 s. 4 red rows, all script-stage: 12 lines with no action by "you"; a vague pronoun in the hook; no vo/beats.json; no vo/facts.json.
- textgate and voidgate said "not measured here".
- "Go there" moved the playhead to 0:00.
