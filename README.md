# Axe and Mutton

![Concept art: A stout bearded barbarian hops a spike pit toward heaps of treasure and a roast on a castle ledge.](docs/concept-art.svg)

Axe-swinging platformer: jump spikes, grab treasure and meat, and chop baddies for points.

> Inspired by an older game. It is not affiliated with or endorsed by that game's creators or rights holders.

**Play it:** https://axe-and-mutton.vercel.app

![axe-and-mutton Architecture](docs/architecture.svg)

<details>
<summary>Technical Architecture &amp; Audit Flowchart (Mermaid)</summary>

```mermaid
flowchart TB
    subgraph Entry["1. Entry & Interface (JavaScript/HTML)"]
        UI["render.js, fx.js"]
    end
    subgraph Core["2. Audited Code Modules"]
        Logic["pine, oak, hills, strip"]
    end
    subgraph Data["3. State, Assets & Integrations"]
        Store["Three.js"]
        Audit["[AUDIT] No CI/CD workflow (.github/workflows)"]
    end
    UI -->|"Invokes / Events"| Logic
    Logic -->|"Reads / Writes"| Store
    Logic -.->|"Audit Finding"| Audit
```

</details>

## Features

- **Two cycling levels** — hand-authored 160×11 tile maps with
  platforms, spike traps, pits, treasure clusters, a rare meat
  bonus, heart refills, patrolling baddies, and an EXIT gate;
  finishing level 2 loops back to level 1.
- **Platforming feel** — run acceleration/friction, variable
  jump height, coyote time, and jump buffering.
- **Baddies & hazards** — enemies patrol platforms and reverse
  at walls/ledges; spikes and pits damage or kill, matching the
  readme's "avoid hazards."
- **Parallax background** — two-layer scrolling backdrop (the
  readme's reduced-layer option).
- **Headless-testable sim** — `tests/smoke.js` runs 18 checks
  covering physics, pickups, hazards, enemies, level cycling,
  game over, and 20,000-tick stability under Node.
- **Zero dependencies** — plain HTML5 canvas and vanilla JS.

## How to play / controls

Open `game/index.html` directly in any modern browser — no
server required.

| Action | Keys |
|---|---|
| Move | Arrow Left/Right or A/D |
| Jump | Z, Space, K, or Arrow Up/W |
| Start / restart | Enter |

Reach the **EXIT** gate to clear a level. Grab treasure for
points, find the meat bonus for extra lives, keep hearts up to
maximize the end-of-level bonus, and don't touch spikes,
pits, or baddies.

## Getting started

1. Clone or download this repository.
2. Open `game/index.html` in a browser, or run
   `python3 -m http.server` inside `game/` and visit
   `http://localhost:8000`.
3. Press Enter and play.

To verify the simulation without a browser:

```
node game/tests/smoke.js
```

To lint all JavaScript:

```
for f in game/js/*.js game/tests/*.js; do node --check "$f"; done
```

## Game content

Level 1 is a forested run-and-jump course with stepped platforms, spike traps, and a treasure trail; level 2 is a more vertical cavern variant with more baddies and two meat bonus placements.

## Project structure

```
game/            Playable browser game (static site)
  index.html     Entry point
  css/style.css  Page styling
  js/data.js     28fps tick, physics, scoring rules
  js/level.js    Two tile levels + entity extraction
  js/sim.js      Physics, pickups, baddies, scoring, cycling
  js/render.js   Parallax, tiles, sprites, HUD, screens
  js/game.js     28fps accumulator input shell
  tests/smoke.js Headless Node smoke test (18 checks)
wiki/            Documentation wiki (open wiki/index.html)
  01-overview.md … 06-faq.md
docs/            Build plan, playtest notes, known issues
TITLE.txt        Canonical game title
DESCRIPTION.txt  One-line repo description
TOPICS.txt       GitHub topics
LICENSE          MIT license
TODO.md          Future work
BUILD_COMMANDS.txt  Lint/smoke commands used by the build gate
```

## Roadmap / known issues

See `docs/KNOWN_ISSUES.md` and `TODO.md`.

## Credits

- Code, art and text in this repository: the project author, with AI assistance.

## License

MIT, see [LICENSE](LICENSE). It covers this project's own code, art and text.
