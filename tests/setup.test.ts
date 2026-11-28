import { describe, expect, it } from 'vitest';
import {
  interpretAnonymousProbe, isValidProjectId, parseArgs, parseCliJson, parseSdkConfig, randomProjectId, renderEnv,
} from '../scripts/setup-lib.mjs';

describe('setup helpers', () => {
  it('parses the JS-style sdkconfig output', () => {
    const out = `firebase.initializeApp({
  "projectId": "remember-abc123",
  "appId": "1:123456:web:abcdef0123",
  "storageBucket": "remember-abc123.firebasestorage.app",
  "apiKey": "AIzaFAKE",
  "authDomain": "remember-abc123.firebaseapp.com",
  "messagingSenderId": "123456"
});`;
    expect(parseSdkConfig(out)).toEqual({
      projectId: 'remember-abc123', appId: '1:123456:web:abcdef0123', apiKey: 'AIzaFAKE', authDomain: 'remember-abc123.firebaseapp.com',
    });
  });

  it('parses unquoted keys and defaults authDomain', () => {
    const cfg = parseSdkConfig('{ apiKey: "K", projectId: "p-12345", appId: "1:1:web:a" }');
    expect(cfg?.authDomain).toBe('p-12345.firebaseapp.com');
  });

  it('returns null when required fields are missing', () => {
    expect(parseSdkConfig('{"projectId":"x"}')).toBeNull();
  });

  it('renders an env file the app can read', () => {
    const env = renderEnv({ apiKey: 'K', authDomain: 'a.firebaseapp.com', projectId: 'a', appId: '1:1:web:x' });
    expect(env).toContain('VITE_FIREBASE_API_KEY=K');
    expect(env).toContain('VITE_FIREBASE_PROJECT_ID=a');
    expect(env).toContain('VITE_USE_EMULATORS=\n');
  });

  it('validates project ids', () => {
    expect(isValidProjectId('remember-home')).toBe(true);
    expect(isValidProjectId(randomProjectId())).toBe(true);
    for (const bad of ['Remember', 'a', 'remember_home', '1remember', 'remember-', 'x'.repeat(31)]) {
      expect(isValidProjectId(bad)).toBe(false);
    }
  });

  it('parses CLI json with leading log noise', () => {
    expect(parseCliJson('i  some log\n{"status":"success","result":[{"projectId":"a"}]}')?.result[0].projectId).toBe('a');
    expect(parseCliJson('no json here')).toBeNull();
  });

  it('parses arguments', () => {
    expect(parseArgs(['-y', '--project', 'p', '--location', 'nam5', '--skip-deploy'])).toMatchObject({
      yes: true, project: 'p', location: 'nam5', skipDeploy: true,
    });
    expect(() => parseArgs(['--nope'])).toThrow();
  });

  it('interprets the anonymous-auth probe', () => {
    expect(interpretAnonymousProbe(200, { idToken: 't' })).toBe('enabled');
    expect(interpretAnonymousProbe(400, { error: { message: 'ADMIN_ONLY_OPERATION' } })).toBe('disabled');
    expect(interpretAnonymousProbe(400, { error: { message: 'OPERATION_NOT_ALLOWED' } })).toBe('disabled');
    expect(interpretAnonymousProbe(500, null)).toBe('unknown');
  });
});
