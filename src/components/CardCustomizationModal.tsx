import React, { useEffect, useState } from 'react';
import {
  X,
  Palette,
  Award,
  Sparkles,
  Check,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  CardDesignTheme,
  CardTexture,
  CustomBadgeColor,
  Student,
  StudentCustomBadge,
  TeacherSettings,
} from '../types';
import {
  CARD_DESIGN_THEMES,
  CARD_TEXTURES,
  CUSTOM_BADGE_COLOR_STYLES,
  PRESET_PERFORMANCE_BADGES,
  formatLeaderboardShortName,
} from '../utils/studentFormatters';
import { CreditCardVisual } from './CreditCardVisual';

interface CardCustomizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: Student | null;
  students: Student[];
  settings: TeacherSettings;
  onSaveCustomization: (
    studentId: string,
    updates: {
      cardDesignTheme: CardDesignTheme;
      cardTexture?: CardTexture;
      customCardBadge: StudentCustomBadge | null;
      leaderboardDisplayName?: string;
    }
  ) => void;
}

const EMOJI_CHOICES = [
  '🌟',
  '👑',
  '🔥',
  '💎',
  '🏆',
  '🚀',
  '🎨',
  '⚡',
  '🎯',
  '🛡️',
  '🦁',
  '🦋',
  '🧠',
  '🎖️',
];

