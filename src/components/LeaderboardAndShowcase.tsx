import React, { useEffect, useMemo, useState } from 'react';
import { Crown, Trophy, Palette, Clock, X, ZoomIn } from 'lucide-react';
import { FeaturedDrawingWinner, Student } from '../types';
import {
  formatLeaderboardShortName,
  getActiveFeaturedDrawings,
} from '../utils/studentFormatters';

interface LeaderboardAndShowcaseProps {
  students: Student[];
  featuredDrawings?: FeaturedDrawingWinner[];
  highlightStudentId?: string;
}

export const LeaderboardAndShowcase: React.FC<LeaderboardAndShowcaseProps> = ({
  students,
  featuredDrawings,
  highlightStudentId,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [zoomedDrawing, setZoomedDrawing] = useState<FeaturedDrawingWinner | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => clearInterval(id);
  }, []);

  // Top 4 Richest Active Students Globally (strictly places #1, #2, #3, #4)
  const topFourStudents = useMemo(() => {
    return students
      .filter((s) => s.cardStatus === 'active')
      .slice()
      .sort((a, b) => b.currentBalance - a.currentBalance)
      .slice(0, 4);
  }, [students]);

  const activeDrawings = useMemo(
    () => getActiveFeaturedDrawings(featuredDrawings, nowMs),
    [featuredDrawings, nowMs]
  );

  const rankStyles = [
    {
      place: '1ST',
      badgeBg: 'bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600 text-black',
      cardBorder: 'border-amber-400/55 bg-amber-500/10 shadow-[0_0_20px_rgba(251,191,36,0.14)]',
      moneyColor: 'text-amber-300',
    },
    {
      place: '2ND',
      badgeBg: 'bg-gradient-to-br from-slate-100 via-slate-300 to-slate-500 text-slate-950',
      cardBorder: 'border-slate-300/45 bg-slate-400/10',
      moneyColor: 'text-slate-200',
    },
    {
      place: '3RD',
      badgeBg: 'bg-gradient-to-br from-amber-500 via-orange-600 to-amber-800 text-white',
      cardBorder: 'border-orange-400/45 bg-orange-500/10',
      moneyColor: 'text-orange-300',
    },
    {
      place: '4TH',
      badgeBg: 'bg-gradient-to-br from-cyan-400 to-blue-700 text-white',
      cardBorder: 'border-cyan-400/40 bg-cyan-500/10',
      moneyColor: 'text-cyan-300',
    },
  ];

  const formatRemainingHours = (expiresAt: string) => {
    const diff = Math.max(0, new Date(expiresAt).getTime() - nowMs);
    const totalMins = Math.floor(diff / 60000);
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return `${hrs}h ${mins}m left`;
  };

  return (
    <div className="space-y-4">
      {/* ============================================================ */}
      {/* GLOBAL TOP-4 RICHEST STUDENTS LEADERBOARD                    */}
      {/* ============================================================ */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 border border-amber-400/35 specular-edge shadow-xl space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400/20 border border-amber-400/45 flex items-center justify-center text-amber-300">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-amber-300 font-bold block">
                Global Reserve Hall of Wealth
              </span>
              <h3 className="text-base sm:text-lg font-headline font-extrabold text-on-surface">
                Top 4 Richest Students Leaderboard
              </h3>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full glass-pill text-[10px] font-mono uppercase tracking-wider text-on-surface-variant">
            All Classes • Top 4 Only
          </span>
        </div>

        {topFourStudents.length === 0 ? (
          <p className="text-xs font-mono text-on-surface-variant">
            No active cardholders yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {topFourStudents.map((st, idx) => {
              const style = rankStyles[idx] || rankStyles[3];
              const isMe = highlightStudentId === st.id;
              const shortName = formatLeaderboardShortName(st);
              return (
                <div
                  key={st.id}
                  className={`rounded-2xl p-4 border transition-all flex flex-col justify-between gap-3 ${
                    style.cardBorder
                  } ${isMe ? 'ring-2 ring-primary-container' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-extrabold tracking-wider shadow-sm ${style.badgeBg}`}
                    >
                      #{idx + 1} • {style.place}
                    </span>
                    {idx === 0 && <Trophy className="w-4 h-4 text-amber-300 shrink-0" />}
                  </div>

                  <div>
                    <p className="text-base font-headline font-extrabold text-on-surface truncate">
                      {shortName}
                    </p>
                    <p
                      className={`text-lg font-mono font-black tracking-tight mt-0.5 ${style.moneyColor}`}
                    >
                      E$ {st.currentBalance.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* BEST 2 DRAWINGS SHOWCASE (48-HOUR GALLERY BELOW LEADERBOARD) */}
      {/* ============================================================ */}
      {activeDrawings.length > 0 && (
        <div className="glass-panel rounded-3xl p-5 sm:p-6 border border-fuchsia-400/40 specular-edge shadow-xl space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-fuchsia-500/20 border border-fuchsia-400/45 flex items-center justify-center text-fuchsia-300">
                <Palette className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-fuchsia-300 font-bold block">
                  15th Monthly Drawing Time Champions
                </span>
                <h3 className="text-base sm:text-lg font-headline font-extrabold text-on-surface">
                  Best 2 Student Drawings Showcase
                </h3>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-fuchsia-500/15 border border-fuchsia-400/35 text-[10px] font-mono text-fuchsia-200 font-bold">
              Featured for 48 Hours
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeDrawings.map((drawing, idx) => {
              const artistLabel =
                drawing.displayShortName ||
                formatLeaderboardShortName({ name: drawing.studentName });
              return (
                <div
                  key={drawing.id}
                  className="glass-well rounded-2xl overflow-hidden border border-fuchsia-400/30 flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => setZoomedDrawing(drawing)}
                    className="relative group w-full h-52 bg-black/50 overflow-hidden cursor-pointer"
                  >
                    <img
                      src={drawing.photoDataUrl}
                      alt={`${drawing.category} drawing by ${artistLabel}`}
                      className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/75 border border-amber-400/50 text-amber-300 text-[10px] font-mono font-extrabold flex items-center gap-1">
                      <Trophy className="w-3 h-3" />
                      Winner #{idx + 1} • {drawing.category}
                    </span>
                    <span className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded-lg bg-black/70 text-white text-[10px] font-mono flex items-center gap-1 opacity-85 group-hover:opacity-100">
                      <ZoomIn className="w-3 h-3" />
                      View Full
                    </span>
                  </button>

                  <div className="p-3.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-headline font-extrabold text-on-surface">
                        Artist: {artistLabel}
                      </p>
                      <p className="text-[11px] font-mono text-emerald-300 font-bold">
                        Prompt: &ldquo;{drawing.category}&rdquo; • Prize Won: +E$3,000
                      </p>
                    </div>
                    <div className="px-2.5 py-1 rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/30 text-[10px] font-mono text-fuchsia-200 flex items-center gap-1 shrink-0">
                      <Clock className="w-3 h-3" />
                      <span>{formatRemainingHours(drawing.expiresAt)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Fullscreen Artwork Lightbox */}
      {zoomedDrawing && (
        <div
          className="fixed inset-0 z-[90] bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setZoomedDrawing(null)}
        >
          <div
            className="max-w-3xl w-full glass-panel rounded-3xl p-4 sm:p-6 border border-fuchsia-400/40 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-fuchsia-300 font-bold block">
                  Featured Drawing Winner • Category: {zoomedDrawing.category}
                </span>
                <h4 className="text-base font-headline font-extrabold text-white">
                  Artist:{' '}
                  {zoomedDrawing.displayShortName ||
                    formatLeaderboardShortName({ name: zoomedDrawing.studentName })}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setZoomedDrawing(null)}
                className="w-9 h-9 rounded-xl glass-pill flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black/60 rounded-2xl p-2 max-h-[72vh] flex items-center justify-center overflow-hidden">
              <img
                src={zoomedDrawing.photoDataUrl}
                alt={zoomedDrawing.category}
                className="max-h-[68vh] w-auto object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
