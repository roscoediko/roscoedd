# Balance simulator

Monte Carlo combat simulator for Heroes of Azeroth (see `docs/simulation-plan.md`).

| File | Purpose |
|---|---|
| `engine.py` | Dice, combatants, monsters (SRD CR medians and the Azeroth level table), battle loop |
| `pcs.py`, `azeroth.py` | Azeroth classes (Warrior, Rogue, Mage, Priest; levels 1-5) |
| `ref5e.py` | SRD 5.2 reference characters (Fighter, Rogue, Wizard, Cleric) |
| `scenarios.py` | Adventuring days (3 fights + boss), 1v1 to 5v5, every enemy-scaling option → `reports/sim/results.json` |
| `sweep.py`, `fit_levels.py`, `pulls.py` | Monster-strength sweeps, level-table fit, monsters-per-pull tests |
| `make_tables.py`, `export_csv.py` | Markdown tables and dashboard CSVs |
| `derive_benchmarks.py` | Builds `data/srd_cr_benchmarks.json` from SRD 5.2.1 monster data (CC BY 4.0) |
| `test_engine.py` | Sanity tests |

Run everything (about a minute):

```bash
cd tools/sim && python3 test_engine.py && python3 scenarios.py && python3 sweep.py && python3 fit_levels.py && python3 pulls.py && python3 make_tables.py && python3 export_csv.py
```
