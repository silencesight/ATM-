export interface RegisteredGameMode {
  id: 'ranked' | 'custom';
  label: string;
  dailyPlayLimit: number | null; // 5 for ranked, null for custom
  grantsCardPackOnWin: boolean;  // true for ranked, false for custom
  packCardCount: number;         // 3 cards per pack
}

export interface RegisteredGameDefinition {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  badgeText: string;
  accentGradient: string;
  enabled: boolean;
  modes: {
    ranked?: RegisteredGameMode;
    custom?: RegisteredGameMode;
  };
}

/**
 * Shared Game Registry so UNO today and future classroom games plug into
 * the exact same daily limit, card pack drop, and wallet reward engine.
 */
export const GAME_REGISTRY: RegisteredGameDefinition[] = [
  {
    id: 'uno',
    name: 'UNO Gem Arena',
    subtitle: '4-Player Ranked Ladder & 10-Player Custom Rooms',
    description:
      'Climb from Bronze Gem to Diamond Gem! Win Ranked matches (up to 5 matches/day) to earn E$100–E$450 AND a 3-Card Vocabulary Pack!',
    badgeText: 'LIVE MULTIPLAYER',
    accentGradient: 'from-amber-500/25 via-rose-500/15 to-cyan-500/20',
    enabled: true,
    modes: {
      ranked: {
        id: 'ranked',
        label: 'Ranked Gem Ladder (Max 4P)',
        dailyPlayLimit: 5,
        grantsCardPackOnWin: true,
        packCardCount: 3,
      },
      custom: {
        id: 'custom',
        label: 'Custom Party Rooms (Up to 10P)',
        dailyPlayLimit: null,
        grantsCardPackOnWin: false,
        packCardCount: 0,
      },
    },
  },
  {
    id: 'chess',
    name: 'Chess Gem Arena',
    subtitle: '1v1 Ranked Gem Ladder & Custom Matches',
    description:
      'Challenge classmates in real-time Chess! Climb the exact same Bronze-to-Diamond Gem ranks and earn E$100–E$450 per Ranked victory (or E$10/round in Custom Rooms).',
    badgeText: 'LIVE 1V1 STRATEGY',
    accentGradient: 'from-cyan-500/25 via-indigo-500/15 to-emerald-500/20',
    enabled: true,
    modes: {
      ranked: {
        id: 'ranked',
        label: 'Ranked Gem 1v1 (2P)',
        dailyPlayLimit: null,
        grantsCardPackOnWin: false,
        packCardCount: 0,
      },
      custom: {
        id: 'custom',
        label: 'Custom Chess Room (2P)',
        dailyPlayLimit: null,
        grantsCardPackOnWin: false,
        packCardCount: 0,
      },
    },
  },
];

export function getRegisteredGame(gameId: string): RegisteredGameDefinition | undefined {
  return GAME_REGISTRY.find((g) => g.id === gameId);
}
