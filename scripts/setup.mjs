#!/usr/bin/env node
// One-command setup: creates the Firebase project, database, web app and config,
// then builds and deploys. Safe to run again; it reuses what already exists.
//   npm run setup
//   npm run setup -- --project my-id --location eur3 --yes
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  interpretAnonymousProbe, isValidProjectId, parseArgs, parseCliJson,
  parseSdkConfig, randomProjectId, renderEnv,
} from './setup-lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);

const HELP = `Usage: npm run setup -- [options]
  --project <id>     Firebase project id to create or reuse
  --location <loc>   Firestore location for a new database (default: eur3)
  --skip-deploy      Set everything up but don't build and deploy
  -y, --yes          Don't ask questions; use defaults
`;

let args;
try {
  args = parseArgs(process.argv.slice(2));
} catch (e) {
  console.error(e.message + '\n' + HELP);
  process.exit(2);
}
if (args.help) {
  console.log(HELP);
  process.exit(0);
}

// ---- small helpers -------------------------------------------------------------
const win = process.platform === 'win32';
const say = (s = '') => console.log(s);
const step = (n, s) => say(`\n\x1b[1m[${n}] ${s}\x1b[0m`);
const ok = (s) => say(`  \x1b[32m✓\x1b[0m ${s}`);
const warn = (s) => say(`  \x1b[33m!\x1b[0m ${s}`);
function die(msg, hint) {
  console.error(`\n\x1b[31m✗ ${msg}\x1b[0m`);
  if (hint) console.error(hint);
  console.error('\nYou can fix the problem and run `npm run setup` again. It picks up where it left off.');
  process.exit(1);
}

const quote = (a) => (win && /[^\w@%+=:,./-]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);
function run(cmd, cmdArgs, { capture = false } = {}) {
  const r = spawnSync(cmd, cmdArgs.map(quote), {
    encoding: 'utf8',
    shell: win,
    stdio: capture ? ['inherit', 'pipe', 'pipe'] : 'inherit',
  });
  return { status: r.status ?? 1, out: `${r.stdout ?? ''}${r.stderr ?? ''}`, stdout: r.stdout ?? '' };
}
// FIREBASE_CMD lets tests substitute a fake CLI.
const fbBin = process.env.FIREBASE_CMD ? [process.env.FIREBASE_CMD] : ['npx', '--no-install', 'firebase'];
const fb = (a, opts) => run(fbBin[0], [...fbBin.slice(1), ...a], opts);

