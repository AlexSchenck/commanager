# Commanager

A phone app for Magic: The Gathering players who share cards between several Commander decks. It remembers which deck
each shared card is currently in, and when you want to play a deck, tells you which cards to pull from where.

- **Decks**: name, commander, color identity, and the shared cards the deck needs.
- **Shared cards**: every physical copy you own, and the deck it is currently in (or your collection).
- **Play**: choose where to take each missing card from, confirm, and the cards are recorded as moved.

Everything is stored in a SQLite database on the device. There is no account or server.

## Development

Built with NativeScript 6.1 and Angular 8. Running the app needs the NativeScript 6 CLI
(`npm install -g nativescript@6`), a Node version from that era (10 or 12), and the Android SDK or Xcode.

```bash
npm ci
tns run android   # or: tns run ios
```

Add `--env.aot` to compile templates ahead of time, as release builds should. This also type-checks them.

```bash
tns build android --env.aot
```

The tests and linter need neither a device nor the CLI. The tests run the app's services and components in Node against
an in-memory SQLite database.

```bash
npm test
npm run lint
```
