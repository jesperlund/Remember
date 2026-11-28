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

## One-time setup (≈20 minutes)

You do this once, on a **computer** (Mac, Windows or Linux), not on a phone. Afterwards the phones just open a web address.

### Part A: Get the code onto your computer

1. **Install Node.js** (the "LTS" version) from <https://nodejs.org> if you don't have it. To check, open a terminal and run `node -v`. It should print a number like `v22.x`.
   - *Terminal* means Terminal on Mac, or PowerShell on Windows.
2. **Download this project.** Pick one:
   - **With git:** in the terminal run
     ```bash
     git clone -b claude/collaborative-groceries-app-5dcakf https://github.com/jesperlund/Remember.git
     ```
     This creates a folder called **`Remember`** inside whatever folder your terminal was in (for example your home folder).
   - **Without git:** open <https://github.com/jesperlund/Remember>, switch the branch dropdown to `claude/collaborative-groceries-app-5dcakf`, click **Code → Download ZIP**, and unzip it. The unzipped folder is the project folder.
3. **Open a terminal inside that folder.** This is "the folder" every command below refers to. It's the one that contains `package.json` and `README.md`.
   ```bash
   cd Remember
   ls          # Mac/Linux. On Windows use: dir
   ```
   You should see `package.json`, `src`, `firestore.rules` and so on. If you don't, you're in the wrong folder.
4. Install the project's dependencies (run this in the project folder):
   ```bash
   npm install
   ```

### Part B: Create your Firebase project (in the browser)

Firebase is Google's free service that stores your lists and syncs them between phones.

1. Go to <https://console.firebase.google.com> and sign in with a Google account.
2. Click **Create a project**. Name it, for example, `remember-home`. You can switch Google Analytics **off**. Click **Create project**.
3. **Turn on sign-in.** In the left menu choose **Build → Authentication**, click **Get started**, open the **Sign-in method** tab, click **Anonymous**, switch **Enable** on, and click **Save**.
   (The app signs each phone in invisibly, so there are no accounts or passwords.)
4. **Create the database.** In the left menu choose **Build → Firestore Database** and click **Create database**.
   - Database ID: leave it as `(default)`.
   - Location: pick one near you, for example `eur3 (europe-west)`. You can't change it later.
   - Security rules: choose **Start in production mode**. The real rules are deployed in Part D.
   - Click **Create**.
5. **Register the web app.** Click the gear icon (⚙) next to *Project Overview* → **Project settings**. On the **General** tab scroll down to **Your apps** and click the **`</>`** (Web) icon.
   - App nickname: `Remember`.
   - Leave *Firebase Hosting* unticked. Click **Register app**.
   - You'll see a code block like this. Keep the page open, or copy it:
     ```js
     const firebaseConfig = {
       apiKey: "AIza...",
       authDomain: "remember-home.firebaseapp.com",
       projectId: "remember-home",
       storageBucket: "...",
       messagingSenderId: "...",
       appId: "1:123456:web:abcdef"
     };
     ```

### Part C: Give the app your Firebase settings

In the project folder, make a copy of `.env.example` named `.env.local`:

```bash
cp .env.example .env.local        # Mac/Linux
copy .env.example .env.local      # Windows PowerShell
```

Open `.env.local` in any text editor and fill in the four values from the code block above. No quotes:

```
VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=remember-home.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=remember-home
VITE_FIREBASE_APP_ID=1:123456:web:abcdef
VITE_USE_EMULATORS=
```

Leave `VITE_USE_EMULATORS=` empty. (Files starting with a dot may be hidden in Finder or Explorer. Use the terminal, or your editor's *Open Folder*, to see them.)

### Part D: Publish it

In the project folder:

```bash
npx firebase login          # opens your browser; sign in with the same Google account
npx firebase use --add      # choose your project from the list, give it the alias "default"
npm run deploy              # builds the app and uploads it plus the security rules
```

When it finishes it prints a **Hosting URL**, something like `https://remember-home.web.app`. That's your app. Open it on both phones.

**If something goes wrong**

- `npm: command not found`: Node.js isn't installed (Part A, step 1). Reopen the terminal after installing.
- *Firebase is not configured yet* shown in the app: `.env.local` is missing or has empty values. Fix it, then run `npm run deploy` again.
- Deploy says Firestore or Hosting isn't set up: finish Part B, step 4 first.
- The app loads but never gets past *Loading…*: Anonymous sign-in isn't enabled (Part B, step 3).

## Installing on the phones

Open the web address on each phone. A green button appears at the bottom of the app:

- **Android (Chrome):** the button says **Install app**. One tap opens the system's install dialog. Confirm, and the app is on your home screen. If Chrome doesn't offer the dialog, the button shows the manual steps (⋮ → *Install app*).
- **iPhone (Safari):** the button says **Add to Home Screen**. Apple doesn't let websites trigger the install themselves, so the button opens a short guide: Share button → *Add to Home Screen* → *Add*.

The button disappears once the app is installed, and the ✕ hides it if you don't want it. It's also hidden on desktop browsers unless they offer an install prompt. The code is in `src/install.ts`.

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
