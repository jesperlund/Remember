import { createContext, useContext } from 'react';
import type { Category } from './categories';

export type Lang = 'da' | 'en';

const en = {
  appName: 'Remember',
  loading: 'Loading…',
  welcomeTitle: 'Shared grocery lists',
  welcomeText: 'Make lists together. Anything one of you adds shows up on the other phone right away.',
  yourName: 'Your name',
  yourNamePlaceholder: 'e.g. Jesper',
  createHousehold: 'Start a new household',
  or: 'or',
  joinCode: 'Household code',
  joinCodePlaceholder: 'XXXXX-XXXXX',
  join: 'Join',
  joinFailed: "That code didn't work. Check it and try again.",
  genericError: 'Something went wrong. Check your connection and try again.',
  nameRequired: 'Enter your name first.',
  addItem: 'Add an item…',
  add: 'Add',
  emptyList: 'Nothing on the list. 🎉',
  emptyListHint: 'Add something above. Tap the circle when it is in the basket.',
  checked: (name: string) => `“${name}” checked off`,
  undo: 'Undo',
  alreadyOnList: (name: string) => `“${name}” is already on the list`,
  newList: 'New list',
  listName: 'List name',
  defaultListName: 'Groceries',
  create: 'Create',
  cancel: 'Cancel',
  save: 'Save',
  delete: 'Delete',
  rename: 'Rename',
  settings: 'Settings',
  listSettings: 'List',
  deleteList: 'Delete this list',
  deleteListConfirm: (name: string) => `Delete “${name}” and everything on it?`,
  cantDeleteLast: 'You need at least one list.',
  editItem: 'Edit item',
  itemName: 'Name',
  category: 'Aisle',
  deleteItem: 'Remove from list',
  household: 'Household',
  inviteText: 'Share this code (or link) with your partner so they can join:',
  share: 'Share invite',
  copied: 'Copied!',
  copy: 'Copy',
  shareMessage: (url: string, code: string) =>
    `Join our grocery list in Remember: ${url}\n(code: ${code})`,
  members: 'Members',
  language: 'Language',
  leave: 'Leave household',
  leaveConfirm: 'Leave this household? You can rejoin later with the code.',
  offline: 'Offline – changes will sync when you are back online',
  installHint: 'Tip: add this app to your home screen. iPhone: Share → “Add to Home Screen”. Android: ⋮ → “Install app”.',
  installApp: 'Install app',
  addToHome: 'Add to Home Screen',
  notNow: 'Not now',
  iosTitle: 'Add to Home Screen',
  iosSteps: [
    'Tap the Share button (the square with an arrow) at the bottom of Safari.',
    'Scroll down and tap “Add to Home Screen”.',
    'Tap “Add” in the top right corner.',
  ],
  iosNote: 'Not seeing it? Open this page in Safari first.',
  androidTitle: 'Install app',
  androidSteps: [
    'Tap the ⋮ menu in the top right corner of Chrome.',
    'Tap “Install app” (or “Add to Home screen”).',
    'Tap “Install”.',
  ],
  gotIt: 'Got it',
  close: 'Close',
  cat: {
    produce: 'Fruit & vegetables',
    bakery: 'Bakery',
    meat: 'Meat & fish',
    dairy: 'Dairy & eggs',
    frozen: 'Frozen',
    pantry: 'Pantry',
    snacks: 'Snacks & sweets',
    drinks: 'Drinks',
    household: 'Household',
    personal: 'Personal care',
    baby: 'Baby',
    pets: 'Pets',
    other: 'Other',
  } satisfies Record<Category, string>,
};

export type Strings = typeof en;

