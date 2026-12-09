import { Student } from '../types';

export const RAISE_LETTER_MIN_WORDS = 5;
export const RAISE_LETTER_MAX_WORDS = 30;
export const RAISE_COOLDOWN_DAYS = 30;

export function countWords(input: string): number {
  const cleaned = (input || '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function validateRaiseLetter(input: string): {
  valid: boolean;
  wordCount: number;
  error?: string;
} {
  const wordCount = countWords(input);
  if (wordCount < RAISE_LETTER_MIN_WORDS) {
    return {
      valid: false,
      wordCount,
      error: `Please write at least ${RAISE_LETTER_MIN_WORDS} words explaining why you deserve a raise.`,
    };
  }
  if (wordCount > RAISE_LETTER_MAX_WORDS) {
    return {
      valid: false,
      wordCount,
      error: `Maximum ${RAISE_LETTER_MAX_WORDS} words allowed (currently ${wordCount} words).`,
    };
  }
  return { valid: true, wordCount };
}

export function getRaiseCooldownStatus(
  student: Pick<Student, 'lastRaiseRequestAt'>,
  nowMs: number = Date.now()
): { canRequest: boolean; daysRemaining: number; nextAvailableDate?: string } {
  if (!student.lastRaiseRequestAt) {
    return { canRequest: true, daysRemaining: 0 };
  }
  const lastMs = new Date(student.lastRaiseRequestAt).getTime();
  if (Number.isNaN(lastMs)) {
    return { canRequest: true, daysRemaining: 0 };
  }
  const cooldownMs = RAISE_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
  const unlockMs = lastMs + cooldownMs;
  if (nowMs >= unlockMs) {
    return { canRequest: true, daysRemaining: 0 };
  }
  const daysRemaining = Math.max(1, Math.ceil((unlockMs - nowMs) / (24 * 60 * 60 * 1000)));
  return {
    canRequest: false,
    daysRemaining,
    nextAvailableDate: new Date(unlockMs).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
  };
}
