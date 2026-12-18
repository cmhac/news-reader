# Data model: Font size setting

No database change. One device-side value.

## Text size step (device)

| Field | Values | Notes |
|-------|--------|-------|
| `nr.textSize` (localStorage) | `small`, `default`, `large`, `xlarge` | Missing, empty or any other value means `default`. One value per device and browser profile. |

Derived scale (not stored): `small` 0.9, `default` 1, `large` 1.2, `xlarge` 1.45, written to `--nr-text-scale` on the page root and passed to the newsletter frame builder.

## State transitions

Any step can go to any other step at any time (the slider's four stops). A change writes the value, updates the page root property and the newsletter frame, and notifies other open tabs of the same browser through the `storage` event. A storage failure (private browsing) still applies the step for the visit.
