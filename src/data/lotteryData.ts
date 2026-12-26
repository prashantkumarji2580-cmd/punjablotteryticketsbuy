import {
  TRANSLATIONS,
  type Language,
  type PrizeRankKey,
  type PrizeUnitKey,
} from '../i18n/translations';

export type TicketPrice = 50 | 100 | 200 | 500;

export interface SliderItem {
  id: string;
  language: Language;
  imageSrc: string;
  imageAlt: string;
}

export interface PrizeTier {
  rankKey: PrizeRankKey;
  amountValue?: string;
  amountUnit?: PrizeUnitKey;
  isFirstPrize?: boolean;
  isGoldCoin?: boolean;
}

export interface TicketPrizeCard {
  price: TicketPrice;
  prizes: PrizeTier[];
}

export interface TicketItem {
  id: string;
  code: string;
  letter: string;
  price: TicketPrice;
}

export interface TicketCategory {
  price: TicketPrice;
  heading: string;
  tickets: TicketItem[];
}

export interface SelectedTicket {
  id: string;
  code: string;
  price: TicketPrice;
}

export const GOLD_COIN_IMAGE_SRC =
  '/src/assets/images/gold_coin_24k_1798178458523.jpg';

export const PAYMENT_QR_PLACEHOLDER_SRC = '/payment-qr-placeholder.svg';

export const SLIDER_ITEMS: SliderItem[] = [
  {
    id: 'punjab-lottery-english',
    language: 'en',
    imageSrc:
      '/assets/aistudio/Punjab_Lottery_Morning_Draw_Poster_063c1365.png',
    imageAlt:
      'Punjab Lottery Tickets Buy Your Lottery Tickets Online — ₹50, ₹100, ₹200, ₹500 Tickets and Everyday Morning 11:00 AM Lottery Draw',
  },
  {
    id: 'punjab-lottery-hindi',
    language: 'hi',
    imageSrc: '/assets/aistudio/______________________________5cb7e189.png',
    imageAlt:
      'पंजाब राज्य लॉटरी टिकट — अपना लॉटरी टिकट ऑनलाइन खरीदें, प्रतिदिन सुबह 11:00 बजे लॉटरी ड्रा',
  },
  {
    id: 'punjab-lottery-punjabi',
    language: 'pa',
    imageSrc:
      '/assets/aistudio/________________________________a14c96ff.png',
    imageAlt:
      'ਪੰਜਾਬ ਰਾਜ ਲਾਟਰੀ ਟਿਕਟਾਂ — ਆਪਣੀ ਲਾਟਰੀ ਟਿਕਟ ਆਨਲਾਈਨ ਖਰੀਦੋ, ਹਰ ਰੋਜ਼ ਸਵੇਰੇ 11:00 ਵਜੇ ਲਾਟਰੀ ਡਰਾਅ',
  },
];

