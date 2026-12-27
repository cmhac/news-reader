# Research

## R1. Why the keyboard covers the sheet
Since Chrome 108, Chrome on Android resizes only the visual viewport when the keyboard opens, so a panel at the bottom of the page stays behind it. `interactive-widget=resizes-content` restores resizing the page. https://developer.chrome.com/blog/viewport-resize-behavior and https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/viewport

## R2. iPhone
Safari supports the same key from 27.3 (https://webkit.org/blog/18661/webkit-features-for-safari-27-3/). Older versions, and possibly the iPhone app's web view, need the `visualViewport` measurement. Pinch zoom is excluded by multiplying by `visualViewport.scale`.

## R3. The Android app
Capacitor's SystemBars plugin already pads the web view by the keyboard height (`SystemBars.java`, `@capacitor/android` 9.1.1), so the watcher measures nothing extra there.

## R4. Sheet height
Sheets are capped at 70% of the screen (85% for the collection picker). With a keyboard open that leaves little room, so the cap becomes "at least 30rem or the whole space, whichever is less". Tall screens are unchanged.

## Rejected
- `scrollIntoView` in each sheet: misses new sheets.
- `overlays-content` with the VirtualKeyboard API: Chromium only.
