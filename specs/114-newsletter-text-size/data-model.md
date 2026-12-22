# Data model (device only)

`localStorage["nr.letterTextSizes"]`: JSON object `{ "<sender id or item id>": "small" | "large" | "xlarge" }`.

- A missing key means Default; choosing Default removes the key.
- Unknown values, malformed JSON and refused storage all read as Default.
- `nr.textSize` (spec 097) is unchanged and now sizes app text only.