export const PRIZE_CARDS: TicketPrizeCard[] = [
  {
    price: 50,
    prizes: [
      { rankKey: 'first', amountValue: '1.5', amountUnit: 'crore', isFirstPrize: true },
      { rankKey: 'second', amountValue: '80', amountUnit: 'lakh' },
      { rankKey: 'third', amountValue: '50', amountUnit: 'lakh' },
      { rankKey: 'fourth', amountValue: '30', amountUnit: 'lakh' },
      { rankKey: 'fifth', amountValue: '20', amountUnit: 'lakh' },
      { rankKey: 'sixth', amountValue: '10', amountUnit: 'lakh' },
      { rankKey: 'seventh', isGoldCoin: true },
    ],
  },
  {
    price: 100,
    prizes: [
      { rankKey: 'first', amountValue: '7', amountUnit: 'crore', isFirstPrize: true },
      { rankKey: 'second', amountValue: '1', amountUnit: 'crore' },
      { rankKey: 'third', amountValue: '80', amountUnit: 'lakh' },
      { rankKey: 'fourth', amountValue: '50', amountUnit: 'lakh' },
      { rankKey: 'fifth', amountValue: '25', amountUnit: 'lakh' },
      { rankKey: 'sixth', amountValue: '10', amountUnit: 'lakh' },
      { rankKey: 'seventh', isGoldCoin: true },
    ],
  },
  {
    price: 200,
    prizes: [
      { rankKey: 'first', amountValue: '9', amountUnit: 'crore', isFirstPrize: true },
      { rankKey: 'second', amountValue: '3', amountUnit: 'crore' },
      { rankKey: 'third', amountValue: '1', amountUnit: 'crore' },
      { rankKey: 'fourth', amountValue: '50', amountUnit: 'lakh' },
      { rankKey: 'fifth', amountValue: '20', amountUnit: 'lakh' },
      { rankKey: 'sixth', amountValue: '10', amountUnit: 'lakh' },
      { rankKey: 'seventh', isGoldCoin: true },
    ],
  },
  {
    price: 500,
    prizes: [
      { rankKey: 'first', amountValue: '12', amountUnit: 'crore', isFirstPrize: true },
      { rankKey: 'second', amountValue: '6', amountUnit: 'crore' },
      { rankKey: 'third', amountValue: '1', amountUnit: 'crore' },
      { rankKey: 'fourth', amountValue: '50', amountUnit: 'lakh' },
      { rankKey: 'fifth', amountValue: '25', amountUnit: 'lakh' },
      { rankKey: 'sixth', amountValue: '10', amountUnit: 'lakh' },
      { rankKey: 'seventh', isGoldCoin: true },
    ],
  },
];

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const CATEGORY_ORDER: TicketPrice[] = [50, 100, 200, 500];

const TICKETS_PER_CATEGORY = 52;
const TOTAL_TICKETS_PER_SET = CATEGORY_ORDER.length * TICKETS_PER_CATEGORY; // 208
const TOTAL_FOUR_DIGIT_COMBINATIONS = 10000; // 0000 through 9999
export const SUFFIX_HISTORY_STORAGE_KEY = 'punjab_lottery_used_suffixes_v1';

interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface SuffixHistoryRecord {
  version: 1;
  cycle: number;
  usedSuffixes: string[];
}

function formatFourDigitSuffix(value: number): string {
  return String(value).padStart(4, '0');
}

