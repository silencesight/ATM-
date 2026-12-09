import { CardTier, CefrLevel } from '../types';

export interface CardTierMeta {
  tier: CardTier;
  label: string;
  shortLabel: string;
  level: CefrLevel;
  defaultRate: number;      // sums to 1.00 across all 6 tiers
  defaultSellValue: number; // E$ duplicate sell price
  targetPoolCount: number;
  order: number;
  accentHex: string;
  badgeClass: string;
}

export const CARD_TIER_ORDER: CardTier[] = [
  'common',
  'simple',
  'rare',
  'shiny',
  'epic',
  'legendary',
];

export const CARD_TIER_META: Record<CardTier, CardTierMeta> = {
  common: {
    tier: 'common',
    label: 'Common Tier',
    shortLabel: 'COMMON',
    level: 'A1',
    defaultRate: 0.45,
    defaultSellValue: 20,
    targetPoolCount: 500,
    order: 1,
    accentHex: '#b8956a',
    badgeClass: 'bg-amber-900/40 text-amber-200 border-amber-600/50',
  },
  simple: {
    tier: 'simple',
    label: 'Simple Tier',
    shortLabel: 'SIMPLE',
    level: 'A2',
    defaultRate: 0.27,
    defaultSellValue: 30,
    targetPoolCount: 600,
    order: 2,
    accentHex: '#94b8b8',
    badgeClass: 'bg-teal-900/40 text-teal-200 border-teal-400/50',
  },
  rare: {
    tier: 'rare',
    label: 'Rare Tier',
    shortLabel: 'RARE',
    level: 'B1',
    defaultRate: 0.16,
    defaultSellValue: 40,
    targetPoolCount: 700,
    order: 3,
    accentHex: '#cbd5e1',
    badgeClass: 'bg-slate-700/60 text-slate-100 border-slate-300/60',
  },
  shiny: {
    tier: 'shiny',
    label: 'Shiny Tier',
    shortLabel: 'SHINY',
    level: 'B2',
    defaultRate: 0.08,
    defaultSellValue: 70,
    targetPoolCount: 600,
    order: 4,
    accentHex: '#fde68a',
    badgeClass: 'bg-yellow-500/25 text-yellow-100 border-yellow-300/70',
  },
  epic: {
    tier: 'epic',
    label: 'Epic Tier',
    shortLabel: 'EPIC',
    level: 'C1',
    defaultRate: 0.03,
    defaultSellValue: 100,
    targetPoolCount: 400,
    order: 5,
    accentHex: '#c084fc',
    badgeClass: 'bg-purple-600/30 text-purple-100 border-purple-400/75',
  },
  legendary: {
    tier: 'legendary',
    label: 'Legendary Tier',
    shortLabel: 'LEGENDARY',
    level: 'C2',
    defaultRate: 0.01,
    defaultSellValue: 200,
    targetPoolCount: 200,
    order: 6,
    accentHex: '#f472b6',
    badgeClass:
      'bg-gradient-to-r from-cyan-500/30 via-fuchsia-500/30 to-amber-500/30 text-white border-amber-300/80',
  },
};

export interface CardEconomyConfig {
  rates: Record<CardTier, number>;
  sell: Record<CardTier, number>;
  packSize: number;
  rankedDailyLimit: number;
  tradeDailyLimit: number;
  tradeMaxPerSide: number;
  inviteHours: number;
  tz: string;
  cardsOpen: boolean;
  tradingOpen: boolean;
}

export const DEFAULT_CARD_ECONOMY_CONFIG: CardEconomyConfig = {
  rates: {
    common: 0.45,
    simple: 0.27,
    rare: 0.16,
    shiny: 0.08,
    epic: 0.03,
    legendary: 0.01,
  },
  sell: {
    common: 20,
    simple: 30,
    rare: 40,
    shiny: 70,
    epic: 100,
    legendary: 200,
  },
  packSize: 3,
  rankedDailyLimit: 5,
  tradeDailyLimit: 5,
  tradeMaxPerSide: 5,
  inviteHours: 24,
  tz: 'America/Guayaquil',
  cardsOpen: true,
  tradingOpen: true,
};

export function rollTierFromRates(
  rates: Record<CardTier, number>,
  rng: () => number = Math.random
): CardTier {
  const total = CARD_TIER_ORDER.reduce((sum, t) => sum + Math.max(0, rates[t] || 0), 0);
  if (total <= 0) return 'common';
  const r = rng() * total;
  let cum = 0;
  for (const tier of CARD_TIER_ORDER) {
    cum += Math.max(0, rates[tier] || 0);
    if (r < cum) return tier;
  }
  return 'legendary';
}
