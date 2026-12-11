import {
  CardDesignTheme,
  CardTexture,
  CustomBadgeColor,
  DrawingCategory,
  FeaturedDrawingWinner,
  SpecialLuckyDrawPrizeId,
  StreakLuckyDrawPrizeId,
  Student,
  StudentCustomBadge,
  TeacherSettings,
  UnoGemId,
} from '../types';

function toTitleCaseWord(word: string): string {
  if (!word) return '';
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/**
 * Smart Latin-American & ESL Roster Name Formatter -> "FirstName L."
 * - 2 words ("Matias Quilumba") -> "Matias Q."
 * - 4+ words ("BURKHARDT MOROCHO MICHAEL ANDREAS") -> "Michael B."
 * - 3 words ALL-CAPS school roster ("QUIROZ VEGA ANA") -> "Ana Q."
 * - 3 words mixed-case ("Jose Emilia Chamorro") -> "Jose C."
 */
export function formatLeaderboardShortName(student: Pick<Student, 'name' | 'leaderboardDisplayName'>): string {
  if (student.leaderboardDisplayName && student.leaderboardDisplayName.trim().length > 0) {
    return student.leaderboardDisplayName.trim();
  }

  const raw = (student.name || '').trim().replace(/\s+/g, ' ');
  if (!raw) return 'Student';

  const words = raw.split(' ').filter(Boolean);
  if (words.length === 1) {
    return toTitleCaseWord(words[0]);
  }

  if (words.length === 2) {
    const first = toTitleCaseWord(words[0]);
    const lastInitial = words[1].charAt(0).toUpperCase();
    return `${first} ${lastInitial}.`;
  }

  if (words.length === 3) {
    const isAllCaps = raw === raw.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(raw);
    if (isAllCaps) {
      // Official school list order: SURNAME1 SURNAME2 FIRSTNAME
      const first = toTitleCaseWord(words[2]);
      const lastInitial = words[0].charAt(0).toUpperCase();
      return `${first} ${lastInitial}.`;
    }
    // Mixed case: First1 First2 Surname
    const first = toTitleCaseWord(words[0]);
    const lastInitial = words[2].charAt(0).toUpperCase();
    return `${first} ${lastInitial}.`;
  }

  // 4+ words (e.g. BURKHARDT MOROCHO MICHAEL ANDREAS): SURNAME1 SURNAME2 FIRST1 FIRST2
  const first = toTitleCaseWord(words[2]);
  const lastInitial = words[0].charAt(0).toUpperCase();
  return `${first} ${lastInitial}.`;
}

export interface UnoGemTierConfig {
  id: UnoGemId;
  name: string;
  shortLabel: string;
  minWins: number;
  matchReward: number;
  gemColor: string;
  badgeClasses: string;
  glowShadow: string;
  gradientFromTo: string;
}

/**
 * Exact Gem Rank Order & Match Rewards requested by Teacher:
 * Unranked (0-4): E$100
 * Bronze Gem (5): E$100
 * Iron Gem (10): E$125
 * Platinum Gem (15): E$150
 * Gold Gem (20): E$200
 * Silver Gem (40): E$250
 * Ruby Gem (60): E$300
 * Emerald Gem (80): E$350
 * Diamond Gem (100): E$450
 */
export const UNO_GEM_TIERS: UnoGemTierConfig[] = [
  {
    id: 'unranked',
    name: 'Challenger',
    shortLabel: 'Unranked',
    minWins: 0,
    matchReward: 100,
    gemColor: '#94a3b8',
    badgeClasses: 'bg-slate-800/80 text-slate-300 border-slate-600/60',
    glowShadow: 'none',
    gradientFromTo: 'from-slate-600 to-slate-800',
  },
  {
    id: 'bronze',
    name: 'Bronze Gem',
    shortLabel: 'Bronze',
    minWins: 5,
    matchReward: 100,
    gemColor: '#d97706',
    badgeClasses: 'bg-amber-950/85 text-amber-300 border-amber-500/60',
    glowShadow: '0 0 12px rgba(217,119,6,0.35)',
    gradientFromTo: 'from-amber-600 to-orange-900',
  },
  {
    id: 'iron',
    name: 'Iron Gem',
    shortLabel: 'Iron',
    minWins: 10,
    matchReward: 125,
    gemColor: '#cbd5e1',
    badgeClasses: 'bg-zinc-800/90 text-zinc-200 border-zinc-400/60',
    glowShadow: '0 0 12px rgba(203,213,225,0.35)',
    gradientFromTo: 'from-zinc-400 to-slate-700',
  },
  {
    id: 'platinum',
    name: 'Platinum Gem',
    shortLabel: 'Platinum',
    minWins: 15,
    matchReward: 150,
    gemColor: '#38bdf8',
    badgeClasses: 'bg-sky-950/85 text-sky-200 border-sky-400/65',
    glowShadow: '0 0 14px rgba(56,189,248,0.4)',
    gradientFromTo: 'from-sky-300 to-cyan-700',
  },
  {
    id: 'gold',
    name: 'Gold Gem',
    shortLabel: 'Gold',
    minWins: 20,
    matchReward: 200,
    gemColor: '#facc15',
    badgeClasses: 'bg-yellow-950/85 text-yellow-200 border-yellow-400/70',
    glowShadow: '0 0 15px rgba(250,204,21,0.45)',
    gradientFromTo: 'from-yellow-300 to-amber-600',
  },
  {
    id: 'silver',
    name: 'Silver Gem',
    shortLabel: 'Silver',
    minWins: 40,
    matchReward: 250,
    gemColor: '#e2e8f0',
    badgeClasses: 'bg-slate-800/90 text-white border-indigo-200/75',
    glowShadow: '0 0 16px rgba(226,232,240,0.5)',
    gradientFromTo: 'from-white via-slate-200 to-indigo-400',
  },
  {
    id: 'ruby',
    name: 'Ruby Gem',
    shortLabel: 'Ruby',
    minWins: 60,
    matchReward: 300,
    gemColor: '#fb7185',
    badgeClasses: 'bg-rose-950/90 text-rose-200 border-rose-400/75',
    glowShadow: '0 0 16px rgba(251,113,133,0.5)',
    gradientFromTo: 'from-rose-400 to-red-800',
  },
  {
    id: 'emerald',
    name: 'Emerald Gem',
    shortLabel: 'Emerald',
    minWins: 80,
    matchReward: 350,
    gemColor: '#34d399',
    badgeClasses: 'bg-emerald-950/90 text-emerald-200 border-emerald-400/75',
    glowShadow: '0 0 18px rgba(52,211,153,0.55)',
    gradientFromTo: 'from-emerald-300 to-teal-700',
  },
  {
    id: 'diamond',
    name: 'Diamond Gem',
    shortLabel: 'Diamond',
    minWins: 100,
    matchReward: 450,
    gemColor: '#67e8f9',
    badgeClasses: 'bg-cyan-950/90 text-cyan-100 border-cyan-300/85',
    glowShadow: '0 0 22px rgba(103,232,249,0.7)',
    gradientFromTo: 'from-cyan-200 via-sky-400 to-fuchsia-500',
  },
];

export function getUnoGemTier(netWins: number = 0): UnoGemTierConfig {
  const safeWins = Math.max(0, Math.floor(netWins));
  let matched = UNO_GEM_TIERS[0];
  for (const tier of UNO_GEM_TIERS) {
    if (safeWins >= tier.minWins) {
      matched = tier;
    }
  }
  return matched;
}

export function getNextUnoGemTier(netWins: number = 0): UnoGemTierConfig | null {
  const safeWins = Math.max(0, Math.floor(netWins));
  for (const tier of UNO_GEM_TIERS) {
    if (tier.minWins > safeWins) {
      return tier;
    }
  }
  return null;
}

export const CARD_DESIGN_THEMES: Record<
  CardDesignTheme,
  {
    label: string;
    swatch: string;
    holoGradient: string;
    orbGlow: string;
  }
> = {
  sapphire: {
    label: 'Sapphire Reserve',
    swatch: 'bg-gradient-to-br from-sky-600 to-indigo-900',
    holoGradient: 'from-[#005577] via-[#1b225e] to-[#0b0e17] border-[#00f0ff]/45 shadow-[#00f0ff]/20',
    orbGlow: 'rgba(0,240,255,0.6)',
  },
  emerald: {
    label: 'Emerald Mint',
    swatch: 'bg-gradient-to-br from-emerald-500 to-teal-900',
    holoGradient: 'from-[#005e43] via-[#0b3831] to-[#0b0e17] border-[#65f2b5]/45 shadow-[#65f2b5]/20',
    orbGlow: 'rgba(101,242,181,0.6)',
  },
  gold: {
    label: 'Imperial Gold',
    swatch: 'bg-gradient-to-br from-amber-400 to-yellow-900',
    holoGradient: 'from-[#6b440a] via-[#2c1d09] to-[#0b0e17] border-amber-400/55 shadow-amber-500/25',
    orbGlow: 'rgba(251,191,36,0.6)',
  },
  ruby: {
    label: 'Ruby Crimson',
    swatch: 'bg-gradient-to-br from-rose-500 to-red-950',
    holoGradient: 'from-[#6e1227] via-[#360d1c] to-[#0b0e17] border-rose-400/50 shadow-rose-500/25',
    orbGlow: 'rgba(251,113,133,0.6)',
  },
  obsidian: {
    label: 'Obsidian Noir',
    swatch: 'bg-gradient-to-br from-slate-700 to-black',
    holoGradient: 'from-[#1f2433] via-[#121521] to-[#07090f] border-white/25 shadow-black/50',
    orbGlow: 'rgba(148,163,184,0.45)',
  },
  amethyst: {
    label: 'Cosmic Amethyst',
    swatch: 'bg-gradient-to-br from-purple-500 to-fuchsia-950',
    holoGradient: 'from-[#4c1d95] via-[#2e1065] to-[#090514] border-purple-400/55 shadow-purple-500/25',
    orbGlow: 'rgba(192,132,252,0.65)',
  },
  cyber: {
    label: 'Cyber Neon',
    swatch: 'bg-gradient-to-br from-cyan-400 via-fuchsia-600 to-slate-950',
    holoGradient: 'from-[#0891b2] via-[#701a75] to-[#090d16] border-cyan-300/65 shadow-fuchsia-500/25',
    orbGlow: 'rgba(232,121,249,0.65)',
  },
  rose_quartz: {
    label: 'Rose Quartz',
    swatch: 'bg-gradient-to-br from-pink-400 to-rose-900',
    holoGradient: 'from-[#9d174d] via-[#4c0519] to-[#120610] border-pink-300/55 shadow-pink-500/25',
    orbGlow: 'rgba(244,114,182,0.6)',
  },
  arctic: {
    label: 'Arctic Diamond',
    swatch: 'bg-gradient-to-br from-cyan-200 via-sky-500 to-slate-900',
    holoGradient: 'from-[#0284c7] via-[#0c4a6e] to-[#081426] border-cyan-200/70 shadow-cyan-400/30',
    orbGlow: 'rgba(165,243,252,0.75)',
  },
  solar: {
    label: 'Solar Flare',
    swatch: 'bg-gradient-to-br from-orange-500 via-red-600 to-stone-950',
    holoGradient: 'from-[#9a3412] via-[#450a0a] to-[#0c0a09] border-orange-400/60 shadow-orange-500/25',
    orbGlow: 'rgba(251,146,60,0.65)',
  },
  aurora: {
    label: 'Aurora Borealis',
    swatch: 'bg-gradient-to-br from-emerald-400 via-cyan-600 to-indigo-950',
    holoGradient: 'from-[#047857] via-[#1e3a8a] to-[#1e1b4b] border-emerald-300/60 shadow-cyan-500/25',
    orbGlow: 'rgba(52,211,153,0.65)',
  },
  platinum_holo: {
    label: 'Liquid Platinum',
    swatch: 'bg-gradient-to-br from-slate-300 via-indigo-400 to-slate-900',
    holoGradient: 'from-[#334155] via-[#1e293b] to-[#020617] border-slate-200/65 shadow-indigo-300/25',
    orbGlow: 'rgba(226,232,240,0.7)',
  },
};

export const CARD_TEXTURES: Record<
  CardTexture,
  {
    label: string;
    badgeText: string;
    backgroundImage: string;
    backgroundSize?: string;
    opacity: number;
  }
> = {
  none: {
    label: 'Smooth Classic',
    badgeText: 'Smooth',
    backgroundImage: 'none',
    opacity: 0,
  },
  carbon_fiber: {
    label: 'Carbon Fiber Weave',
    badgeText: 'Carbon',
    backgroundImage:
      'linear-gradient(27deg, rgba(0,0,0,0.42) 5px, transparent 5px), linear-gradient(207deg, rgba(0,0,0,0.42) 5px, transparent 5px), linear-gradient(27deg, rgba(255,255,255,0.12) 5px, transparent 5px), linear-gradient(207deg, rgba(255,255,255,0.12) 5px, transparent 5px)',
    backgroundSize: '12px 12px',
    opacity: 0.55,
  },
  gold_honeycomb: {
    label: 'Golden Honeycomb',
    badgeText: 'Honeycomb',
    backgroundImage:
      'radial-gradient(circle farthest-side at 0% 50%, rgba(251,191,36,0.22) 23.5%, transparent 0), radial-gradient(circle farthest-side at 0% 50%, rgba(255,255,255,0.12) 24%, transparent 0), linear-gradient(rgba(251,191,36,0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(251,191,36,0.14) 1px, transparent 1px)',
    backgroundSize: '20px 20px',
    opacity: 0.65,
  },
  crystal_prism: {
    label: 'Crystal Prism Facets',
    badgeText: 'Prism',
    backgroundImage:
      'linear-gradient(135deg, rgba(255,255,255,0.22) 25%, transparent 25%), linear-gradient(225deg, rgba(56,189,248,0.22) 25%, transparent 25%), linear-gradient(45deg, rgba(232,121,249,0.18) 25%, transparent 25%), linear-gradient(315deg, rgba(255,255,255,0.14) 25%, transparent 25%)',
    backgroundSize: '24px 24px',
    opacity: 0.6,
  },
  starlight_nebula: {
    label: 'Starlight Diamond Dust',
    badgeText: 'Starlight',
    backgroundImage:
      'radial-gradient(white 1px, transparent 1.5px), radial-gradient(rgba(165,243,252,0.9) 1px, transparent 1.5px), radial-gradient(rgba(253,224,71,0.8) 1px, transparent 2px)',
    backgroundSize: '26px 26px, 19px 19px, 37px 37px',
    opacity: 0.72,
  },
  royal_damask: {
    label: 'Royal Guilloché Lattice',
    badgeText: 'Royal',
    backgroundImage:
      'repeating-linear-gradient(45deg, rgba(255,255,255,0.12) 0px, rgba(255,255,255,0.12) 1px, transparent 1px, transparent 11px), repeating-linear-gradient(-45deg, rgba(251,191,36,0.16) 0px, rgba(251,191,36,0.16) 1px, transparent 1px, transparent 11px)',
    backgroundSize: '22px 22px',
    opacity: 0.68,
  },
  brushed_titanium: {
    label: 'Brushed Titanium Metal',
    badgeText: 'Titanium',
    backgroundImage:
      'repeating-linear-gradient(90deg, rgba(255,255,255,0.09) 0px, rgba(255,255,255,0.09) 1px, transparent 1px, transparent 3px), linear-gradient(125deg, rgba(255,255,255,0.18) 0%, transparent 45%, rgba(255,255,255,0.12) 100%)',
    backgroundSize: '100% 100%',
    opacity: 0.6,
  },
  geometric_circuit: {
    label: 'Cyber Matrix Grid',
    badgeText: 'Matrix',
    backgroundImage:
      'linear-gradient(rgba(34,211,238,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.18) 1px, transparent 1px), radial-gradient(circle at center, rgba(34,211,238,0.28) 1.5px, transparent 1.5px)',
    backgroundSize: '18px 18px',
    opacity: 0.65,
  },
};

export const CUSTOM_BADGE_COLOR_STYLES: Record<
  CustomBadgeColor,
  {
    label: string;
    pillClass: string;
    dotColor: string;
  }
> = {
  gold: {
    label: 'Royal Gold',
    pillClass: 'bg-amber-500/20 text-amber-200 border-amber-400/60 shadow-[0_0_12px_rgba(251,191,36,0.28)]',
    dotColor: '#fbbf24',
  },
  emerald: {
    label: 'Emerald Star',
    pillClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/60 shadow-[0_0_12px_rgba(52,211,153,0.28)]',
    dotColor: '#34d399',
  },
  cyan: {
    label: 'Electric Cyan',
    pillClass: 'bg-cyan-500/20 text-cyan-100 border-cyan-300/65 shadow-[0_0_12px_rgba(34,211,238,0.28)]',
    dotColor: '#22d3ee',
  },
  purple: {
    label: 'Mythic Purple',
    pillClass: 'bg-purple-500/20 text-purple-200 border-purple-400/60 shadow-[0_0_12px_rgba(192,132,252,0.28)]',
    dotColor: '#c084fc',
  },
  rose: {
    label: 'Crimson Rose',
    pillClass: 'bg-rose-500/20 text-rose-200 border-rose-400/60 shadow-[0_0_12px_rgba(251,113,133,0.28)]',
    dotColor: '#fb7185',
  },
  blue: {
    label: 'Sapphire Pro',
    pillClass: 'bg-blue-500/20 text-blue-200 border-blue-400/60 shadow-[0_0_12px_rgba(96,165,250,0.28)]',
    dotColor: '#60a5fa',
  },
  orange: {
    label: 'Blaze Orange',
    pillClass: 'bg-orange-500/20 text-orange-200 border-orange-400/60 shadow-[0_0_12px_rgba(251,146,60,0.28)]',
    dotColor: '#fb923c',
  },
  platinum: {
    label: 'Diamond Ice',
    pillClass: 'bg-slate-200/20 text-white border-white/60 shadow-[0_0_14px_rgba(255,255,255,0.3)]',
    dotColor: '#f8fafc',
  },
};

export const PRESET_PERFORMANCE_BADGES: StudentCustomBadge[] = [
  { title: 'STAR SPEAKER', icon: '🌟', color: 'gold', reason: 'Outstanding English speaking participation' },
  { title: 'HONOR ROLL', icon: '👑', color: 'purple', reason: 'Top academic excellence in class' },
  { title: 'HOMEWORK STREAK', icon: '🔥', color: 'orange', reason: 'Consistent punctual homework completion' },
  { title: 'VOCAB MASTER', icon: '💎', color: 'cyan', reason: 'Exceptional vocabulary & phrasal verb mastery' },
  { title: 'TOP DEBATER', icon: '🏆', color: 'emerald', reason: 'Fluent persuasion and classroom leadership' },
  { title: 'FAST IMPROVER', icon: '🚀', color: 'blue', reason: 'Remarkable progress and dedication' },
  { title: 'CREATIVE GENIUS', icon: '🎨', color: 'rose', reason: 'Creative presentation & notebook artistry' },
  { title: 'VIP EXEMPLAR', icon: '⚡', color: 'platinum', reason: 'Model student behavior & zero late loans' },
];

/**
 * End-of-Month Salary Countdown Calculator
 */
export function getEndOfMonthCountdown(now: Date = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  // Last day of current month at 23:59:59.999
  const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59, 999);
  const lastDayNumber = endOfMonth.getDate();
  const isLastDayOfMonth = now.getDate() === lastDayNumber;

  const diffMs = Math.max(0, endOfMonth.getTime() - now.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const monthName = endOfMonth.toLocaleDateString('en-US', { month: 'short' });
  const targetDateLabel = `${monthName} ${lastDayNumber}, ${year}`;
  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;

  return {
    days,
    hours,
    minutes,
    seconds,
    isLastDayOfMonth,
    targetDateLabel,
    monthKey,
  };
}

export function isSalaryPaidInCurrentMonth(student: Student, now: Date = new Date()): boolean {
  if (!student.lastSalaryPaidAt) return false;
  const paidDate = new Date(student.lastSalaryPaidAt);
  if (Number.isNaN(paidDate.getTime())) return false;
  return (
    paidDate.getFullYear() === now.getFullYear() &&
    paidDate.getMonth() === now.getMonth()
  );
}

export const DRAWING_CATEGORIES: DrawingCategory[] = ['Animal', 'Landscape', 'Emotion'];
export const DRAWING_EVENT_REWARD = 3000;
export const FEATURED_DRAWING_DURATION_MS = 2 * 24 * 60 * 60 * 1000; // 48 hours (2 days)

export function getActiveDrawingEventCycle(
  now: Date = new Date(),
  settings?: TeacherSettings
): { isActive: boolean; cycleId: string; isScheduled15th: boolean } {
  const is15th = now.getDate() === 15;
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');

  if (is15th) {
    return {
      isActive: true,
      cycleId: `draw-${year}-${month}-15`,
      isScheduled15th: true,
    };
  }

  if (settings?.drawingEventManualOpen) {
    const manualId =
      settings.drawingEventManualCycleId ||
      `draw-manual-${year}-${month}-${String(now.getDate()).padStart(2, '0')}`;
    return {
      isActive: true,
      cycleId: manualId,
      isScheduled15th: false,
    };
  }

  return {
    isActive: false,
    cycleId: `draw-${year}-${month}-15`,
    isScheduled15th: false,
  };
}

/**
 * Deterministic category roll per (studentId + cycleId) so refreshing the page
 * never lets a student re-roll a different word.
 */
export function getAssignedDrawingCategory(studentId: string, cycleId: string): DrawingCategory {
  const seed = `${studentId}::${cycleId}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const idx = Math.abs(hash) % DRAWING_CATEGORIES.length;
  return DRAWING_CATEGORIES[idx];
}

export function getActiveFeaturedDrawings(
  featuredDrawings?: FeaturedDrawingWinner[],
  nowMs: number = Date.now()
): FeaturedDrawingWinner[] {
  if (!Array.isArray(featuredDrawings)) return [];
  return featuredDrawings
    .filter((fd) => {
      if (!fd || !fd.photoDataUrl || !fd.expiresAt) return false;
      const exp = new Date(fd.expiresAt).getTime();
      return !Number.isNaN(exp) && exp > nowMs;
    })
    .slice(0, 2);
}

// ============================================================================
// WEEKLY MON-FRI LOGIN STREAK & TWO SEPARATE LUCKY DRAWS
// ============================================================================

export const STANDARD_STREAK_REWARDS = [50, 100, 150, 200, 500] as const;
export const VIP_STREAK_REWARDS = [100, 200, 300, 400] as const; // Day 5 = Streak Lucky Draw Spin

export interface StreakLuckyDrawOption {
  id: StreakLuckyDrawPrizeId;
  label: string;
  emoji: string;
  cashAmount: number;
  isPerk: boolean;
  colorClass: string;
}

export const STREAK_LUCKY_DRAW_OPTIONS: StreakLuckyDrawOption[] = [
  { id: 'cash_500', label: 'E$500 Cash', emoji: '💵', cashAmount: 500, isPerk: false, colorClass: 'from-emerald-500 to-teal-500' },
  { id: 'cash_1000', label: 'E$1,000 Cash', emoji: '💰', cashAmount: 1000, isPerk: false, colorClass: 'from-amber-400 to-orange-500' },
  { id: 'cash_2000', label: 'E$2,000 Jackpot', emoji: '🏆', cashAmount: 2000, isPerk: false, colorClass: 'from-yellow-300 to-amber-500' },
  { id: 'skip_hw_1', label: '1 Skip Homework', emoji: '📝', cashAmount: 0, isPerk: true, colorClass: 'from-cyan-500 to-blue-500' },
  { id: 'skip_hw_2', label: '2 Skip Homework', emoji: '📚', cashAmount: 0, isPerk: true, colorClass: 'from-purple-500 to-indigo-500' },
  { id: 'cash_10', label: 'E$10 Bonus', emoji: '🪙', cashAmount: 10, isPerk: false, colorClass: 'from-slate-500 to-slate-600' },
  { id: 'cash_20', label: 'E$20 Bonus', emoji: '✨', cashAmount: 20, isPerk: false, colorClass: 'from-sky-500 to-indigo-500' },
];

export interface SpecialLuckyDrawOption {
  id: SpecialLuckyDrawPrizeId;
  label: string;
  emoji: string;
  salaryRaiseAmount: number;
  description: string;
  colorClass: string;
}

export const SPECIAL_LUCKY_DRAW_OPTIONS: SpecialLuckyDrawOption[] = [
  {
    id: 'wed_no_hw',
    label: 'Wednesday of No Homework',
    emoji: '🎉',
    salaryRaiseAmount: 0,
    description: 'Enjoy a homework-free Wednesday pass!',
    colorClass: 'from-cyan-500 to-blue-600',
  },
  {
    id: 'two_pts_every_lesson',
    label: '2 Points in Every Lesson',
    emoji: '🌟',
    salaryRaiseAmount: 0,
    description: '+2 bonus points in every lesson!',
    colorClass: 'from-amber-400 to-orange-500',
  },
  {
    id: 'thu_no_hw',
    label: 'Thursday of No Homework',
    emoji: '🛋️',
    salaryRaiseAmount: 0,
    description: 'Enjoy a homework-free Thursday pass!',
    colorClass: 'from-emerald-500 to-teal-600',
  },
  {
    id: 'one_pt_every_lesson',
    label: '1 Point in Every Lesson',
    emoji: '✨',
    salaryRaiseAmount: 0,
    description: '+1 bonus point in every lesson!',
    colorClass: 'from-indigo-500 to-purple-600',
  },
  {
    id: 'salary_raise_2000',
    label: 'E$2,000 Salary Raise',
    emoji: '💎',
    salaryRaiseAmount: 2000,
    description: 'Permanent +E$2,000 added to your salary!',
    colorClass: 'from-fuchsia-500 to-rose-500',
  },
];

function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Returns local Mon-Fri streak context:
 * - isWeekday: true for Mon (1) .. Fri (5), false for Sat/Sun
 * - weekId: Monday's YYYY-MM-DD
 * - dateKey: today's YYYY-MM-DD
 * - prevWeekdayKey: previous weekday YYYY-MM-DD (null on Monday)
 */
export function getWeekdayStreakContext(now: Date = new Date()): {
  isWeekday: boolean;
  dayIndex: number; // 1=Mon..5=Fri, 0=Sun, 6=Sat
  dateKey: string;
  prevWeekdayKey: string | null;
  weekId: string;
} {
  const day = now.getDay(); // 0=Sun, 1=Mon..5=Fri, 6=Sat
  const isWeekday = day >= 1 && day <= 5;
  const dateKey = toLocalDateKey(now);

  // Calculate Monday of this week
  const monday = new Date(now);
  const diffToMonday = day === 0 ? -6 : 1 - day;
  monday.setDate(now.getDate() + diffToMonday);
  const weekId = toLocalDateKey(monday);

  let prevWeekdayKey: string | null = null;
  if (day >= 2 && day <= 5) {
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    prevWeekdayKey = toLocalDateKey(yesterday);
  }

  return {
    isWeekday,
    dayIndex: day,
    dateKey,
    prevWeekdayKey,
    weekId,
  };
}

/**
 * One-time cleanup: erases all Special Lucky Draw prizes and VIP Streak Lucky Draw
 * spins/prizes won before the >810 / Store-only adjustment.
 */
export function resetLegacyLuckyDrawData(students: Student[]): Student[] {
  return students.map((s) => {
    const hadLuckyRaise = (s.salaryRaisesHistory || []).find((r) =>
      r.id.startsWith('raise-lucky-')
    );
    let nextCustomSalary = s.customSalaryAmount;
    if (hadLuckyRaise && typeof nextCustomSalary === 'number') {
      nextCustomSalary = Math.max(0, nextCustomSalary - hadLuckyRaise.raiseAmount);
      if (nextCustomSalary === hadLuckyRaise.previousSalary) {
        // Restore cleanly; if it matches previousSalary keep it or leave undefined if standard
        nextCustomSalary = hadLuckyRaise.previousSalary;
      }
    }

    const nextStreak = s.loginStreak
      ? {
          ...s.loginStreak,
          pendingStreakLuckySpin: false,
          lastSpinPrize: undefined,
        }
      : undefined;

    return {
      ...s,
      customSalaryAmount: nextCustomSalary,
      salaryRaisesHistory: (s.salaryRaisesHistory || []).filter(
        (r) => !r.id.startsWith('raise-lucky-')
      ),
      specialLuckyDrawUnlocked: false,
      specialLuckyDrawClaimed: undefined,
      classroomPerks: [],
      loginStreak: nextStreak,
      disclaimers: (s.disclaimers || []).filter(
        (d) =>
          !d.id.startsWith('disc-streak-spin-') &&
          !d.id.startsWith('disc-special-draw-')
      ),
      walletLedger: (s.walletLedger || []).filter(
        (l) => !l.id.startsWith('led-streak-spin-')
      ),
    };
  });
}
