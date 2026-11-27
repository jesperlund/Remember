# Remember – shared grocery lists

A small web app (PWA) for two people to share grocery lists in real time, on iPhone and Android.

- **Shared household:** one person creates it, the other joins with a code or link. No passwords.
- **Multiple lists:** e.g. *Indkøb*, *Netto*, *Apotek*.
- **Grouped by aisle:** items are sorted automatically using Danish and English keywords. If you change an item's aisle, the household remembers it.
- **Autocomplete:** suggestions come from things you've bought before. With the field empty, the most frequent ones are shown.
- **Tap the circle** and the item disappears, with an **Undo** button for 5 seconds.
- **Works offline** and syncs when you're back online.
- **Danish or English:** follows the phone's language, with a manual switch in Settings.
- **Light and dark mode:** follows the phone's setting.

## One-time setup (≈10 minutes)

1. **Create a Firebase project** at <https://console.firebase.google.com> (the free Spark plan is enough).
2. **Turn on anonymous sign-in:** *Build → Authentication → Get started → Sign-in method → Anonymous → Enable*.
3. **Create a database:** *Build → Firestore Database → Create database*. Choose a location near you (e.g. `eur3`) and start in **production mode**. The rules in this repo are deployed below.
4. **Register a web app:** *Project settings (⚙) → Your apps → `</>` Web*. Copy the config values.
5. In this folder:
   ```bash
   cp .env.example .env.local     # paste apiKey, authDomain, projectId, appId
   npm install
   npx firebase login
   npx firebase use --add         # pick your project
   npm run deploy                 # builds, deploys the app + security rules
   ```
6. Open `https://<your-project>.web.app` on your phone.

## Installing on the phones

- **iPhone (Safari):** Share → *Add to Home Screen*.
- **Android (Chrome):** ⋮ → *Install app*.

Open the app, enter your name and tap *Start a new household*. Then go to **Settings → Share invite** and send the link to your partner. When they open it, they only need to type their name.

## Development

```bash
npm run emulators                                # local Firebase (needs Java)
VITE_USE_EMULATORS=true npm run dev              # app against emulators
npm test                                         # unit tests
EMULATOR=1 npx vitest run                        # + security-rule tests (emulators running)
```

## How it's built

- React + TypeScript + Vite. `vite-plugin-pwa` handles offline use and installing to the home screen.
- Firebase Anonymous Auth, Firestore with a persistent offline cache, and Firebase Hosting.
- Data model:

  ```
  households/{code}
    lists/{id}
      items/{id}
    history/{name}    ← autocomplete and remembered aisles
  ```

- **Security** (`firestore.rules`): the household code is about 50 bits of randomness and can't be listed or looked up. Only members can read or write. Someone who knows the code can add only themselves. Members can't remove each other.
- **Aisle guessing:** `src/categories.ts`. Add keywords there if something keeps landing in *Andet*/*Other*.
