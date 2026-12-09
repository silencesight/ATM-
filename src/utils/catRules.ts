import { AccessoryId, CatTypeId, MascotConfig, Student, SuitId } from '../types';

export type AccessorySlot = 'HEAD' | 'EYES' | 'COLLAR' | 'CHAIN' | 'HELD' | 'GROUND';

export interface CatBreedDef {
  id: CatTypeId;
  name: string;
  coatPrimary: string;
  coatSecondary: string;
  bellyColor: string;
  earInner: string;
  eyeColor: string;
  pattern: 'tabby' | 'solid' | 'calico' | 'siamese' | 'tuxedo' | 'fluffy';
}

export const CAT_BREEDS: CatBreedDef[] = [
  {
    id: 'orange_tabby',
    name: 'Orange Tabby',
    coatPrimary: '#f97316',
    coatSecondary: '#c2410c',
    bellyColor: '#ffedd5',
    earInner: '#fda4af',
    eyeColor: '#10b981',
    pattern: 'tabby',
  },
  {
    id: 'midnight_black',
    name: 'Midnight Black',
    coatPrimary: '#1e293b',
    coatSecondary: '#0f172a',
    bellyColor: '#334155',
    earInner: '#f472b6',
    eyeColor: '#facc15',
    pattern: 'solid',
  },
  {
    id: 'snow_white',
    name: 'Snow White',
    coatPrimary: '#f8fafc',
    coatSecondary: '#cbd5e1',
    bellyColor: '#ffffff',
    earInner: '#fbcfe8',
    eyeColor: '#38bdf8',
    pattern: 'solid',
  },
  {
    id: 'silver_grey',
    name: 'Silver Grey',
    coatPrimary: '#94a3b8',
    coatSecondary: '#475569',
    bellyColor: '#e2e8f0',
    earInner: '#fda4af',
    eyeColor: '#34d399',
    pattern: 'tabby',
  },
  {
    id: 'calico',
    name: 'Lucky Calico',
    coatPrimary: '#fffbeb',
    coatSecondary: '#ea580c',
    bellyColor: '#ffffff',
    earInner: '#fda4af',
    eyeColor: '#f59e0b',
    pattern: 'calico',
  },
  {
    id: 'siamese',
    name: 'Royal Siamese',
    coatPrimary: '#fef3c7',
    coatSecondary: '#451a03',
    bellyColor: '#fffbeb',
    earInner: '#d97706',
    eyeColor: '#0284c7',
    pattern: 'siamese',
  },
  {
    id: 'tuxedo',
    name: 'Gentle Tuxedo',
    coatPrimary: '#18181b',
    coatSecondary: '#09090b',
    bellyColor: '#fafafa',
    earInner: '#f472b6',
    eyeColor: '#a3e635',
    pattern: 'tuxedo',
  },
  {
    id: 'cream_persian',
    name: 'Cream Persian',
    coatPrimary: '#fde68a',
    coatSecondary: '#d97706',
    bellyColor: '#fef9c3',
    earInner: '#fbcfe8',
    eyeColor: '#818cf8',
    pattern: 'fluffy',
  },
];

export interface CatSuitDef {
  id: SuitId;
  name: string;
  emoji: string;
  blocksSlots: AccessorySlot[];
}

export const CAT_SUITS: CatSuitDef[] = [
  { id: 'hotdog', name: 'Hotdog Suit', emoji: '🌭', blocksSlots: ['HEAD'] },
  { id: 'ninja', name: 'Ninja Suit', emoji: '🥷', blocksSlots: ['HEAD', 'COLLAR'] },
  { id: 'hoodie', name: 'Street Hoodie', emoji: '🧥', blocksSlots: ['COLLAR'] },
  { id: 'tuxedo_suit', name: 'Gala Tuxedo', emoji: '🤵', blocksSlots: [] },
  { id: 'millionaire_suit', name: 'Millionaire Luxury Suit', emoji: '👑', blocksSlots: [] },
  { id: 'xmas_suit', name: 'Xmas Suit', emoji: '🎅', blocksSlots: [] },
  { id: 'crochet_sweater', name: 'Crochet Sweater', emoji: '🧶', blocksSlots: [] },
];

export interface CatAccessoryDef {
  id: AccessoryId;
  name: string;
  emoji: string;
  slot: AccessorySlot;
}

export const CAT_ACCESSORIES: CatAccessoryDef[] = [
  { id: 'xmas_hat', name: 'Xmas Hat', emoji: '🎅', slot: 'HEAD' },
  { id: 'flat_cap', name: 'Flat Cap', emoji: '🧢', slot: 'HEAD' },
  { id: 'beanie', name: 'Cozy Beanie', emoji: '🧶', slot: 'HEAD' },
  { id: 'sunglasses', name: 'Cool Sunglasses', emoji: '🕶️', slot: 'EYES' },
  { id: 'glasses', name: 'Scholar Glasses', emoji: '👓', slot: 'EYES' },
  { id: 'emerald_collar', name: 'Emerald Collar', emoji: '💚', slot: 'COLLAR' },
  { id: 'heart_collar', name: 'Heart Collar', emoji: '💖', slot: 'COLLAR' },
  { id: 'money_chain', name: 'Money Chain', emoji: '💲', slot: 'CHAIN' },
  { id: 'gold_chain', name: 'Gold Chain', emoji: '🥇', slot: 'CHAIN' },
  { id: 'silver_chain', name: 'Silver Chain', emoji: '🥈', slot: 'CHAIN' },
  { id: 'guitar', name: 'Acoustic Guitar', emoji: '🎸', slot: 'HELD' },
  { id: 'flute', name: 'Golden Flute', emoji: '🪈', slot: 'HELD' },
  { id: 'skateboard', name: 'Pro Skateboard', emoji: '🛹', slot: 'GROUND' },
];

