# Game Design

## design (readme-derived)

Run, jump, collect treasure, avoid hazards across two cycling
levels. Damage and death exist; hearts are a per-life resource
whose remainder converts to score. Time pressure is scored.
A meat pickup is a rare bonus granting extra lives.

## systems

- **Physics**: run acceleration/friction, variable-height jump
  (release cuts velocity), coyote time + jump buffer for
  forgiving platforming at 28fps.
- **Levels**: two hand-authored tile maps (160×11 cells of
  24px) with platforms, spike traps, pits, treasure clusters,
  one meat bonus, heart refills, patrolling baddies, and an
  EXIT gate. Completing level 2 cycles back to level 1.
- **Baddies**: patrol platforms, reverse at walls/ledges,
  contact damage — matching the "avoid hazards" description.
- **Scoring**: treasure +100, meat +250 & +3 lives, heart
  +150; on exit: `hearts*1000 + max(0, 90s - time)*20` bonus
  and +1 life — the readme formula verbatim.
- **Flow**: title → play → level clear → next/cycle → game
  over on lives exhausted.

## Invented (undocumented) choices

Controls (arrows + Z/Space jump), exact tile layouts, baddie
count/behavior, spike/pit hazards, and all art/audio.
