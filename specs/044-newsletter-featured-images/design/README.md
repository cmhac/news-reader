# Design: newsletter featured images (spec 044)

Design canvas (Kinds tokens, spec 038 colours: coral newsletters, cobalt news): https://claude.ai/artifact/VFSzCFAEt4717hRM1mah7Z
Generator: `/mnt/project-files/design-044/gen044.py <root>` (project files; helpers in `base044.py`, copied from spec 038's generator), rendered with `render.js <root> <outdir> 2` into `png/`.

Pictures are flat sketches standing in for newsletter photos; senders and subjects are placeholders.

| Board | Image | What it shows | Open questions |
| --- | --- | --- | --- |
| Picking the featured picture | `png/Main.png` | One sample letter's pictures at real size with the verdict for each (banner, chosen, smaller, too small, icon, tracking pixel) and the proposed rule | Are 300 × 150 minimum and the 3:1 to 1:2 shape window right? |
| Feed (light, dark, e-ink) | `png/Feed-*.png` | Phone and desktop feed in two layouts. **A: thumbnail**: the picture takes the 76 px thumbnail spot news rows use; two pictures split it, three make one tall plus two small. **B: wide picture**: a 2.4:1 picture under the excerpt; two or three sit side by side. Both: read letters go gray, letters without a picture (or with images off for the sender) look as today, news rows unchanged, e-ink always gray | A or B? |