export const CardCustomizationModal: React.FC<CardCustomizationModalProps> = ({
  isOpen,
  onClose,
  student,
  students,
  settings,
  onSaveCustomization,
}) => {
  const [selectedStudentId, setSelectedStudentId] = useState<string>(student?.id || '');
  const activeStudent =
    students.find((s) => s.id === selectedStudentId) || student || students[0] || null;

  const [selectedTheme, setSelectedTheme] = useState<CardDesignTheme>(
    activeStudent?.cardDesignTheme || 'sapphire'
  );
  const [selectedTexture, setSelectedTexture] = useState<CardTexture>(
    activeStudent?.cardTexture || 'none'
  );
  const [hasBadge, setHasBadge] = useState<boolean>(Boolean(activeStudent?.customCardBadge));
  const [badgeTitle, setBadgeTitle] = useState<string>(
    activeStudent?.customCardBadge?.title || 'STAR SPEAKER'
  );
  const [badgeIcon, setBadgeIcon] = useState<string>(
    activeStudent?.customCardBadge?.icon || '🌟'
  );
  const [badgeColor, setBadgeColor] = useState<CustomBadgeColor>(
    activeStudent?.customCardBadge?.color || 'gold'
  );
  const [badgeReason, setBadgeReason] = useState<string>(
    activeStudent?.customCardBadge?.reason || ''
  );
  const [leaderboardOverride, setLeaderboardOverride] = useState<string>(
    activeStudent?.leaderboardDisplayName || ''
  );

  useEffect(() => {
    if (student) {
      setSelectedStudentId(student.id);
    }
  }, [student]);

  useEffect(() => {
    if (!activeStudent) return;
    setSelectedTheme(activeStudent.cardDesignTheme || 'sapphire');
    setSelectedTexture(activeStudent.cardTexture || 'none');
    setHasBadge(Boolean(activeStudent.customCardBadge));
    setBadgeTitle(activeStudent.customCardBadge?.title || 'STAR SPEAKER');
    setBadgeIcon(activeStudent.customCardBadge?.icon || '🌟');
    setBadgeColor(activeStudent.customCardBadge?.color || 'gold');
    setBadgeReason(activeStudent.customCardBadge?.reason || '');
    setLeaderboardOverride(activeStudent.leaderboardDisplayName || '');
  }, [activeStudent?.id]);

  if (!isOpen || !activeStudent) return null;

  const previewBadge: StudentCustomBadge | null =
    hasBadge && badgeTitle.trim().length > 0
      ? {
          title: badgeTitle.trim().toUpperCase(),
          icon: badgeIcon || '🌟',
          color: badgeColor,
          reason: badgeReason.trim() || undefined,
          grantedAt: new Date().toISOString(),
        }
      : null;

  const previewStudent: Student = {
    ...activeStudent,
    cardDesignTheme: selectedTheme,
    cardTexture: selectedTexture,
    customCardBadge: previewBadge,
    leaderboardDisplayName: leaderboardOverride.trim() || undefined,
  };

  const autoShortName = formatLeaderboardShortName({
    name: activeStudent.name,
    leaderboardDisplayName: undefined,
  });

  const handleApplyPreset = (preset: StudentCustomBadge) => {
    setHasBadge(true);
    setBadgeTitle(preset.title);
    setBadgeIcon(preset.icon);
    setBadgeColor(preset.color);
    setBadgeReason(preset.reason || '');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCustomization(activeStudent.id, {
      cardDesignTheme: selectedTheme,
      cardTexture: selectedTexture,
      customCardBadge: previewBadge,
      leaderboardDisplayName: leaderboardOverride.trim() || undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <form
        onSubmit={handleSave}
        className="w-full max-w-4xl max-h-[92vh] flex flex-col glass-panel rounded-3xl border border-primary-container/35 shadow-2xl specular-edge overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-outline-variant/25 flex items-center justify-between gap-4 bg-surface-container-low/60">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-purple-300">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-purple-300 font-bold block">
                SmartPass Aesthetic &amp; Honor Studio
              </span>
              <h2 className="text-lg font-headline font-extrabold text-on-surface">
                Customize Student Card Color &amp; Performance Badge
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl glass-pill flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Live Card Preview & Student Switcher */}
          <div className="lg:col-span-5 space-y-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant font-bold block">
                Target Student
              </label>
              <select
                value={activeStudent.id}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full glass-well rounded-xl px-3.5 py-2.5 text-xs font-headline font-bold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
              >
                {students
                  .filter((s) => s.cardStatus !== 'delisted')
                  .map((s) => (
                    <option key={s.id} value={s.id} className="bg-slate-900 text-white">
                      {s.name} ({s.className || 'General'})
                    </option>
                  ))}
              </select>
            </div>

            <div className="glass-well rounded-2xl p-4 border border-outline-variant/25 space-y-3">
              <span className="text-[10px] font-mono uppercase tracking-widest text-primary-container font-bold block">
                Live Student App Preview (With Above-Card Badges)
              </span>
              <CreditCardVisual
                student={previewStudent}
                settings={settings}
                interactive={true}
                compact={true}
              />
            </div>

            {/* Optional Leaderboard Short Name Override */}
            <div className="glass-well rounded-2xl p-4 border border-outline-variant/20 space-y-2">
              <label className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant font-bold flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-cyan-400" />
                Leaderboard Name Preview
              </label>
              <input
                type="text"
                value={leaderboardOverride}
                onChange={(e) => setLeaderboardOverride(e.target.value)}
                placeholder={`Auto: ${autoShortName}`}
                maxLength={22}
                className="w-full bg-black/30 border border-outline-variant/30 rounded-xl px-3 py-2 text-xs font-mono text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-cyan-400"
              />
              <p className="text-[10px] font-mono text-on-surface-variant">
                Appears on Top-4 Richest Leaderboard as:{' '}
                <strong className="text-cyan-300">
                  {formatLeaderboardShortName(previewStudent)}
                </strong>
              </p>
            </div>
          </div>

          {/* Right Column: Color Skins & Custom Performance Badge */}
          <div className="lg:col-span-7 space-y-5">
            {/* 1. Card Holographic Color Skin */}
            <div className="glass-well rounded-2xl p-4 border border-outline-variant/25 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-headline font-extrabold text-on-surface flex items-center gap-2">
                  <Palette className="w-4 h-4 text-purple-400" />
                  1. Holographic Card Color Skin (12 Finishes)
                </span>
                <span className="text-[11px] font-mono text-purple-300 font-bold">
                  {CARD_DESIGN_THEMES[selectedTheme]?.label}
                </span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {(Object.keys(CARD_DESIGN_THEMES) as CardDesignTheme[]).map((themeKey) => {
                  const cfg = CARD_DESIGN_THEMES[themeKey];
                  const isSelected = selectedTheme === themeKey;
                  return (
                    <button
                      key={themeKey}
                      type="button"
                      onClick={() => setSelectedTheme(themeKey)}
                      className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                        isSelected
                          ? 'border-primary-container bg-primary-container/15 ring-1 ring-primary-container'
                          : 'border-outline-variant/25 bg-surface-container-low/50 hover:border-outline-variant/60'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-lg shrink-0 border border-white/30 ${cfg.swatch}`}
                      />
                      <span className="text-[10.5px] font-headline font-bold text-on-surface truncate">
                        {cfg.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 1B. Card Surface Texture Finish */}
            <div className="glass-well rounded-2xl p-4 border border-outline-variant/25 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-headline font-extrabold text-on-surface flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-400" />
                  Surface Texture Overlay (Honor Recognition Finish)
                </span>
                <span className="text-[11px] font-mono text-cyan-300 font-bold">
                  {CARD_TEXTURES[selectedTexture]?.label || 'Classic Smooth'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(Object.keys(CARD_TEXTURES) as CardTexture[]).map((texKey) => {
                  const tex = CARD_TEXTURES[texKey];
                  const isSelected = selectedTexture === texKey;
                  return (
                    <button
                      key={texKey}
                      type="button"
                      onClick={() => setSelectedTexture(texKey)}
                      className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                        isSelected
                          ? 'border-cyan-400 bg-cyan-500/15 ring-1 ring-cyan-400'
                          : 'border-outline-variant/25 bg-surface-container-low/50 hover:border-outline-variant/60'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-lg shrink-0 border border-white/30 bg-slate-800"
                        style={
                          texKey !== 'none'
                            ? {
                                backgroundImage: tex.backgroundImage,
                                backgroundSize: tex.backgroundSize,
                              }
                            : undefined
                        }
                      />
                      <span className="text-[10.5px] font-headline font-bold text-on-surface truncate">
                        {tex.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Above-Card Custom Performance Badge */}
            <div className="glass-well rounded-2xl p-4 border border-outline-variant/25 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-headline font-extrabold text-on-surface flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-400" />
                  2. Performance Honor Badge (Displayed Above Credit Card)
                </span>
                {hasBadge ? (
                  <button
                    type="button"
                    onClick={() => setHasBadge(false)}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-300 text-[10px] font-mono font-bold flex items-center gap-1 cursor-pointer hover:bg-rose-500/25"
                  >
                    <Trash2 className="w-3 h-3" />
                    Remove Badge
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setHasBadge(true)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-mono font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    Enable Badge
                  </button>
                )}
              </div>

              {/* Quick 1-Click Presets */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-on-surface-variant block">
                  Quick Performance Presets (1-Click):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_PERFORMANCE_BADGES.map((preset) => (
                    <button
                      key={preset.title}
                      type="button"
                      onClick={() => handleApplyPreset(preset)}
                      className="px-2.5 py-1 rounded-full glass-pill text-[10.5px] font-headline font-bold text-on-surface hover:border-amber-400/60 flex items-center gap-1 cursor-pointer"
                    >
                      <span>{preset.icon}</span>
                      <span>{preset.title}</span>
                    </button>
                  ))}
                </div>
              </div>

              {hasBadge && (
                <div className="space-y-3 pt-2 border-t border-outline-variant/20">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase tracking-wider text-on-surface-variant font-bold block">
                        Custom Badge Title
                      </label>
                      <input
                        type="text"
                        required={hasBadge}
                        maxLength={28}
                        value={badgeTitle}
                        onChange={(e) => setBadgeTitle(e.target.value)}
                        placeholder="e.g. FLUENCY CHAMPION"
                        className="w-full bg-black/30 border border-outline-variant/35 rounded-xl px-3 py-2 text-xs font-mono font-bold uppercase text-on-surface focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase tracking-wider text-on-surface-variant font-bold block">
                        Badge Glow Color
                      </label>
                      <select
                        value={badgeColor}
                        onChange={(e) => setBadgeColor(e.target.value as CustomBadgeColor)}
                        className="w-full bg-black/30 border border-outline-variant/35 rounded-xl px-3 py-2 text-xs font-headline font-bold text-on-surface focus:outline-none focus:border-amber-400"
                      >
                        {(Object.keys(CUSTOM_BADGE_COLOR_STYLES) as CustomBadgeColor[]).map(
                          (cKey) => (
                            <option key={cKey} value={cKey} className="bg-slate-900 text-white">
                              {CUSTOM_BADGE_COLOR_STYLES[cKey].label}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                  </div>

                  {/* Emoji Icon Picker */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase tracking-wider text-on-surface-variant font-bold block">
                      Badge Emblem Icon
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {EMOJI_CHOICES.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setBadgeIcon(em)}
                          className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm border transition-all cursor-pointer ${
                            badgeIcon === em
                              ? 'bg-amber-400/25 border-amber-400 scale-105'
                              : 'bg-black/25 border-outline-variant/25 hover:border-outline-variant/60'
                          }`}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase tracking-wider text-on-surface-variant font-bold block">
                      Teacher Commendation Note (Optional)
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={badgeReason}
                      onChange={(e) => setBadgeReason(e.target.value)}
                      placeholder="e.g. Awarded for top speaking score in November!"
                      className="w-full bg-black/30 border border-outline-variant/35 rounded-xl px-3 py-2 text-xs text-on-surface focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-outline-variant/25 bg-surface-container-low/70 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl glass-pill text-xs font-headline font-bold text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="liquid-button-primary px-5 py-2.5 rounded-xl text-xs font-headline font-bold flex items-center gap-2 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Save Card &amp; Badge to Student App</span>
          </button>
        </div>
      </form>
    </div>
  );
};