const rl = args.yes ? null : createInterface({ input: process.stdin, output: process.stdout });
async function ask(q, def) {
  if (!rl) return def;
  const a = (await rl.question(`  ${q}${def ? ` [${def}]` : ''}: `)).trim();
  return a || def;
}
async function pause(q) {
  if (rl) await rl.question(`  ${q}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Retry while Google is still enabling APIs on a brand-new project. */
async function withRetry(label, fn, tries = 5) {
  for (let i = 1; ; i++) {
    const r = fn();
    if (r.status === 0 || i >= tries || !/not been used|disabled|propagat|try again|not ready|enable/i.test(r.out)) return r;
    warn(`${label}: Google is still preparing the project, retrying in 15 s (${i}/${tries - 1})…`);
    await sleep(15000);
  }
}

function openBrowser(url) {
  try {
    if (process.platform === 'darwin') spawnSync('open', [url], { stdio: 'ignore' });
    else if (win) spawnSync('cmd', ['/c', 'start', '', url], { stdio: 'ignore' });
    else spawnSync('xdg-open', [url], { stdio: 'ignore' });
  } catch {
    /* printing the link is enough */
  }
}

// ---- 0. prerequisites -------------------------------------------------------------
say('\n\x1b[1mRemember: automatic setup\x1b[0m');
const major = Number(process.versions.node.split('.')[0]);
if (major < 18) die(`Node.js 18 or newer is required (you have ${process.versions.node}).`, 'Install the LTS version from https://nodejs.org');

step(1, 'Installing dependencies');
if (!existsSync(path.join(root, 'node_modules', '.bin', win ? 'firebase.cmd' : 'firebase')) && !process.env.FIREBASE_CMD) {
  if (run('npm', ['install']).status !== 0) die('npm install failed.');
} else ok('already installed');

// ---- 2. login ---------------------------------------------------------------------
step(2, 'Signing in to Firebase');
let list = fb(['projects:list', '--json'], { capture: true });
if (list.status !== 0) {
  say('  A browser window will open. Sign in with the Google account you want to use.');
  if (fb(['login']).status !== 0) die('Firebase login failed.');
  list = fb(['projects:list', '--json'], { capture: true });
  if (list.status !== 0) die('Could not list your Firebase projects.', list.out);
}
ok('signed in');
const existing = (parseCliJson(list.stdout)?.result ?? []).map((p) => p.projectId);

// ---- 3. project -------------------------------------------------------------------
step(3, 'Firebase project');
let projectId = args.project ?? (await ask('Project id (lowercase letters, digits, hyphens; must be unique worldwide)', randomProjectId()));
while (!isValidProjectId(projectId)) {
  if (!rl) die(`"${projectId}" is not a valid project id (6-30 characters: a-z, 0-9, hyphen).`);
  projectId = await ask('That is not valid: use 6-30 characters, a-z, 0-9 and hyphens. Try again', randomProjectId());
}
if (existing.includes(projectId)) {
  ok(`using your existing project "${projectId}"`);
} else {
  say(`  Creating "${projectId}"…`);
  if (fb(['projects:create', projectId, '--display-name', 'Remember']).status !== 0) {
    die(`Could not create project "${projectId}".`,
      'Common causes: the id is already taken by someone else (choose another), or you have not yet accepted the Google Cloud terms.\n' +
      'Open https://console.firebase.google.com once, accept the terms, then run the setup again.');
  }
  ok('project created');
}
writeFileSync('.firebaserc', JSON.stringify({ projects: { default: projectId } }, null, 2) + '\n');
ok('linked this folder to the project (.firebaserc)');

// ---- 4. database ------------------------------------------------------------------
step(4, 'Firestore database');
const location = args.location ?? (await ask('Database location (cannot be changed later; eur3 = Europe, nam5 = US)', 'eur3'));
const db = await withRetry('Firestore', () => fb(['firestore:databases:create', '(default)', '--location', location, '--project', projectId], { capture: true }));
if (db.status === 0) ok(`database created in ${location}`);
else if (/already exists/i.test(db.out)) ok('database already exists');
else die('Could not create the Firestore database.', db.out.trim());

// ---- 5. web app + config ----------------------------------------------------------
step(5, 'Web app and configuration');
const apps = fb(['apps:list', 'WEB', '--project', projectId, '--json'], { capture: true });
let appId = (parseCliJson(apps.stdout)?.result ?? []).find((a) => a.displayName === 'Remember')?.appId;
if (!appId) {
  const created = await withRetry('Web app', () => fb(['apps:create', 'WEB', 'Remember', '--project', projectId, '--json'], { capture: true }));
  appId = parseCliJson(created.stdout)?.result?.appId ?? /1:\d+:web:[0-9a-f]+/.exec(created.out)?.[0];
  if (created.status !== 0 || !appId) die('Could not register the web app.', created.out.trim());
  ok('web app registered');
} else ok('web app already registered');

const sdk = fb(['apps:sdkconfig', 'WEB', appId, '--project', projectId], { capture: true });
const cfg = parseSdkConfig(sdk.out);
if (sdk.status !== 0 || !cfg) die('Could not read the web app configuration.', sdk.out.trim());
const envText = renderEnv(cfg);
if (existsSync('.env.local') && readFileSync('.env.local', 'utf8') !== envText) {
  copyFileSync('.env.local', '.env.local.bak');
  warn('.env.local already existed with different content; saved the old one as .env.local.bak');
}
writeFileSync('.env.local', envText);
ok('wrote .env.local');

// ---- 6. anonymous sign-in (not available through the CLI) -----------------------------
step(6, 'Anonymous sign-in');
async function anonymousState() {
  if (process.env.REMEMBER_SETUP_ASSUME_AUTH) return 'enabled'; // tests only
  try {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${cfg.apiKey}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ returnSecureToken: true }),
    });
    return interpretAnonymousProbe(res.status, await res.json().catch(() => null));
  } catch {
    return 'unknown';
  }
}
const authUrl = `https://console.firebase.google.com/project/${projectId}/authentication/providers`;
let state = await anonymousState();
for (let i = 0; state === 'disabled' && i < 5; i++) {
  say('  Firebase has no command for this one, so it takes 4 clicks in the browser:');
  say(`    1. Open ${authUrl}`);
  say('       (if you see a "Get started" button, click it first)');
  say('    2. Click "Anonymous"');
  say('    3. Switch "Enable" on');
  say('    4. Click "Save"');
  if (!rl) break;
  if (i === 0) openBrowser(authUrl);
  await pause('Press Enter when done…');
  state = await anonymousState();
}
if (state === 'enabled') ok('anonymous sign-in is on');
else if (state === 'disabled') warn(`still off. The app will say "Loading…" forever until you enable it at ${authUrl}`);
else warn(`could not check it automatically. Make sure it is enabled at ${authUrl}`);

// ---- 7. deploy --------------------------------------------------------------------
if (args.skipDeploy) {
  say('\nSkipping deploy (--skip-deploy). Run `npm run deploy` when you are ready.');
} else {
  step(7, 'Building and publishing');
  if (run('npm', ['run', 'build']).status !== 0) die('The build failed.');
  const sites = parseCliJson(fb(['hosting:sites:list', '--project', projectId, '--json'], { capture: true }).stdout)?.result?.sites;
  if (Array.isArray(sites) && sites.length === 0) fb(['hosting:sites:create', projectId, '--project', projectId], { capture: true });
  if (fb(['deploy', '--only', 'hosting,firestore', '--project', projectId]).status !== 0) {
    die('Deploy failed.', 'Read the message above. If it mentions Firestore or an API being disabled, wait a minute and run `npm run setup` again.');
  }
  say(`\n\x1b[1m\x1b[32mDone! Your app is live:\x1b[0m  https://${projectId}.web.app`);
  say('\nNext:');
  say('  1. Open that address on your phone and tap the green "Install app" / "Add to Home Screen" button.');
  say('  2. Enter your name and tap "Start a new household".');
  say('  3. Settings → "Share invite" and send the link to your partner.\n');
}
rl?.close();
