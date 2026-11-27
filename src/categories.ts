// Store aisles, in the order you typically walk through a supermarket.
export const CATEGORIES = [
  'produce',
  'bakery',
  'meat',
  'dairy',
  'frozen',
  'pantry',
  'snacks',
  'drinks',
  'household',
  'personal',
  'baby',
  'pets',
  'other',
] as const;

export type Category = (typeof CATEGORIES)[number];

export function isCategory(v: unknown): v is Category {
  return typeof v === 'string' && (CATEGORIES as readonly string[]).includes(v);
}

// Keywords in Danish and English. Matching is substring based so Danish
// compound words work ("rugbrød" → "brød", "hakket oksekød" → "kød").
// When several keywords match, the longest one wins ("kokosmælk" beats "mælk").
const KEYWORDS: Record<Exclude<Category, 'other'>, string[]> = {
  produce: [
    'æble', 'pære', 'banan', 'appelsin', 'citron', 'lime', 'drue', 'jordbær', 'hindbær', 'blåbær',
    'melon', 'ananas', 'mango', 'kiwi', 'avocado', 'tomat', 'agurk', 'salat', 'spinat', 'kål',
    'broccoli', 'blomkål', 'gulerod', 'gulerød', 'kartof', 'løg', 'hvidløg', 'porre', 'peberfrugt',
    'squash', 'aubergine', 'champignon', 'svampe', 'selleri', 'rødbede', 'pastinak', 'majs', 'ærter',
    'bønnespire', 'ingefær', 'chili', 'krydderurt', 'persille', 'basilikum', 'dild', 'purløg',
    'koriander', 'frugt', 'grønt', 'grøntsag', 'rucola', 'radise', 'fennikel', 'asparges',
    'apple', 'pear', 'banana', 'orange', 'lemon', 'grape', 'strawberr', 'raspberr', 'blueberr',
    'pineapple', 'tomato', 'cucumber', 'lettuce', 'spinach', 'cabbage', 'cauliflower', 'carrot',
    'potato', 'onion', 'garlic', 'leek', 'pepper', 'zucchini', 'eggplant', 'mushroom', 'celery',
    'beetroot', 'corn', 'ginger', 'parsley', 'basil', 'dill', 'herbs', 'fruit', 'veg', 'kale',
    'arugula', 'radish', 'asparagus', 'sweet potato', 'berries',
  ],
  bakery: [
    'brød', 'rugbrød', 'franskbrød', 'bolle', 'rundstykke', 'boller', 'croissant', 'wienerbrød',
    'kage', 'tortilla', 'pita', 'baguette', 'knækbrød', 'toast', 'burgerbolle', 'pølsebrød',
    'bread', 'bun', 'roll', 'bagel', 'muffin', 'cake', 'wrap', 'crispbread', 'sourdough', 'surdej',
  ],
  meat: [
    'kød', 'oksekød', 'svinekød', 'kylling', 'kalkun', 'and', 'lam', 'bøf', 'hakket', 'fars',
    'pølse', 'bacon', 'skinke', 'leverpostej', 'pålæg', 'salami', 'rullepølse', 'frikadelle',
    'medister', 'mørbrad', 'koteletter', 'flæsk', 'fisk', 'laks', 'torsk', 'rejer', 'tun', 'sild',
    'makrel', 'rødspætte', 'kammusling', 'beef', 'pork', 'chicken', 'turkey', 'lamb', 'steak',
    'mince', 'sausage', 'ham', 'meat', 'fish', 'salmon', 'cod', 'shrimp', 'prawn',
    'tuna', 'herring', 'mackerel', 'liver pâté',
  ],
  dairy: [
    'mælk', 'letmælk', 'minimælk', 'sødmælk', 'skummetmælk', 'fløde', 'piskefløde', 'creme fraiche',
    'yoghurt', 'skyr', 'ymer', 'kærnemælk', 'smør', 'margarine', 'ost', 'mozzarella', 'parmesan',
    'feta', 'hytteost', 'flødeost', 'æg', 'kvark', 'milk', 'cream', 'yogurt', 'butter', 'cheese',
    'egg', 'eggs', 'cottage', 'sour cream', 'cream cheese',
  ],
  frozen: [
    'frost', 'frossen', 'frosne', 'is', 'flødeis', 'vaniljeis', 'pizza', 'frozen', 'ice cream', 'fries',
    'pommes frites', 'ærter frost',
  ],
  pantry: [
    'pasta', 'spaghetti', 'makaroni', 'ris', 'nudler', 'mel', 'hvedemel', 'sukker', 'salt', 'peber',
    'krydderi', 'olie', 'olivenolie', 'eddike', 'ketchup', 'sennep', 'mayonnaise', 'remoulade',
    'dåse', 'hakkede tomater', 'tomatpuré', 'bønner', 'kikærter', 'linser', 'havregryn', 'müsli',
    'cornflakes', 'morgenmad', 'honning', 'syltetøj', 'marmelade', 'nutella', 'peanutbutter',
    'jordnøddesmør', 'bouillon', 'gær', 'bagepulver', 'kakao', 'kaffe', 'te', 'teposer',
    'kokosmælk', 'sauce', 'soja', 'pesto', 'rice', 'noodle', 'flour', 'sugar', 'oil', 'vinegar',
    'mustard', 'mayo', 'canned', 'beans', 'chickpea', 'lentil', 'oats', 'oatmeal', 'cereal',
    'granola', 'honey', 'jam', 'peanut butter', 'stock', 'yeast', 'baking', 'cocoa', 'coffee', 'tea',
    'coconut milk', 'soy', 'spice', 'tortilla chips', 'taco',
  ],
  snacks: [
    'chips', 'slik', 'chokolade', 'kiks', 'småkager', 'nødder', 'mandler', 'popcorn', 'lakrids',
    'vingummi', 'snack', 'candy', 'chocolate', 'cookie', 'biscuit', 'nuts', 'almond', 'crackers',
    'pretzel',
  ],
  drinks: [
    'vand', 'danskvand', 'sodavand', 'cola', 'juice', 'saft', 'øl', 'vin', 'rødvin', 'hvidvin',
    'cider', 'smoothie', 'energidrik', 'water', 'soda', 'beer', 'wine', 'lemonade', 'drink',
  ],
  household: [
    'toiletpapir', 'køkkenrulle', 'opvask', 'opvaskemiddel', 'vaskemiddel', 'skyllemiddel',
    'rengøring', 'affaldspose', 'skraldepose', 'poser', 'staniol', 'bagepapir', 'husholdningsfilm',
    'fryseposer', 'klud', 'batteri', 'stearinlys', 'servietter', 'tændstikker',
    'toilet paper', 'toilet roll', 'paper towel', 'dish soap', 'dishwasher', 'detergent', 'laundry', 'fabric softener',
    'cleaner', 'cleaning', 'trash bag', 'bin bag', 'foil', 'baking paper', 'cling film', 'sponge',
    'battery', 'batteries', 'candle', 'napkin',
  ],
  personal: [
    'tandpasta', 'tandbørste', 'shampoo', 'balsam', 'sæbe', 'håndsæbe', 'deodorant', 'deo',
    'barberblade', 'bind', 'tampon', 'vatpinde', 'creme', 'solcreme', 'plaster', 'panodil',
    'medicin', 'vitamin', 'toothpaste', 'toothbrush', 'conditioner', 'soap', 'razor', 'pads',
    'cotton', 'lotion', 'sunscreen', 'band-aid', 'painkiller', 'medicine', 'floss', 'tandtråd',
  ],
  baby: [
    'ble', 'bleer', 'vådservietter', 'babymad', 'modermælkserstatning', 'grød baby', 'diaper',
    'nappies', 'wipes', 'baby food', 'formula',
  ],
  pets: ['kattemad', 'hundemad', 'kattegrus', 'foder', 'cat food', 'dog food', 'cat litter', 'pet'],
};

