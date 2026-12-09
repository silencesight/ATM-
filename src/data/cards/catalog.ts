import { CardTier, WordCard } from '../../types';

let cachedAllCards: WordCard[] | null = null;
let cachedById: Map<string, WordCard> | null = null;
let loadPromise: Promise<WordCard[]> | null = null;

/**
 * Lazy-loads the ~3,000-word CEFR collectible card catalog via dynamic import()
 * so initial app startup stays ultra-fast and light.
 */
export async function ensureCardCatalogLoaded(): Promise<WordCard[]> {
  if (cachedAllCards) return cachedAllCards;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const [a1, a2, b1, b2, c1, c2] = await Promise.all([
      import('./words/a1.json'),
      import('./words/a2.json'),
      import('./words/b1.json'),
      import('./words/b2.json'),
      import('./words/c1.json'),
      import('./words/c2.json'),
    ]);

    const combined: WordCard[] = [
      ...((a1.default || a1) as unknown as WordCard[]),
      ...((a2.default || a2) as unknown as WordCard[]),
      ...((b1.default || b1) as unknown as WordCard[]),
      ...((b2.default || b2) as unknown as WordCard[]),
      ...((c1.default || c1) as unknown as WordCard[]),
      ...((c2.default || c2) as unknown as WordCard[]),
    ];

    const map = new Map<string, WordCard>();
    for (const card of combined) {
      if (card && card.id) {
        map.set(card.id, card);
      }
    }

    cachedAllCards = combined;
    cachedById = map;
    return combined;
  })();

  return loadPromise;
}

export function getLoadedCatalogSync(): WordCard[] {
  return cachedAllCards || [];
}

export function getCardByIdSync(cardId: string): WordCard | undefined {
  return cachedById?.get(cardId);
}

export function getCatalogCountsByTier(cards: WordCard[]): Record<CardTier, number> {
  const counts: Record<CardTier, number> = {
    common: 0,
    simple: 0,
    rare: 0,
    shiny: 0,
    epic: 0,
    legendary: 0,
  };
  for (const c of cards) {
    if (c.tier in counts) {
      counts[c.tier]++;
    }
  }
  return counts;
}
