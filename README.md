# Commanager

A phone app for Magic: The Gathering players who share cards between several Commander decks. It remembers which deck
each shared card is currently in, and when you want to play a deck, tells you which cards to pull from where.

- **Decks**: name, commander, color identity, and the shared cards the deck needs.
- **Shared cards**: every physical copy you own, and the deck it is currently in (or your collection).
- **Play**: choose where to take each missing card from, confirm, and the cards are recorded as moved.

Everything is stored in a SQLite database on the device. There is no account or server.

## Development

Built with NativeScript 6.1 and Angular 8, so building it takes tools from that era:

- Node 12 and npm 6
- NativeScript CLI 6. Its dependencies are not pinned and the latest ones need a newer Node, so install it as of a date
  (needs npm 7 or later, e.g. through `npx npm@8`):
  `npm install -g nativescript@6.8.1 --before=2023-02-15`
- Android: JDK 8, and the Android SDK with `platforms;android-28`, `build-tools;28.0.3`, `platform-tools`, `emulator` and
  `extras;android;m2repository`
- iOS: macOS with Xcode

```bash
npm ci
tns run android   # or: tns run ios
```

Release builds should compile templates ahead of time, which also type-checks them:

```bash
tns build android --env.aot --compileSdk 28
```

The tests and linter need neither a device nor the CLI. The tests run the app's services and components in Node against
an in-memory SQLite database.

```bash
npm test
npm run lint
```
