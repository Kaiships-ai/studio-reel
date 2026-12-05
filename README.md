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

4. Follow [`START-stick-man.md`](START-stick-man.md): it sets up the studio (`pixi run studio install`) and makes a
   sample film. Later reels go straight to:

   ```text
   /make-reel-stick-man <your topic>
   ```

If something stops working later, `pixi run studio doctor` checks the setup and names what is missing.

## Where your films go

Every film gets its own folder, `films/<name>/`, with the MP4, its cover, subtitles and the source that made it.
Nothing outside that folder is changed when you make a film, and the films are yours: no credit or watermark from us.

## The style

The studio's style is `stick-man` ([`styles/stick-man/`](styles/stick-man/)). The guides the agent follows are
[`DIRECTOR.md`](DIRECTOR.md) and [`TECHNIQUE.md`](TECHNIQUE.md).

## Credits and licence

Kaiships Studio's own code is MIT ([`LICENSE`](LICENSE)). It builds on open-source work, credited with its licences in
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
