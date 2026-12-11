import React, { useState } from 'react';
import { Flame, Gift, Sparkles, Lock, CheckCircle2, Ticket } from 'lucide-react';
import {
  SpecialLuckyDrawPrizeId,
  StreakLuckyDrawPrizeId,
  Student,
} from '../../types';
import {
  SPECIAL_LUCKY_DRAW_OPTIONS,
  STANDARD_STREAK_REWARDS,
  STREAK_LUCKY_DRAW_OPTIONS,
  VIP_STREAK_REWARDS,
  getWeekdayStreakContext,
} from '../../utils/studentFormatters';

interface StreakAndLuckyDrawPanelProps {
  student: Student;
  onClaimStreak: (weekId: string, dateKey: string, prevWeekdayKey: string | null) => Promise<void>;
  onSpinStreakLuckyDraw: (prizeId: StreakLuckyDrawPrizeId) => Promise<void>;
  onRedeemSpecialLuckyDraw: (prizeId: SpecialLuckyDrawPrizeId) => Promise<void>;
  onGoToStore?: () => void;
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const;

export const StreakAndLuckyDrawPanel: React.FC<StreakAndLuckyDrawPanelProps> = ({
  student,
  onClaimStreak,
  onSpinStreakLuckyDraw,
  onRedeemSpecialLuckyDraw,
  onGoToStore,
}) => {
  const ctx = getWeekdayStreakContext();
  const streak = student.loginStreak;
  const isSameWeek = streak?.weekId === ctx.weekId;
  const isVip = student.creditScore > 810;

  const streakDrawHistory = (student.walletLedger || []).filter((entry) =>
    entry.label.startsWith('Streak Lucky Draw:')
  );
  const streakPerkHistory = (student.classroomPerks || []).filter(
    (p) => p.source === 'streak_lucky_draw'
  );
  const alreadyClaimedToday =
    Boolean(streak) &&
    (streak!.lastCheckInDate === ctx.dateKey || streak!.claimedDates?.includes(ctx.dateKey));

  const isContinuingWeek =
    isSameWeek &&
    Boolean(ctx.prevWeekdayKey) &&
    streak?.lastCheckInDate === ctx.prevWeekdayKey;

  const activeDayCount = isSameWeek
    ? alreadyClaimedToday || isContinuingWeek
      ? streak?.consecutiveDays || 0
      : 0
    : 0;

  const nextClaimDay = alreadyClaimedToday
    ? activeDayCount
    : isContinuingWeek
    ? Math.min(5, (streak?.consecutiveDays || 0) + 1)
    : 1;

  const [isClaiming, setIsClaiming] = useState(false);
  const [isSpinningStreak, setIsSpinningStreak] = useState(false);
  const [streakRollText, setStreakRollText] = useState<string | null>(null);
  const [isSpinningSpecial, setIsSpinningSpecial] = useState(false);
  const [specialRollText, setSpecialRollText] = useState<string | null>(null);

  const handleClaimToday = async () => {
    if (!ctx.isWeekday || alreadyClaimedToday || isClaiming) return;
    setIsClaiming(true);
    try {
      await onClaimStreak(ctx.weekId, ctx.dateKey, ctx.prevWeekdayKey);
    } finally {
      setIsClaiming(false);
    }
  };

  const handleSpinStreakWheel = async () => {
    if (!streak?.pendingStreakLuckySpin || isSpinningStreak) return;
    setIsSpinningStreak(true);
    for (let i = 0; i < 8; i++) {
      const preview =
        STREAK_LUCKY_DRAW_OPTIONS[
          Math.floor(Math.random() * STREAK_LUCKY_DRAW_OPTIONS.length)
        ];
      setStreakRollText(`${preview.emoji} ${preview.label}`);
      await new Promise((r) => setTimeout(r, 90));
    }
    const chosen =
      STREAK_LUCKY_DRAW_OPTIONS[
        Math.floor(Math.random() * STREAK_LUCKY_DRAW_OPTIONS.length)
      ];
    setStreakRollText(`${chosen.emoji} ${chosen.label}`);
    try {
      await onSpinStreakLuckyDraw(chosen.id);
    } finally {
      setIsSpinningStreak(false);
    }
  };

  const handleRedeemSpecial = async () => {
    if (student.specialLuckyDrawClaimed || isSpinningSpecial) return;
    setIsSpinningSpecial(true);
    for (let i = 0; i < 9; i++) {
      const preview =
        SPECIAL_LUCKY_DRAW_OPTIONS[
          Math.floor(Math.random() * SPECIAL_LUCKY_DRAW_OPTIONS.length)
        ];
      setSpecialRollText(`${preview.emoji} ${preview.label}`);
      await new Promise((r) => setTimeout(r, 95));
    }
    const chosen =
      SPECIAL_LUCKY_DRAW_OPTIONS[
        Math.floor(Math.random() * SPECIAL_LUCKY_DRAW_OPTIONS.length)
      ];
    setSpecialRollText(`${chosen.emoji} ${chosen.label}`);
    try {
      await onRedeemSpecialLuckyDraw(chosen.id);
    } finally {
      setIsSpinningSpecial(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. WEEKLY MON-FRI LOGIN STREAK */}
      <div className="glass-panel rounded-3xl p-5 border border-amber-400/35 bg-gradient-to-br from-amber-500/10 via-transparent to-orange-500/5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-headline font-extrabold text-on-surface">
                  Weekly Mon–Fri Login Streak
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                    isVip
                      ? 'bg-purple-500/20 border border-purple-400/50 text-purple-200'
                      : 'bg-amber-500/20 border border-amber-400/40 text-amber-200'
                  }`}
                >
                  {isVip ? 'VIP (>810 Score)' : 'Standard (≤810)'}
                </span>
              </div>
              <p className="text-[11px] font-mono text-on-surface-variant">
                Log in Monday–Friday without missing a weekday. Missing a day resets to Day 1!
              </p>
            </div>
          </div>

          {ctx.isWeekday ? (
            alreadyClaimedToday ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-mono font-bold">
                <CheckCircle2 className="w-4 h-4" />
                Day {activeDayCount}/5 Claimed
              </span>
            ) : (
              <button
                type="button"
                disabled={isClaiming}
                onClick={handleClaimToday}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-headline font-extrabold text-xs shadow-lg hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
              >
                {isClaiming
                  ? 'Claiming...'
                  : `Claim Day ${nextClaimDay} (${
                      isVip
                        ? nextClaimDay === 5
                          ? 'Lucky Spin!'
                          : `E$${VIP_STREAK_REWARDS[nextClaimDay - 1]}`
                        : `E$${STANDARD_STREAK_REWARDS[nextClaimDay - 1]}`
                    })`}
              </button>
            )
          ) : (
            <span className="px-3 py-1.5 rounded-xl glass-well text-[11px] font-mono text-on-surface-variant">
              Weekend Rest • Resumes Monday
            </span>
          )}
        </div>

        {/* 5-Day Track */}
        <div className="grid grid-cols-5 gap-2">
          {WEEKDAY_LABELS.map((dayLabel, idx) => {
            const stepNum = idx + 1;
            const claimed = activeDayCount >= stepNum;
            const isNext = ctx.isWeekday && !alreadyClaimedToday && nextClaimDay === stepNum;
            const rewardLabel = isVip
              ? stepNum === 5
                ? '🎡 Spin'
                : `E$${VIP_STREAK_REWARDS[idx]}`
              : `E$${STANDARD_STREAK_REWARDS[idx]}`;

            return (
              <div
                key={dayLabel}
                className={`rounded-2xl p-2.5 text-center border transition-all ${
                  claimed
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : isNext
                    ? 'bg-amber-500/20 border-amber-400/70 text-amber-200 ring-1 ring-amber-400/40'
                    : 'glass-well border-outline-variant/25 text-on-surface-variant'
                }`}
              >
                <p className="text-[10px] font-mono uppercase font-bold">
                  Day {stepNum} ({dayLabel})
                </p>
                <p className="text-xs font-mono font-extrabold mt-0.5">{rewardLabel}</p>
              </div>
            );
          })}
        </div>

        {/* Day 5 VIP Streak Lucky Draw Spin Box */}
        {(streak?.pendingStreakLuckySpin || streak?.lastSpinPrize) && (
          <div className="glass-well rounded-2xl p-3.5 border border-purple-400/40 bg-purple-500/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-headline font-extrabold text-purple-200">
                🎡 Day-5 VIP Streak Lucky Draw
              </p>
              <p className="text-[10.5px] font-mono text-on-surface-variant">
                Prizes: E$500 • E$1,000 • E$2,000 • 1 Skip HW • 2 Skip HW • E$10 • E$20
              </p>
              {streakRollText && (
                <p className="text-xs font-mono font-bold text-amber-300 mt-1">
                  Result: {streakRollText}
                </p>
              )}
              {!streak?.pendingStreakLuckySpin && streak?.lastSpinPrize && (
                <p className="text-xs font-mono font-bold text-emerald-300 mt-1">
                  This week&apos;s spin won: {streak.lastSpinPrize}
                </p>
              )}
            </div>

            {streak?.pendingStreakLuckySpin && (
              <button
                type="button"
                disabled={isSpinningStreak}
                onClick={handleSpinStreakWheel}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 text-white font-headline font-extrabold text-xs shadow-lg cursor-pointer disabled:opacity-50"
              >
                {isSpinningStreak ? 'Spinning...' : 'Spin Streak Lucky Draw! 🎡'}
              </button>
            )}
          </div>
        )}

        {/* VIP Streak Lucky Draw History (What You Won) */}
        {(isVip || streakDrawHistory.length > 0 || streakPerkHistory.length > 0 || streak?.lastSpinPrize) && (
          <div className="glass-well rounded-2xl p-3 border border-purple-400/25 space-y-1.5">
            <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-purple-200">
              🏆 VIP Streak Lucky Draw Prizes Won
            </p>
            {streakDrawHistory.length === 0 &&
            streakPerkHistory.length === 0 &&
            !streak?.lastSpinPrize ? (
              <p className="text-[11px] font-mono text-on-surface-variant">
                Complete Mon–Fri Day 5 with &gt;810 credit score to spin and win your first VIP Lucky Draw prize!
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {streak?.lastSpinPrize && (
                  <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-mono font-bold">
                    Latest: {streak.lastSpinPrize}
                  </span>
                )}
                {streakDrawHistory.map((h) => (
                  <span
                    key={h.id}
                    className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-[10.5px] font-mono"
                  >
                    {h.label.replace('Streak Lucky Draw: ', '')} ({new Date(h.ts).toLocaleDateString()})
                  </span>
                ))}
                {streakPerkHistory.map((p) => (
                  <span
                    key={p.id}
                    className="px-2.5 py-1 rounded-full bg-purple-500/20 border border-purple-400/40 text-purple-200 text-[10.5px] font-mono"
                  >
                    🎟️ {p.label} ({new Date(p.awardedAt).toLocaleDateString()})
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. SEPARATE 1-TIME SPECIAL LUCKY DRAW */}
      <div className="glass-panel rounded-3xl p-5 border border-cyan-400/35 bg-gradient-to-br from-cyan-500/10 via-transparent to-indigo-500/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-headline font-extrabold text-on-surface">
                  Special 1-Time Lucky Draw
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[10px] font-mono font-bold uppercase">
                  1 Time Per Student
                </span>
              </div>
              <p className="text-[11px] font-mono text-on-surface-variant">
                Redeemable once! Win Wed/Thu No Homework, +1/+2 pts every lesson, or a E$2,000 raise.
              </p>
            </div>
          </div>

          {student.specialLuckyDrawClaimed ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-mono font-bold">
              <Lock className="w-3.5 h-3.5" />
              Redeemed: {student.specialLuckyDrawClaimed.label}
            </span>
          ) : student.specialLuckyDrawUnlocked ? (
            <button
              type="button"
              disabled={isSpinningSpecial}
              onClick={handleRedeemSpecial}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 text-slate-950 font-headline font-extrabold text-xs shadow-lg hover:brightness-110 transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isSpinningSpecial ? 'Drawing...' : 'Spin Your Store Lucky Draw!'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onGoToStore?.()}
              className="px-4 py-2 rounded-xl glass-well border border-cyan-400/40 text-cyan-200 font-headline font-extrabold text-xs hover:bg-cyan-500/15 transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Buy &quot;A spin of the Lucky Draw&quot; in Store</span>
            </button>
          )}
        </div>

        {specialRollText && !student.specialLuckyDrawClaimed && (
          <div className="glass-well rounded-xl px-3 py-2 text-xs font-mono font-bold text-cyan-200">
            Rolling: {specialRollText}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {SPECIAL_LUCKY_DRAW_OPTIONS.map((opt) => (
            <span
              key={opt.id}
              className={`px-2.5 py-1 rounded-full text-[10.5px] font-mono border ${
                student.specialLuckyDrawClaimed?.prizeId === opt.id
                  ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200 font-bold'
                  : 'glass-well border-outline-variant/25 text-on-surface-variant'
              }`}
            >
              {opt.emoji} {opt.label}
            </span>
          ))}
        </div>
      </div>

      {/* 3. ACTIVE CLASSROOM PERKS WON */}
      {student.classroomPerks && student.classroomPerks.length > 0 && (
        <div className="glass-panel rounded-2xl p-4 border border-purple-400/30 space-y-2">
          <div className="flex items-center gap-2 text-xs font-headline font-extrabold text-purple-200">
            <Ticket className="w-4 h-4 text-purple-300" />
            <span>My Active Lucky Draw Passes</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {student.classroomPerks.map((perk) => (
              <span
                key={perk.id}
                className="px-3 py-1 rounded-xl bg-purple-500/20 border border-purple-400/40 text-purple-100 text-xs font-mono font-bold"
              >
                🎟️ {perk.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
