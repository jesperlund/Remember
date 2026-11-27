// Security-rule tests against the local emulators.
// Run with:  npm run emulators   (in another terminal)
//            EMULATOR=1 npx vitest run tests/rules.test.ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import {
  arrayUnion,
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  setDoc,
  updateDoc,
  where,
  deleteField,
  type Firestore,
} from 'firebase/firestore';

const run = process.env.EMULATOR === '1';
const PROJECT = 'demo-remember';

interface Phone { app: FirebaseApp; db: Firestore; uid: string }

async function phone(name: string): Promise<Phone> {
  const app = initializeApp({ projectId: PROJECT, apiKey: 'demo-key' }, name + Math.random());
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const { user } = await signInAnonymously(auth);
  return { app, db, uid: user.uid };
}

const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: 'permission-denied' });

describe.skipIf(!run)('firestore rules', () => {
  let me: Phone, wife: Phone, stranger: Phone;
  const code = 'ABCDE' + Math.random().toString(36).slice(2, 7).toUpperCase();

  beforeAll(async () => {
    [me, wife, stranger] = await Promise.all([phone('me'), phone('wife'), phone('stranger')]);
  });
  afterAll(() => Promise.all([me, wife, stranger].map((p) => deleteApp(p.app))));

  it('creates a household with only yourself as member', async () => {
    await denied(setDoc(doc(me.db, 'households', code + 'X'), { members: [me.uid, wife.uid], names: { [me.uid]: 'J' } }));
    await setDoc(doc(me.db, 'households', code), { members: [me.uid], names: { [me.uid]: 'Jesper' } });
    await setDoc(doc(me.db, 'households', code, 'lists', 'l1'), { name: 'Indkøb' });
    await setDoc(doc(me.db, 'households', code, 'lists', 'l1', 'items', 'i1'), {
      name: 'Mælk', category: 'dairy', addedBy: me.uid,
    });
  });

  it('outsiders cannot read, list or write', async () => {
    await denied(getDoc(doc(wife.db, 'households', code)));
    await denied(getDocs(collection(wife.db, 'households')));
    await denied(getDocs(collection(wife.db, 'households', code, 'lists', 'l1', 'items')));
    await denied(setDoc(doc(wife.db, 'households', code, 'lists', 'l1', 'items', 'x'), {
      name: 'Hack', category: 'other', addedBy: wife.uid,
    }));
  });

  it('a wrong code fails to join', async () => {
    await expect(
      updateDoc(doc(stranger.db, 'households', 'WRONGCODE1'), { members: arrayUnion(stranger.uid), [`names.${stranger.uid}`]: 'X' }),
    ).rejects.toBeTruthy();
  });

  it('joining cannot add or remove anyone else', async () => {
    await denied(updateDoc(doc(wife.db, 'households', code), { members: [wife.uid], [`names.${wife.uid}`]: 'W' }));
    await denied(updateDoc(doc(wife.db, 'households', code), { members: arrayUnion(wife.uid, stranger.uid), [`names.${wife.uid}`]: 'W' }));
  });

  it('the right code joins, then the list is shared', async () => {
    await updateDoc(doc(wife.db, 'households', code), { members: arrayUnion(wife.uid), [`names.${wife.uid}`]: 'Wife' });
    const mine = await getDocs(query(collection(wife.db, 'households'), where('members', 'array-contains', wife.uid)));
    expect(mine.docs.map((d) => d.id)).toEqual([code]);
    const items = await getDocs(collection(wife.db, 'households', code, 'lists', 'l1', 'items'));
    expect(items.docs.map((d) => d.data().name)).toEqual(['Mælk']);
    await setDoc(doc(wife.db, 'households', code, 'lists', 'l1', 'items', 'i2'), {
      name: 'Rugbrød', category: 'bakery', addedBy: wife.uid,
    });
    const fromMine = await getDocs(collection(me.db, 'households', code, 'lists', 'l1', 'items'));
    expect(fromMine.size).toBe(2);
  });

  it("members can't rename each other or kick each other out", async () => {
    await denied(updateDoc(doc(wife.db, 'households', code), { [`names.${me.uid}`]: 'Bob' }));
    await denied(updateDoc(doc(wife.db, 'households', code), { members: [wife.uid] }));
    await updateDoc(doc(wife.db, 'households', code), { [`names.${wife.uid}`]: 'Wifey' });
  });

  it('rejects malformed items', async () => {
    await denied(setDoc(doc(me.db, 'households', code, 'lists', 'l1', 'items', 'bad'), {
      name: '', category: 'dairy', addedBy: me.uid,
    }));
    await denied(setDoc(doc(me.db, 'households', code, 'lists', 'l1', 'items', 'bad'), {
      name: 'x', category: 'dairy', addedBy: me.uid, extra: true,
    }));
  });

  it('a member can leave (only themself)', async () => {
    await updateDoc(doc(wife.db, 'households', code), { members: [me.uid], [`names.${wife.uid}`]: deleteField() });
    await denied(getDoc(doc(wife.db, 'households', code)));
  });
});
