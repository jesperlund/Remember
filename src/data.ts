import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { isCategory, normalize, type Category } from './categories';

export interface Household {
  id: string;
  members: string[];
  names: Record<string, string>;
}
export interface GroceryList {
  id: string;
  name: string;
  createdAt: number;
}
export interface Item {
  id: string;
  name: string;
  category: Category;
  addedBy: string;
  createdAt: number;
}
export interface HistoryEntry {
  key: string;
  name: string;
  category: Category;
  count: number;
  lastUsed: number;
}

// ---- Household codes ---------------------------------------------------------
// 10 characters from a 31-letter alphabet without look-alikes (0/O, 1/I/L):
// ~50 bits of randomness, so a code cannot realistically be guessed.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function newHouseholdCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

/** "abcde-fghij" / "ABCDE FGHIJ" → "ABCDEFGHIJ" */
export function cleanCode(input: string): string {
  return input.toUpperCase().replace(/[^0-9A-Z]/g, '');
}

export function formatCode(code: string): string {
  return code.length === 10 ? `${code.slice(0, 5)}-${code.slice(5)}` : code;
}

const ms = (t: Timestamp | null | undefined) => (t ? t.toMillis() : Date.now());

// ---- Households --------------------------------------------------------------
export function watchMyHousehold(uid: string, cb: (h: Household | null) => void, onError: (e: Error) => void) {
  const q = query(collection(db, 'households'), where('members', 'array-contains', uid));
  // While creating/joining, the local cache shows the household before the server
  // has accepted us as a member. Only count it once the server has confirmed it,
  // otherwise the list listeners would start too early and be refused.
  const confirmed = new Set<string>();
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      for (const d of snap.docs) if (!d.metadata.hasPendingWrites) confirmed.add(d.id);
      const d = snap.docs.find((x) => confirmed.has(x.id));
      cb(d ? { id: d.id, members: d.data().members ?? [], names: d.data().names ?? {} } : null);
    },
    onError,
  );
}

/**
 * onSnapshot that re-subscribes after an error (e.g. a brief permission error
 * while membership is still propagating) instead of silently going dead.
 */
function resilient(subscribe: (onError: (e: Error) => void) => () => void): () => void {
  let unsub = () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const start = () => {
    unsub = subscribe((e) => {
      console.warn('listener error, retrying', e);
      if (!stopped) timer = setTimeout(start, 2000);
    });
  };
  start();
  return () => {
    stopped = true;
    clearTimeout(timer);
    unsub();
  };
}

export async function createHousehold(uid: string, name: string, firstListName: string) {
  const id = newHouseholdCode();
  await setDoc(doc(db, 'households', id), {
    members: [uid],
    names: { [uid]: name },
    createdAt: serverTimestamp(),
  });
  await addList(id, firstListName);
  return id;
}

export async function joinHousehold(code: string, uid: string, name: string) {
  // Fails with permission-denied when the code doesn't exist (no peeking allowed).
  await updateDoc(doc(db, 'households', cleanCode(code)), {
    members: arrayUnion(uid),
    [`names.${uid}`]: name,
  });
}

export function renameMe(hid: string, uid: string, name: string) {
  return updateDoc(doc(db, 'households', hid), { [`names.${uid}`]: name });
}

export function leaveHousehold(hid: string, uid: string) {
  return updateDoc(doc(db, 'households', hid), {
    members: arrayRemove(uid),
    [`names.${uid}`]: deleteField(),
  });
}

// ---- Lists -------------------------------------------------------------------
const listsCol = (hid: string) => collection(db, 'households', hid, 'lists');

export function watchLists(hid: string, cb: (lists: GroceryList[]) => void) {
  return resilient((onError) => onSnapshot(listsCol(hid), (snap) => {
    const lists = snap.docs.map((d) => ({
      id: d.id,
      name: d.data().name as string,
      createdAt: ms(d.data({ serverTimestamps: 'estimate' }).createdAt),
    }));
    lists.sort((a, b) => a.createdAt - b.createdAt);
    cb(lists);
  }, onError));
}