// Pre-flatten to [keyword, category], longest keyword first.
const INDEX: [string, Category][] = (Object.entries(KEYWORDS) as [Category, string[]][])
  .flatMap(([cat, words]) => words.map((w) => [w, cat] as [string, Category]))
  .sort((a, b) => b[0].length - a[0].length);

export function normalize(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Guess which aisle an item belongs in. Returns 'other' when unsure. */
// Short keywords (≤3 letters) normally match a whole word OR the end of a
// Danish compound ("skiveost" → "ost", "rødkål" → "kål"). These must match
// a whole word only, because they hide inside unrelated words
// ("ble" in "æble", "oil" in "toilet", "ham" in "shampoo").
const WHOLE_WORD_ONLY = new Set([
  'is', 'te', 'and', 'ham', 'bun', 'oil', 'pet', 'deo', 'ble', 'tun', 'lam', 'tea', 'jam', 'ris',
  'egg', 'veg', 'æg',
]);

/** Guess which aisle an item belongs in. Returns 'other' when unsure. */
export function guessCategory(name: string): Category {
  const n = normalize(name);
  const words = n.split(/[\s,.\-/]+/).filter(Boolean);
  for (const [kw, cat] of INDEX) {
    if (kw.length > 3) {
      if (n.includes(kw)) return cat;
    } else if (WHOLE_WORD_ONLY.has(kw)) {
      if (words.includes(kw)) return cat;
    } else if (words.some((w) => w === kw || w.endsWith(kw))) {
      return cat;
    }
  }
  return 'other';
}
