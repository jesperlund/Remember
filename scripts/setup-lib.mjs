// Pure helpers for scripts/setup.mjs (kept separate so they can be unit-tested).
import { randomInt } from 'node:crypto';

export function parseArgs(argv) {
  const out = { yes: false, project: null, location: null, skipDeploy: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--yes' || a === '-y') out.yes = true;
    else if (a === '--skip-deploy') out.skipDeploy = true;
    else if (a === '--help' || a === '-h') out.help = true;
    else if (a === '--project') out.project = argv[++i] ?? null;
    else if (a === '--location') out.location = argv[++i] ?? null;
    else throw new Error(`Unknown option: ${a}`);
  }
  return out;
}

// Firebase/GCP project ids: 6-30 chars, lowercase letters, digits, hyphens; start with a letter.
export function isValidProjectId(id) {
  return typeof id === 'string' && /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(id);
}

export function randomProjectId() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += chars[randomInt(chars.length)];
  return `remember-${s}`;
}

/** Pull the web config out of `firebase apps:sdkconfig` output (JS object or JSON). */
export function parseSdkConfig(text) {
  const get = (k) => new RegExp(`"?${k}"?\\s*:\\s*"([^"]+)"`).exec(text)?.[1];
  const apiKey = get('apiKey');
  const projectId = get('projectId');
  const appId = get('appId');
  if (!apiKey || !projectId || !appId) return null;
  return { apiKey, projectId, appId, authDomain: get('authDomain') ?? `${projectId}.firebaseapp.com` };
}

export function renderEnv(cfg) {
  return [
    '# Written by `npm run setup`. These identify your Firebase project; they are not secrets.',
    `VITE_FIREBASE_API_KEY=${cfg.apiKey}`,
    `VITE_FIREBASE_AUTH_DOMAIN=${cfg.authDomain}`,
    `VITE_FIREBASE_PROJECT_ID=${cfg.projectId}`,
    `VITE_FIREBASE_APP_ID=${cfg.appId}`,
    'VITE_USE_EMULATORS=',
    '',
  ].join('\n');
}

/** Firebase CLI --json output may have log lines before the JSON document. */
export function parseCliJson(text) {
  const i = text.indexOf('{');
  if (i < 0) return null;
  try {
    return JSON.parse(text.slice(i));
  } catch {
    return null;
  }
}

/** Interpret the response of the anonymous sign-up probe (Identity Toolkit signUp). */
export function interpretAnonymousProbe(status, body) {
  if (status === 200 && body && body.idToken) return 'enabled';
  const msg = String(body?.error?.message ?? '');
  if (/OPERATION_NOT_ALLOWED|ADMIN_ONLY_OPERATION|CONFIGURATION_NOT_FOUND/.test(msg)) return 'disabled';
  return 'unknown';
}
