# How the 360 degree pictures are made

1. `dl.py`, `slim.py`, `texprep.py`: download and prepare free Poly Haven (CC0) assets.
2. `exp.mjs`: exports the exact layout from the 3D model in `src/`, using the three files in `changed/`.
3. `scene.py`: builds the full scene in Blender 4.5.
4. `pano.py`: renders the viewpoints listed in `spots.json` (made by `spots.mjs`).
5. `tone.py`: exposure and film look. Then `../pack.py` and `../build.mjs` make the web page.
