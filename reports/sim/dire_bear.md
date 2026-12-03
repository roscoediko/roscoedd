# Dire Bear Form (levels 14-20)

Dire Bear Form gave the same benefits as Bear Form at 9th level (AC 20, +3 x level HP), so the 14th-level feature did nothing.
`tools/sim/dire_check.py` compares six-elite days (as in the Bestiary calibration) for parties of a tank, a healer and three
damage dealers, tanked by a warrior or by a druid with each version of the form. Day success rates:

| Level | Warrior tank | Druid: AC 20, 3 x level (old) | AC 21, 4 x level | AC 21, 3 x level | **AC 20, 4 x level (chosen)** |
|---|---|---|---|---|---|
| 14 | 68% | 68% | 78% | 75% | **72%** |
| 16 | 83% | 82% | 89% | 88% | **83%** |
| 18 | 73% | 76% | 84% | 83% | **80%** |
| 20 | 83% | 79% | 86% | 83% | **80%** |

+1 AC is worth 5-10 points of day success, which would make druids clearly better tanks than warriors. Raising only the hit
points (+1 x level) makes Dire Bear a real upgrade while keeping druid and warrior tanks within a few points of each other.
