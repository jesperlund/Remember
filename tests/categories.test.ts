import { describe, expect, it } from 'vitest';
import { guessCategory } from '../src/categories';

const cases: [string, string][] = [
  ['Mælk', 'dairy'],
  ['Letmælk', 'dairy'],
  ['Kokosmælk', 'pantry'],
  ['Rugbrød', 'bakery'],
  ['hakket oksekød', 'meat'],
  ['Skiveost', 'dairy'],
  ['Æg', 'dairy'],
  ['Eggs', 'dairy'],
  ['Æbler', 'produce'],
  ['Pålæg', 'meat'],
  ['Rødkål', 'produce'],
  ['Rødløg', 'produce'],
  ['Toiletpapir', 'household'],
  ['Toilet paper', 'household'],
  ['Shampoo', 'personal'],
  ['Bananas', 'produce'],
  ['Ris', 'pantry'],
  ['Vaniljeis', 'frozen'],
  ['Mandler', 'snacks'],
  ['Kaffe', 'pantry'],
  ['Danskvand', 'drinks'],
  ['Bleer', 'baby'],
  ['Kattemad', 'pets'],
  ['Ice cream', 'frozen'],
  ['Steak', 'meat'],
  ['Hvedemel', 'pantry'],
  ['Gaveindpakning', 'other'],
];

describe('guessCategory', () => {
  it.each(cases)('%s → %s', (name, cat) => {
    expect(guessCategory(name)).toBe(cat);
  });
});