export async function addList(hid: string, name: string) {
  const ref = doc(listsCol(hid));
  // Don't await the server: with offline cache the write is applied locally at once.
  void setDoc(ref, { name: name.trim(), createdAt: serverTimestamp() });
  return ref.id;
}

export function renameList(hid: string, listId: string, name: string) {
  return updateDoc(doc(listsCol(hid), listId), { name: name.trim() });
}

export async function deleteList(hid: string, listId: string) {
  const items = await getDocs(itemsCol(hid, listId));
  const batch = writeBatch(db);
  items.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(listsCol(hid), listId));
  await batch.commit();
}

// ---- Items -------------------------------------------------------------------
const itemsCol = (hid: string, listId: string) => collection(db, 'households', hid, 'lists', listId, 'items');

export function watchItems(hid: string, listId: string, cb: (items: Item[]) => void) {
  return resilient((onError) => onSnapshot(itemsCol(hid, listId), (snap) => {
    cb(
      snap.docs.map((d) => {
        const data = d.data({ serverTimestamps: 'estimate' });
        return {
          id: d.id,
          name: data.name,
          category: isCategory(data.category) ? data.category : 'other',
          addedBy: data.addedBy ?? '',
          createdAt: ms(data.createdAt),
        };
      }),
    );
  }, onError));
}

export function addItem(hid: string, listId: string, uid: string, name: string, category: Category) {
  const clean = name.trim().replace(/\s+/g, ' ');
  void setDoc(doc(itemsCol(hid, listId)), {
    name: clean,
    category,
    addedBy: uid,
    createdAt: serverTimestamp(),
  });
  void rememberItem(hid, clean, category, 1);
}

export function updateItem(hid: string, listId: string, item: Item, name: string, category: Category) {
  const clean = name.trim().replace(/\s+/g, ' ');
  void updateDoc(doc(itemsCol(hid, listId), item.id), { name: clean, category });
  // Remember the chosen aisle for next time this item is added.
  void rememberItem(hid, clean, category, 0);
}

/** Check off = remove. Returns a function that puts it back (for Undo). */
export function checkOffItem(hid: string, listId: string, item: Item) {
  const ref = doc(itemsCol(hid, listId), item.id);
  void deleteDoc(ref);
  return () =>
    void setDoc(ref, {
      name: item.name,
      category: item.category,
      addedBy: item.addedBy,
      createdAt: new Date(item.createdAt),
    });
}

// ---- History (autocomplete + remembered aisles) --------------------------------
const historyCol = (hid: string) => collection(db, 'households', hid, 'history');

export function historyKey(name: string) {
  // Document ids can't contain "/" and shouldn't be "." or "..".
  return encodeURIComponent(normalize(name)).slice(0, 400) || '_';
}

export function watchHistory(hid: string, cb: (h: Map<string, HistoryEntry>) => void) {
  return resilient((onError) => onSnapshot(historyCol(hid), (snap) => {
    const map = new Map<string, HistoryEntry>();
    snap.docs.forEach((d) => {
      const data = d.data({ serverTimestamps: 'estimate' });
      map.set(d.id, {
        key: d.id,
        name: data.name,
        category: isCategory(data.category) ? data.category : 'other',
        count: data.count ?? 0,
        lastUsed: ms(data.lastUsed),
      });
    });
    cb(map);
  }, onError));
}

function rememberItem(hid: string, name: string, category: Category, add: number) {
  return setDoc(
    doc(historyCol(hid), historyKey(name)),
    { name, category, count: increment(add), lastUsed: serverTimestamp() },
    { merge: true },
  );
}

export function forgetHistory(hid: string, key: string) {
  return deleteDoc(doc(historyCol(hid), key));
}