export const MAX_CAT_ACCESSORIES = 3;

export const DEFAULT_MASCOT_CONFIG: MascotConfig = {
  catType: 'orange_tabby',
  accessories: ['sunglasses', 'gold_chain'],
  suit: 'millionaire_suit',
};

/**
 * Deterministic Top-4 Richest Student Ranking (Plain Wallet Balance).
 * Ties broken deterministically by student ID.
 */
export function getTop4RichestStudents(students: Student[]): Student[] {
  return students
    .filter((s) => s.cardStatus === 'active')
    .slice()
    .sort((a, b) => {
      if (b.currentBalance !== a.currentBalance) {
        return b.currentBalance - a.currentBalance;
      }
      return a.id.localeCompare(b.id);
    })
    .slice(0, 4);
}

export function getStudentWealthRankInfo(
  students: Student[],
  studentId: string
): {
  rank: number | null;
  isTop4: boolean;
  fourthPlaceBalance: number;
  amountNeededForTop4: number;
} {
  const sorted = students
    .filter((s) => s.cardStatus === 'active')
    .slice()
    .sort((a, b) => {
      if (b.currentBalance !== a.currentBalance) {
        return b.currentBalance - a.currentBalance;
      }
      return a.id.localeCompare(b.id);
    });

  const idx = sorted.findIndex((s) => s.id === studentId);
  const rank = idx === -1 ? null : idx + 1;
  const isTop4 = rank !== null && rank <= 4;
  const fourthPlaceBalance = sorted[3]?.currentBalance ?? 0;
  const me = idx !== -1 ? sorted[idx] : null;
  const amountNeededForTop4 =
    isTop4 || !me ? 0 : Math.max(1, Math.ceil(fourthPlaceBalance - me.currentBalance + 1));

  return {
    rank,
    isTop4,
    fourthPlaceBalance,
    amountNeededForTop4,
  };
}

export function sanitizeMascotConfig(config: MascotConfig): MascotConfig {
  const suitDef = config.suit ? CAT_SUITS.find((s) => s.id === config.suit) || null : null;
  const blocked = new Set<AccessorySlot>(suitDef?.blocksSlots || []);
  const usedSlots = new Set<AccessorySlot>();
  const validAccessories: AccessoryId[] = [];

  for (const accId of config.accessories || []) {
    if (validAccessories.length >= MAX_CAT_ACCESSORIES) break;
    const def = CAT_ACCESSORIES.find((a) => a.id === accId);
    if (!def) continue;
    if (blocked.has(def.slot)) continue;
    if (usedSlots.has(def.slot)) continue;
    usedSlots.add(def.slot);
    validAccessories.push(accId);
  }

  return {
    catType: CAT_BREEDS.some((b) => b.id === config.catType) ? config.catType : 'orange_tabby',
    suit: suitDef ? suitDef.id : null,
    accessories: validAccessories,
    updatedAt: config.updatedAt,
  };
}

export function tryToggleAccessory(
  current: MascotConfig,
  targetId: AccessoryId
): { next: MascotConfig; error?: string } {
  const existing = current.accessories || [];
  if (existing.includes(targetId)) {
    return {
      next: {
        ...current,
        accessories: existing.filter((id) => id !== targetId),
      },
    };
  }

  const def = CAT_ACCESSORIES.find((a) => a.id === targetId);
  if (!def) return { next: current };

  const suitDef = current.suit ? CAT_SUITS.find((s) => s.id === current.suit) : null;
  if (suitDef?.blocksSlots.includes(def.slot)) {
    return {
      next: current,
      error: `The ${suitDef.name} covers the ${def.slot.toLowerCase()} slot. Remove or switch the suit first!`,
    };
  }

  // If another accessory occupies the exact same slot (e.g. swapping glasses -> sunglasses), replace it smoothly
  const sameSlotIdx = existing.findIndex((id) => {
    const d = CAT_ACCESSORIES.find((a) => a.id === id);
    return d?.slot === def.slot;
  });

  if (sameSlotIdx !== -1) {
    const copy = existing.slice();
    copy[sameSlotIdx] = targetId;
    return {
      next: {
        ...current,
        accessories: copy,
      },
    };
  }

  if (existing.length >= MAX_CAT_ACCESSORIES) {
    return {
      next: current,
      error: `You already have ${MAX_CAT_ACCESSORIES} accessories equipped! Tap an active accessory to remove one first.`,
    };
  }

  return {
    next: {
      ...current,
      accessories: [...existing, targetId],
    },
  };
}
