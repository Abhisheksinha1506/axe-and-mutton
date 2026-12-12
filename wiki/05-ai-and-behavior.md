# AI & Behavior

## What survives

The readme mentions hazards but no enemy AI.

## baddie AI (invented)

- Constant-speed patrol along platforms (`speed 1.1 px/tick`).
- Reverse direction on wall contact or ledge ahead (edge
  detection one tile below the probe point).
- Contact with player deals one heart of damage with brief
  invulnerability — consistent with "damage/death."
- Baddies settle onto ground at level build (dropped to first
  solid tile below spawn).

No pathfinding, no states — appropriate for a demoscene
platformer of this scope.
