# Room Glow

A touch panel for one room in Home Assistant, with an Android app for an old tablet.

- `room-glow.js`: the panel and its settings page
- `room-glow.apk`: the tablet app (Android 5.1 or later)
- `custom_components/room_glow`: shows the air conditioner remote of a Tuya infrared hub in Home Assistant, using the Tuya integration you already have, and a Bluetooth light strip that the tablet app controls
- `version.json`: the current versions; the panel and the app read it to offer updates

The app opens a local Home Assistant address by default. Change it in the app with the back button.

The code is in `source/`. The signing key is never stored here.

The Bluetooth strip commands follow [elkbledom](https://github.com/dave-code-ruiz/elkbledom) (MIT).
Mode names of MELK strips follow [elk-lights](https://github.com/malpacos/elk-lights) (MIT).
