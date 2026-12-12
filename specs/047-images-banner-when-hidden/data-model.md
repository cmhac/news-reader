# Data model: Images banner when a sender's images are hidden

No stored data changes. The feature reads the existing image state of an open newsletter.

## Image state of an open newsletter (UI, unchanged values)

| State (`ImagesState`) | Meaning | Shown in the frame (after this feature) |
| --------------------- | ------- | --------------------------------------- |
| `hidden` | The newsletter has no remote images | Nothing |
| `notice` | Images hidden, no choice offered | Banner with text only |
| `prompting` | Images hidden, choices offered | Banner: text, Load images, Always for this sender (when the sender is known) |
| `loaded` | Loaded for this newsletter | Images button (no dot), menu: Always for this sender |
| `always` | Sender set to always load | Images button, menu: Stop |

Transitions: `prompting` → Load images → `loaded`; `prompting`/`loaded` → Always → `always` (save fails → `loaded` + error); `always` → Stop → `prompting`.
