# Data model: Keep Android article links in the browser sheet

No stored data, tables or contract shapes change.

## Runtime state (plugin `Browser` object, Android)

| State | Meaning | Changes |
| --- | --- | --- |
| `bound` | The app holds a binding to the Custom Tabs service | set by `bindService()` (once), cleared by `unbindService()` on activity destroy |
| `customTabsClient` | The connected service client | set on connect; cleared on disconnect or binding death |
| `browserSession` | The session passed to each Custom Tab | cleared on every connect/disconnect; made lazily from the current client at launch |
| `pendingLaunch` | A launch waiting for the connection | set when `open` runs while bound but not connected; run on connect or after 1.5 s without a session |
