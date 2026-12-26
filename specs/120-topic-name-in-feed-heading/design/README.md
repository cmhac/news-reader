# Mockups: feed heading shows the topic

Screenshots of the running app on `main` (commit 55f88775) with its sample data, Politics picked. `-today` is how the heading behaves now ("Feed"), `-proposed` is the change (the heading reads "Politics"). Only the heading text and the small line under it differ (the line drops the repeated topic name, as Chris approved on Dec 26); the Sources button, the cards and the topic bar are the app's own and unchanged.

Screens checked in the current code and running app: the feed page (`apps/client/src/pages/Feed.tsx`, heading `nr-feed__title`) on a phone (Pixel 7 size), on a computer (desktop width, with the side menu), each in light, dark and e-reader mode (`?ereader=1`, paged feed with Newer/Older). The single-outlet feed heading with its back arrow was checked in the same code and stays as it is.

| Screen | Light | Dark | E-reader |
| --- | --- | --- | --- |
| Phone, now | [png](phone-light-today.png) | [png](phone-dark-today.png) | [png](phone-eink-today.png) |
| Phone, proposed | [png](phone-light-proposed.png) | [png](phone-dark-proposed.png) | [png](phone-eink-proposed.png) |
| Computer, now | [png](desktop-light-today.png) | [png](desktop-dark-today.png) | [png](desktop-eink-today.png) |
| Computer, proposed | [png](desktop-light-proposed.png) | [png](desktop-dark-proposed.png) | [png](desktop-eink-proposed.png) |
