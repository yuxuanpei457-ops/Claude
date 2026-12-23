# Folds of the uniforms
How `assets/human/folds.jpg` and `folds.json` (read by `folds.js`) were made. Work folder: environment variable `FOLDS`; needs a full run of `../build.py` first (`/tmp/human_cache`).

1. `poses.js` collects postures from automatic games, `select_poses.py` keeps the 128 that lie near everything that happens in play.
2. `produce.py k n 128` lets the cloth settle around each of them (`sim.py`, `sim2.py`); run it n times side by side with k = 0..n-1.
3. `bakemap.py` lays the heights out like the uniform, `pack_folds.py` packs them into one picture; `evalk.py` measures how well mixtures fit postures that are not among them.
