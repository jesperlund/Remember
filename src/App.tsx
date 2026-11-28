import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import { auth, firebaseConfigured } from './firebase';
import { CATEGORIES, guessCategory, normalize, type Category } from './categories';
import { useInstall } from './install';
import { I18nContext, STRINGS, initialLang, saveLang, useI18n, type Lang } from './i18n';
import {
  addItem,
  addList,
  checkOffItem,
  cleanCode,
  createHousehold,
  deleteList,
  formatCode,
  historyKey,
  joinHousehold,
  leaveHousehold,
  renameList,
  renameMe,
  updateItem,
  watchHistory,
  watchItems,
  watchLists,
  watchMyHousehold,
  type GroceryList,
  type HistoryEntry,
  type Household,
  type Item,
} from './data';

const LIST_KEY = 'remember.list';
const NAME_KEY = 'remember.name';

const store = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* ignore */
    }
  },
};

export default function App() {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const i18n = useMemo(
    () => ({
      t: STRINGS[lang],
      lang,
      setLang: (l: Lang) => {
        saveLang(l);
        setLangState(l);
      },
    }),
    [lang],
  );
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <I18nContext.Provider value={i18n}>
      {firebaseConfigured ? <Root /> : <NotConfigured />}
    </I18nContext.Provider>
  );
}

function NotConfigured() {
  return (
    <main className="center">
      <h1>Remember</h1>
      <p>
        Firebase is not configured yet. Copy <code>.env.example</code> to <code>.env.local</code> and fill in your
        Firebase web app settings (see README).
      </p>
    </main>
  );
}

function Root() {
  const { t } = useI18n();
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [household, setHousehold] = useState<Household | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        if (u) setUser(u);
        else signInAnonymously(auth).catch((e) => setError(String(e.message ?? e)));
      }),
    [],
  );

  useEffect(() => {
    if (!user) return;
    return watchMyHousehold(user.uid, setHousehold, (e) => setError(e.message));
  }, [user]);

  if (error) return <main className="center"><p className="error">{error}</p></main>;
  if (!user || household === undefined) return <main className="center muted">{t.loading}</main>;
  if (!household) return <Onboarding uid={user.uid} />;
  return <Home uid={user.uid} household={household} />;
}

// ---------------------------------------------------------------------------------
function Onboarding({ uid }: { uid: string }) {
  const { t, lang, setLang } = useI18n();
  const [name, setName] = useState(store.get(NAME_KEY) ?? '');
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get('join') ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const go = async (action: 'create' | 'join') => {
    const n = name.trim();
    if (!n) return setMsg(t.nameRequired);
    store.set(NAME_KEY, n);
    setBusy(true);
    setMsg(null);
    try {
      if (action === 'create') await createHousehold(uid, n, t.defaultListName);
      else await joinHousehold(code, uid, n);
      history.replaceState(null, '', location.pathname);
    } catch {
      setMsg(action === 'join' ? t.joinFailed : t.genericError);
      setBusy(false);
    }
  };

  return (
    <main className="onboarding">
      <div className="lang-switch">
        <LangToggle lang={lang} setLang={setLang} />
      </div>
      <img src="/icon.svg" alt="" className="logo" />
      <h1>{t.welcomeTitle}</h1>
      <p className="muted">{t.welcomeText}</p>

      <label className="field">
        <span>{t.yourName}</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t.yourNamePlaceholder}
          maxLength={40}
          autoComplete="given-name"
        />
      </label>

      {code ? null : (
        <>
          <button className="btn primary block" disabled={busy} onClick={() => go('create')}>
            {t.createHousehold}
          </button>
          <div className="divider">{t.or}</div>
        </>
      )}

      <form
        className="join-row"
        onSubmit={(e) => {
          e.preventDefault();
          go('join');
        }}
      >
        <label className="field grow">
          <span>{t.joinCode}</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder={t.joinCodePlaceholder}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            maxLength={14}
          />
        </label>
        <button className="btn primary" disabled={busy || cleanCode(code).length !== 10}>
          {t.join}
        </button>
      </form>
      {msg && <p className="error">{msg}</p>}
    </main>
  );
}