const da: Strings = {
  appName: 'Remember',
  loading: 'Indlæser…',
  welcomeTitle: 'Fælles indkøbslister',
  welcomeText: 'Lav lister sammen. Det, den ene tilføjer, dukker op på den andens telefon med det samme.',
  yourName: 'Dit navn',
  yourNamePlaceholder: 'f.eks. Jesper',
  createHousehold: 'Opret en ny husstand',
  or: 'eller',
  joinCode: 'Husstandskode',
  joinCodePlaceholder: 'XXXXX-XXXXX',
  join: 'Tilslut',
  joinFailed: 'Koden virkede ikke. Tjek den og prøv igen.',
  genericError: 'Noget gik galt. Tjek forbindelsen og prøv igen.',
  nameRequired: 'Skriv dit navn først.',
  addItem: 'Tilføj en vare…',
  add: 'Tilføj',
  emptyList: 'Listen er tom. 🎉',
  emptyListHint: 'Tilføj noget ovenfor. Tryk på cirklen, når varen er i kurven.',
  checked: (name) => `„${name}“ er krydset af`,
  undo: 'Fortryd',
  alreadyOnList: (name) => `„${name}“ står allerede på listen`,
  newList: 'Ny liste',
  listName: 'Listens navn',
  defaultListName: 'Indkøb',
  create: 'Opret',
  cancel: 'Annuller',
  save: 'Gem',
  delete: 'Slet',
  rename: 'Omdøb',
  settings: 'Indstillinger',
  listSettings: 'Liste',
  deleteList: 'Slet denne liste',
  deleteListConfirm: (name) => `Slet „${name}“ og alt på den?`,
  cantDeleteLast: 'I skal have mindst én liste.',
  editItem: 'Rediger vare',
  itemName: 'Navn',
  category: 'Afdeling',
  deleteItem: 'Fjern fra listen',
  household: 'Husstand',
  inviteText: 'Del koden eller linket med din partner for at invitere:',
  share: 'Del invitation',
  copied: 'Kopieret!',
  copy: 'Kopier',
  shareMessage: (url, code) => `Bliv en del af vores indkøbsliste i Remember: ${url}\n(kode: ${code})`,
  members: 'Medlemmer',
  language: 'Sprog',
  leave: 'Forlad husstanden',
  leaveConfirm: 'Forlad husstanden? Du kan tilslutte dig igen med koden.',
  offline: 'Offline – ændringer synkroniseres, når du er online igen',
  installHint: 'Tip: Føj appen til hjemmeskærmen. iPhone: Del → „Føj til hjemmeskærm“. Android: ⋮ → „Installer app“.',
  installApp: 'Installer app',
  addToHome: 'Føj til hjemmeskærm',
  notNow: 'Ikke nu',
  iosTitle: 'Føj til hjemmeskærm',
  iosSteps: [
    'Tryk på Del-knappen (firkanten med en pil) nederst i Safari.',
    'Rul ned og tryk på „Føj til hjemmeskærm“.',
    'Tryk på „Tilføj“ øverst til højre.',
  ],
  iosNote: 'Kan du ikke se den? Åbn siden i Safari først.',
  androidTitle: 'Installer app',
  androidSteps: [
    'Tryk på ⋮-menuen øverst til højre i Chrome.',
    'Tryk på „Installer app“ (eller „Føj til startskærm“).',
    'Tryk på „Installer“.',
  ],
  gotIt: 'Forstået',
  close: 'Luk',
  cat: {
    produce: 'Frugt & grønt',
    bakery: 'Brød & bageri',
    meat: 'Kød & fisk',
    dairy: 'Mejeri & æg',
    frozen: 'Frost',
    pantry: 'Kolonial',
    snacks: 'Snacks & slik',
    drinks: 'Drikkevarer',
    household: 'Husholdning',
    personal: 'Personlig pleje',
    baby: 'Baby',
    pets: 'Kæledyr',
    other: 'Andet',
  },
};

export const STRINGS: Record<Lang, Strings> = { en, da };

const LANG_KEY = 'remember.lang';

export function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'da' || saved === 'en') return saved;
  } catch {
    /* storage unavailable */
  }
  const nav = (navigator.languages?.[0] ?? navigator.language ?? 'en').toLowerCase();
  return nav.startsWith('da') || nav.startsWith('nb') || nav.startsWith('no') ? 'da' : 'en';
}

export function saveLang(lang: Lang) {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* ignore */
  }
}

export const I18nContext = createContext<{ t: Strings; lang: Lang; setLang: (l: Lang) => void }>({
  t: en,
  lang: 'en',
  setLang: () => {},
});

export const useI18n = () => useContext(I18nContext);
