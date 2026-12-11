# Design: newsletter featured images (spec 044)

Design canvas (Kinds tokens, spec 038 colours: coral newsletters, cobalt news): https://claude.ai/artifact/VFSzCFAEt4717hRM1mah7Z
Generator: `/mnt/project-files/design-044/gen044.py <root>` (project files; helpers in `base044.py`, copied from spec 038's generator), rendered with `render.js <root> <outdir> 2` into `png/`.

Pictures are flat sketches standing in for newsletter photos; senders and subjects are placeholders.

| Board | Image | What it shows | Open questions |
| --- | --- | --- | --- |
| Picking the featured picture | `png/Main.png` | One sample letter's pictures at real size with the verdict for each (banner, chosen, smaller, too small, icon, tracking pixel) and the rule (clarified: 300 × 150 minimum, 3:1 to 1:2 shape) | |
| Feed (light, dark, e-ink) | `png/Feed-*.png` | Chris's pick (Dec 11): the same rule as news. The first item in the feed gets the large 2:1 lead picture above its text; every later item the 76 px thumbnail beside the headline. Collages adapt: two pictures split the space, three make one large plus two small. Frames show a lead letter with one picture and a lead letter with three tied, on phone and desktop. Read letters go gray, letters without a picture (or with images off) look as today, news rows unchanged, e-ink always gray | |