// ---------------------------------------------------------------------------------
type Sheet =
  | { kind: 'item'; item: Item }
  | { kind: 'newList' }
  | { kind: 'listSettings' }
  | { kind: 'settings' }
  | { kind: 'install' }
  | null;

function Home({ uid, household }: { uid: string; household: Household }) {
  const { t } = useI18n();
  const hid = household.id;
  const [lists, setLists] = useState<GroceryList[] | null>(null);
  const [listId, setListId] = useState<string | null>(store.get(LIST_KEY));
  const [items, setItems] = useState<Item[]>([]);
  const [history, setHistory] = useState<Map<string, HistoryEntry>>(new Map());
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void; id: number } | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const online = useOnline();
  const installer = useInstall();

  useEffect(() => watchLists(hid, setLists), [hid]);
  useEffect(() => watchHistory(hid, setHistory), [hid]);

  // Fall back to the first list if the selected one is missing (e.g. deleted by the other phone).
  const current = lists?.find((l) => l.id === listId) ?? lists?.[0] ?? null;
  useEffect(() => {
    if (!current) return;
    store.set(LIST_KEY, current.id);
    setItems([]);
    return watchItems(hid, current.id, setItems);
  }, [hid, current?.id]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = (text: string, undo?: () => void) => setToast({ text, undo, id: Date.now() });

  const onAdd = (name: string, category?: Category) => {
    if (!current) return;
    const key = normalize(name);
    const existing = items.find((i) => normalize(i.name) === key);
    if (existing) {
      setFlash(existing.id);
      setTimeout(() => setFlash(null), 1200);
      showToast(t.alreadyOnList(existing.name));
      return;
    }
    const cat = category ?? history.get(historyKey(name))?.category ?? guessCategory(name);
    addItem(hid, current.id, uid, name, cat);
  };

  const onCheck = (item: Item) => {
    if (!current) return;
    const undo = checkOffItem(hid, current.id, item);
    showToast(t.checked(item.name), undo);
  };

  const groups = useMemo(() => {
    const by = new Map<Category, Item[]>();
    for (const it of items) by.set(it.category, [...(by.get(it.category) ?? []), it]);
    return CATEGORIES.filter((c) => by.has(c)).map((c) => ({
      category: c,
      items: by.get(c)!.sort((a, b) => a.name.localeCompare(b.name)),
    }));
  }, [items]);

  if (!lists) return <main className="center muted">{t.loading}</main>;

  return (
    <div className={'app' + (installer.available ? ' has-installbar' : '')}>
      <header className="topbar">
        <nav className="tabs" aria-label="Lists">
          {lists.map((l) => (
            <button
              key={l.id}
              className={'tab' + (l.id === current?.id ? ' active' : '')}
              onClick={() => (l.id === current?.id ? setSheet({ kind: 'listSettings' }) : setListId(l.id))}
            >
              {l.name}
            </button>
          ))}
          <button className="tab add" aria-label={t.newList} onClick={() => setSheet({ kind: 'newList' })}>
            +
          </button>
        </nav>
        <button className="icon-btn" aria-label={t.settings} onClick={() => setSheet({ kind: 'settings' })}>
          <GearIcon />
        </button>
      </header>

      {!online && <div className="banner">{t.offline}</div>}

      <AddBar items={items} history={history} onAdd={onAdd} />

      <main className="list">
        {groups.length === 0 ? (
          <div className="empty">
            <p className="big">{t.emptyList}</p>
            <p className="muted">{t.emptyListHint}</p>
          </div>
        ) : (
          groups.map((g) => (
            <section key={g.category}>
              <h2>{t.cat[g.category]}</h2>
              <ul>
                {g.items.map((it) => (
                  <li key={it.id} className={flash === it.id ? 'flash' : ''}>
                    <button className="check" aria-label={`✓ ${it.name}`} onClick={() => onCheck(it)} />
                    <button className="name" onClick={() => setSheet({ kind: 'item', item: it })}>
                      {it.name}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </main>

      {installer.available && (
        <div className="installbar">
          <button
            className="btn primary install-btn"
            onClick={async () => {
              if ((await installer.install()) === 'manual') setSheet({ kind: 'install' });
            }}
          >
            <span aria-hidden>⬇</span>{' '}
            {installer.platform === 'ios' ? t.addToHome : t.installApp}
          </button>
          <button className="icon-btn" aria-label={t.notNow} onClick={installer.dismiss}>
            ✕
          </button>
        </div>
      )}

      {toast && (
        <div className={'toast' + (installer.available ? ' above' : '')} key={toast.id} role="status">
          <span>{toast.text}</span>
          {toast.undo && (
            <button
              onClick={() => {
                toast.undo!();
                setToast(null);
              }}
            >
              {t.undo}
            </button>
          )}
        </div>
      )}

      {sheet?.kind === 'item' && current && (
        <ItemSheet
          item={sheet.item}
          onClose={() => setSheet(null)}
          onSave={(name, cat) => {
            updateItem(hid, current.id, sheet.item, name, cat);
            setSheet(null);
          }}
          onDelete={() => {
            onCheck(sheet.item);
            setSheet(null);
          }}
        />
      )}
      {sheet?.kind === 'newList' && (
        <NameSheet
          title={t.newList}
          initial=""
          action={t.create}
          onClose={() => setSheet(null)}
          onSubmit={async (name) => {
            setListId(await addList(hid, name));
            setSheet(null);
          }}
        />
      )}
      {sheet?.kind === 'listSettings' && current && (
        <NameSheet
          title={t.listSettings}
          initial={current.name}
          action={t.save}
          onClose={() => setSheet(null)}
          onSubmit={(name) => {
            void renameList(hid, current.id, name);
            setSheet(null);
          }}
          extra={
            <button
              className="btn danger block"
              onClick={() => {
                if (lists.length <= 1) return alert(t.cantDeleteLast);
                if (!confirm(t.deleteListConfirm(current.name))) return;
                void deleteList(hid, current.id);
                setListId(null);
                setSheet(null);
              }}
            >
              {t.deleteList}
            </button>
          }
        />
      )}
      {sheet?.kind === 'install' && (
        <InstallSheet platform={installer.platform} onClose={() => setSheet(null)} />
      )}
      {sheet?.kind === 'settings' && <SettingsSheet uid={uid} household={household} onClose={() => setSheet(null)} />}
    </div>
  );
}

// ---------------------------------------------------------------------------------
function AddBar({
  items,
  history,
  onAdd,
}: {
  items: Item[];
  history: Map<string, HistoryEntry>;
  onAdd: (name: string, category?: Category) => void;
}) {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const suggestions = useMemo(() => {
    const onList = new Set(items.map((i) => normalize(i.name)));
    const q = normalize(text);
    const all = [...history.values()].filter((h) => !onList.has(normalize(h.name)));
    if (!q) return all.sort((a, b) => b.count - a.count).slice(0, 8);
    return all
      .filter((h) => normalize(h.name).includes(q) && normalize(h.name) !== q)
      .sort((a, b) => {
        const as = normalize(a.name).startsWith(q) ? 1 : 0;
        const bs = normalize(b.name).startsWith(q) ? 1 : 0;
        return bs - as || b.count - a.count || a.name.localeCompare(b.name);
      })
      .slice(0, 6);
  }, [text, history, items]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = text.trim();
    if (!v) return;
    onAdd(v);
    setText('');
    inputRef.current?.focus();
  };

  return (
    <div className="addbar">
      <form onSubmit={submit}>
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          placeholder={t.addItem}
          enterKeyHint="done"
          autoCapitalize="sentences"
          maxLength={100}
          aria-label={t.addItem}
        />
        <button className="btn primary" disabled={!text.trim()} aria-label={t.add}>
          +
        </button>
      </form>
      {focused && suggestions.length > 0 && (
        <div className="suggestions">
          {suggestions.map((s) => (
            <button
              key={s.key}
              type="button"
              className="chip"
              onPointerDown={(e) => e.preventDefault() /* keep keyboard open */}
              onClick={() => {
                onAdd(s.name, s.category);
                setText('');
              }}
            >
              + {s.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------
function SheetFrame({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label={t.close}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ItemSheet({
  item,
  onClose,
  onSave,
  onDelete,
}: {
  item: Item;
  onClose: () => void;
  onSave: (name: string, cat: Category) => void;
  onDelete: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(item.name);
  const [cat, setCat] = useState<Category>(item.category);
  return (
    <SheetFrame title={t.editItem} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onSave(name, cat);
        }}
      >
        <label className="field">
          <span>{t.itemName}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
        </label>
        <div className="field">
          <span>{t.category}</span>
          <div className="cat-grid">
            {CATEGORIES.map((c) => (
              <button
                type="button"
                key={c}
                className={'chip' + (c === cat ? ' selected' : '')}
                aria-pressed={c === cat}
                onClick={() => setCat(c)}
              >
                {t.cat[c]}
              </button>
            ))}
          </div>
        </div>
        <button className="btn primary block" disabled={!name.trim()}>
          {t.save}
        </button>
        <button type="button" className="btn ghost block" onClick={onDelete}>
          {t.deleteItem}
        </button>
      </form>
    </SheetFrame>
  );
}

function NameSheet({
  title,
  initial,
  action,
  onClose,
  onSubmit,
  extra,
}: {
  title: string;
  initial: string;
  action: string;
  onClose: () => void;
  onSubmit: (name: string) => void;
  extra?: ReactNode;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(initial);
  return (
    <SheetFrame title={title} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onSubmit(name.trim());
        }}
      >
        <label className="field">
          <span>{t.listName}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus />
        </label>
        <button className="btn primary block" disabled={!name.trim()}>
          {action}
        </button>
      </form>
      {extra}
    </SheetFrame>
  );
}

function SettingsSheet({ uid, household, onClose }: { uid: string; household: Household; onClose: () => void }) {
  const { t, lang, setLang } = useI18n();
  const [name, setName] = useState(household.names[uid] ?? '');
  const [copied, setCopied] = useState(false);
  const code = formatCode(household.id);
  const link = `${location.origin}/?join=${household.id}`;

  const share = async () => {
    const text = t.shareMessage(link, code);
    if (navigator.share) {
      try {
        await navigator.share({ title: t.appName, text });
        return;
      } catch {
        /* cancelled → fall through to copy */
      }
    }
    await navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <SheetFrame title={t.settings} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const n = name.trim();
          if (n && n !== household.names[uid]) {
            store.set(NAME_KEY, n);
            void renameMe(household.id, uid, n);
          }
        }}
      >
        <label className="field">
          <span>{t.yourName}</span>
          <div className="row">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
            <button className="btn" disabled={!name.trim() || name.trim() === household.names[uid]}>
              {t.save}
            </button>
          </div>
        </label>
      </form>

      <div className="field">
        <span>{t.household}</span>
        <p className="muted small">{t.inviteText}</p>
        <div className="code">{code}</div>
        <button className="btn primary block" onClick={share}>
          {copied ? t.copied : t.share}
        </button>
      </div>

      <div className="field">
        <span>{t.members}</span>
        <p>{household.members.map((m) => household.names[m] ?? '?').join(', ')}</p>
      </div>

      <div className="field">
        <span>{t.language}</span>
        <LangToggle lang={lang} setLang={setLang} />
      </div>

      <p className="muted small">{t.installHint}</p>

      <button
        className="btn danger ghost block"
        onClick={() => {
          if (confirm(t.leaveConfirm)) void leaveHousehold(household.id, uid);
        }}
      >
        {t.leave}
      </button>
    </SheetFrame>
  );
}

function InstallSheet({ platform, onClose }: { platform: string; onClose: () => void }) {
  const { t } = useI18n();
  const ios = platform === 'ios';
  return (
    <SheetFrame title={ios ? t.iosTitle : t.androidTitle} onClose={onClose}>
      <ol className="steps">
        {(ios ? t.iosSteps : t.androidSteps).map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {ios && <p className="muted small">{t.iosNote}</p>}
      <button className="btn primary block" onClick={onClose}>
        {t.gotIt}
      </button>
    </SheetFrame>
  );
}

function LangToggle({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  return (
    <div className="segmented" role="group">
      {(['da', 'en'] as const).map((l) => (
        <button key={l} className={l === lang ? 'selected' : ''} aria-pressed={l === lang} onClick={() => setLang(l)}>
          {l === 'da' ? 'Dansk' : 'English'}
        </button>
      ))}
    </div>
  );
}

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    addEventListener('online', on);
    addEventListener('offline', off);
    return () => {
      removeEventListener('online', on);
      removeEventListener('offline', off);
    };
  }, []);
  return online;
}

function GearIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