function randomIntBelow(maxExclusive: number): number {
  if (maxExclusive <= 1) {
    return 0;
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const maxUint32 = 0xffffffff;
    const limit = maxUint32 - ((maxUint32 + 1) % maxExclusive);
    const buf = new Uint32Array(1);
    let candidate = 0;
    do {
      crypto.getRandomValues(buf);
      candidate = buf[0];
    } while (candidate > limit);
    return candidate % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomIntBelow(i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function pickRandomDistinct(pool: string[], count: number): string[] {
  if (count <= 0) {
    return [];
  }
  if (count >= pool.length) {
    return shuffleArray(pool);
  }
  // Partial Fisher-Yates shuffle for unbiased random selection without duplicates
  const working = pool.slice();
  const picked: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const j = i + randomIntBelow(working.length - i);
    const chosen = working[j];
    working[j] = working[i];
    working[i] = chosen;
    picked.push(chosen);
  }
  return picked;
}

function getBrowserLocalStorage(): StorageAdapter | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readSuffixHistory(storage: StorageAdapter | null): {
  cycle: number;
  usedSet: Set<string>;
} {
  if (!storage) {
    return { cycle: 1, usedSet: new Set<string>() };
  }

  try {
    const raw = storage.getItem(SUFFIX_HISTORY_STORAGE_KEY);
    if (!raw) {
      return { cycle: 1, usedSet: new Set<string>() };
    }

    const parsed = JSON.parse(raw) as Partial<SuffixHistoryRecord> | unknown;
    if (!parsed || typeof parsed !== 'object') {
      return { cycle: 1, usedSet: new Set<string>() };
    }

    const record = parsed as Partial<SuffixHistoryRecord>;
    const cycle =
      typeof record.cycle === 'number' &&
      Number.isInteger(record.cycle) &&
      record.cycle >= 1
        ? record.cycle
        : 1;

    const usedSet = new Set<string>();
    const suffixPattern = /^\d{4}$/;
    if (Array.isArray(record.usedSuffixes)) {
      for (const entry of record.usedSuffixes) {
        if (typeof entry === 'string' && suffixPattern.test(entry)) {
          usedSet.add(entry);
        }
      }
    }

    return { cycle, usedSet };
  } catch {
    return { cycle: 1, usedSet: new Set<string>() };
  }
}

function saveSuffixHistory(
  storage: StorageAdapter | null,
  cycle: number,
  usedSet: Set<string>,
): void {
  if (!storage) {
    return;
  }

  try {
    const payload: SuffixHistoryRecord = {
      version: 1,
      cycle,
      usedSuffixes: Array.from(usedSet),
    };
    storage.setItem(SUFFIX_HISTORY_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Gracefully ignore storage quota or privacy-mode write restrictions
  }
}

function buildUnusedSuffixPool(excluded: Set<string>): string[] {
  const unused: string[] = [];
  for (let n = 0; n < TOTAL_FOUR_DIGIT_COMBINATIONS; n += 1) {
    const suffix = formatFourDigitSuffix(n);
    if (!excluded.has(suffix)) {
      unused.push(suffix);
    }
  }
  return unused;
}

/**
 * Generates a fresh set of 208 lottery tickets (52 per category, 2 per A–Z)
 * with strictly unique 4-digit suffixes across all 4 categories, persisting
 * used 4-digit history in browser localStorage and carrying forward remaining
 * suffixes seamlessly across each 10,000-number cycle boundary.
 */
export function generateDynamicTicketCategories(
  storage: StorageAdapter | null = getBrowserLocalStorage(),
): TicketCategory[] {
  const { cycle: currentCycle, usedSet } = readSuffixHistory(storage);
  const unusedInCurrentCycle = buildUnusedSuffixPool(usedSet);

  let batchSuffixes: string[];
  let nextCycle = currentCycle;
  let nextUsedSet: Set<string>;

  if (unusedInCurrentCycle.length >= TOTAL_TICKETS_PER_SET) {
    // Current cycle still has enough unused 4-digit suffixes for a full 208-ticket batch
    batchSuffixes = pickRandomDistinct(
      unusedInCurrentCycle,
      TOTAL_TICKETS_PER_SET,
    );
    nextUsedSet = new Set(usedSet);
    for (const suffix of batchSuffixes) {
      nextUsedSet.add(suffix);
    }

    // If this batch exhausted the exact 10,000th suffix, start a clean cycle for the next load
    if (nextUsedSet.size >= TOTAL_FOUR_DIGIT_COMBINATIONS) {
      nextCycle = currentCycle + 1;
      nextUsedSet = new Set<string>();
    }
  } else {
    // Carry forward ALL remaining unused suffixes from the finishing cycle (never discard or restart early)
    const carryForward = shuffleArray(unusedInCurrentCycle);
    const carryForwardSet = new Set(carryForward);
    const neededFromNewCycle = TOTAL_TICKETS_PER_SET - carryForward.length;

    // Cycle is now completely finished (all 10,000 numbers used); restart a fresh cycle
    nextCycle = currentCycle + 1;

    // Draw the remainder from the new cycle while excluding carryForward to guarantee 208 distinct suffixes in this batch
    const freshCyclePool = buildUnusedSuffixPool(carryForwardSet);
    const freshCycleDraw = pickRandomDistinct(
      freshCyclePool,
      neededFromNewCycle,
    );

    batchSuffixes = shuffleArray([...carryForward, ...freshCycleDraw]);

    // Persist the newly drawn batch in the new cycle so the very next refresh never repeats any suffix shown here
    nextUsedSet = new Set<string>(batchSuffixes);
  }

  saveSuffixHistory(storage, nextCycle, nextUsedSet);

  let suffixCursor = 0;
  const categories: TicketCategory[] = CATEGORY_ORDER.map((price) => {
    const firstSeries: TicketItem[] = [];
    const secondSeries: TicketItem[] = [];

    for (const letter of ALPHABET) {
      const suffix = batchSuffixes[suffixCursor++];
      const code = `${letter}${suffix}`;
      firstSeries.push({
        id: `${price}-${code}`,
        code,
        letter,
        price,
      });
    }

    for (const letter of ALPHABET) {
      const suffix = batchSuffixes[suffixCursor++];
      const code = `${letter}${suffix}`;
      secondSeries.push({
        id: `${price}-${code}`,
        code,
        letter,
        price,
      });
    }

    return {
      price,
      heading: `₹${price} Tickets Number`,
      tickets: [...firstSeries, ...secondSeries],
    };
  });

  validateTicketCategories(categories);
  return categories;
}

export function validateTicketCategories(categories: TicketCategory[]): void {
  const seenCodes = new Set<string>();
  const seenSuffixes = new Set<string>();
  const codePattern = /^[A-Z]\d{4}$/;

  if (categories.length !== CATEGORY_ORDER.length) {
    throw new Error(`Expected 4 ticket categories, got ${categories.length}`);
  }

  for (const category of categories) {
    if (category.tickets.length !== TICKETS_PER_CATEGORY) {
      throw new Error(
        `Category ₹${category.price} expected 52 tickets, got ${category.tickets.length}`,
      );
    }

    const letterCounts = new Map<string, number>();

    for (const ticket of category.tickets) {
      if (!codePattern.test(ticket.code)) {
        throw new Error(`Invalid ticket code format: ${ticket.code}`);
      }
      if (ticket.code[0] !== ticket.letter) {
        throw new Error(
          `Ticket letter mismatch: expected ${ticket.letter}, got ${ticket.code}`,
        );
      }

      const suffix = ticket.code.slice(1);
      if (seenCodes.has(ticket.code)) {
        throw new Error(`Duplicate ticket code detected: ${ticket.code}`);
      }
      if (seenSuffixes.has(suffix)) {
        throw new Error(
          `Duplicate 4-digit suffix detected across categories: ${suffix} (${ticket.code})`,
        );
      }

      seenCodes.add(ticket.code);
      seenSuffixes.add(suffix);
      letterCounts.set(
        ticket.letter,
        (letterCounts.get(ticket.letter) ?? 0) + 1,
      );
    }

    for (const letter of ALPHABET) {
      if (letterCounts.get(letter) !== 2) {
        throw new Error(
          `Category ₹${category.price} letter ${letter} expected count 2, got ${letterCounts.get(letter) ?? 0}`,
        );
      }
    }
  }

  if (seenCodes.size !== TOTAL_TICKETS_PER_SET) {
    throw new Error(`Expected 208 unique tickets, got ${seenCodes.size}`);
  }
  if (seenSuffixes.size !== TOTAL_TICKETS_PER_SET) {
    throw new Error(
      `Expected 208 unique 4-digit suffixes, got ${seenSuffixes.size}`,
    );
  }
}

// Generated strictly once per browser page initialization; never regenerates on re-renders or language switches
export const TICKET_CATEGORIES: TicketCategory[] =
  generateDynamicTicketCategories();

export function calculateTotalAmount(
  selectedTickets: SelectedTicket[],
): number {
  return selectedTickets.reduce((total, ticket) => total + ticket.price, 0);
}

export function formatPriceSequence(selectedTickets: SelectedTicket[]): string {
  return selectedTickets.map((ticket) => `₹${ticket.price}`).join(' + ');
}

export function formatSelectedTicketsForClipboard(
  selectedTickets: SelectedTicket[],
  language: Language = 'en',
): string {
  if (selectedTickets.length === 0) {
    return '';
  }

  const copyText = TRANSLATIONS[language].clipboard;
  const sections: string[] = [];

  for (const price of CATEGORY_ORDER) {
    const numbersInCategory = selectedTickets
      .filter((ticket) => ticket.price === price)
      .map((ticket) => ticket.code);

    if (numbersInCategory.length > 0) {
      sections.push(
        `${copyText.categoryHeading(price)}\n\n${numbersInCategory.join(', ')}`,
      );
    }
  }

  const totalAmount = calculateTotalAmount(selectedTickets);
  sections.push(copyText.totalAmountLine(totalAmount));

  return sections.join('\n\n');
}
