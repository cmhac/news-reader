# Data model: Cut CI minutes and CI flakes

No stored data. The one structure is the output of the new gate.

| Field | Values | Meaning |
| --- | --- | --- |
| `reuse` | `true`, `false` | `true` only for a pull request `ready_for_review` event whose head commit already has a successful "CI summary" check run; `false` in every other case, including any API error |

Check run fields read: `name`, `conclusion`.
