# Room Glow

A touch panel for one room in Home Assistant, with an Android app for an old tablet.

- `room-glow.js`: the panel and its settings page
- `room-glow.apk`: the tablet app (Android 5.1 or later)
- `version.json`: the current versions; the panel and the app read it to offer updates

The app opens a local Home Assistant address by default. Change it in the app with the back button.

The code is in `source/`. The signing key is never stored here.
