# Kaiships Studio

Kaiships Studio turns a topic into a finished, hand-drawn vertical reel (1080×1920 MP4 with a cover), directed,
drawn, scored and mixed by Claude Code writing code: no video generation, no stock footage. Its style is
`stick-man`.

## What you need

- [Claude Code](https://claude.com/claude-code).
- An internet connection for the first setup (it downloads Node, Python, ffmpeg and a headless browser into this
  folder; nothing is installed system-wide and no admin rights are needed).
- macOS, Windows or Linux.

## Quick start

1. Unzip Kaiships Studio somewhere with a short path (for example `~/kaiships-studio`).
2. Open that folder in a terminal.
3. Start Claude Code:

   ```sh
   claude
   ```

4. Set up the studio (first time only; later runs check the setup and tell you what to do next):

   ```text
   /studio
   ```

5. Make your first reel. `/studio` asks what it should be about (a rough idea is fine), suggests a content type and
   two or three styles with their showcase images, then lets you choose **cook** (Claude takes the idea and goes all
   out) or **direct** (your script, word for word). Later reels go straight to:

   ```text
   /make-reel <your topic> --style <style folder> --mode cook
   ```

`/studio` runs `pixi run studio install` for you. If something stops working later, `pixi run studio doctor`
checks the setup and names what is missing.

## Where your films go

Every film gets its own folder, `films/<name>/`, with the MP4, its cover, subtitles and the source that made it.
Nothing outside that folder is changed when you make a film, and the films are yours: no credit or watermark from us.

## The style

The studio's style is `stick-man` ([`styles/stick-man/`](styles/stick-man/)). The guides the agent follows are
[`AGENTS.md`](AGENTS.md), [`DIRECTOR.md`](DIRECTOR.md) and [`TECHNIQUE.md`](TECHNIQUE.md).

## Coming soon

- **Crowsnest**: a morning dashboard of the posts that beat their own channel's usual numbers overnight, among the
  accounts you watch, with why each one worked and a button that turns it into your next reel.

<!-- WAITLIST: link goes here when it opens -->

## Credits and licence

Kaiships Studio's own code is MIT ([`LICENSE`](LICENSE)). It builds on open-source work, credited with its licences in
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
