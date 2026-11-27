import React from 'react';
import { UnoGemId } from '../types';
import { getUnoGemTier } from '../utils/studentFormatters';

interface UnoGemBadgeProps {
  netWins?: number;
  gemIdOverride?: UnoGemId;
  size?: 'xs' | 'sm' | 'md';
  showWins?: boolean;
  hideIfUnranked?: boolean;
}

const GEM_PALETTES: Record<
  UnoGemId,
  { top: string; left: string; right: string; center: string; stroke: string }
> = {
  unranked: {
    top: '#cbd5e1',
    left: '#64748b',
    right: '#475569',
    center: '#94a3b8',
    stroke: '#e2e8f0',
  },
  bronze: {
    top: '#fdba74',
    left: '#d97706',
    right: '#92400e',
    center: '#f59e0b',
    stroke: '#fed7aa',
  },
  iron: {
    top: '#f1f5f9',
    left: '#94a3b8',
    right: '#475569',
    center: '#cbd5e1',
    stroke: '#ffffff',
  },
  platinum: {
    top: '#bae6fd',
    left: '#38bdf8',
    right: '#0369a1',
    center: '#7dd3fc',
    stroke: '#e0f2fe',
  },
  gold: {
    top: '#fef08a',
    left: '#eab308',
    right: '#a16207',
    center: '#facc15',
    stroke: '#fef9c3',
  },
  silver: {
    top: '#ffffff',
    left: '#cbd5e1',
    right: '#6366f1',
    center: '#e2e8f0',
    stroke: '#ffffff',
  },
  ruby: {
    top: '#fecdd3',
    left: '#f43f5e',
    right: '#9f1239',
    center: '#fb7185',
    stroke: '#ffe4e6',
  },
  emerald: {
    top: '#a7f3d0',
    left: '#10b981',
    right: '#065f46',
    center: '#34d399',
    stroke: '#d1fae5',
  },
  diamond: {
    top: '#ffffff',
    left: '#22d3ee',
    right: '#a855f7',
    center: '#67e8f9',
    stroke: '#ffffff',
  },
};

export const UnoGemIcon: React.FC<{ gemId: UnoGemId; className?: string }> = ({
  gemId,
  className = 'w-4 h-4',
}) => {
  const p = GEM_PALETTES[gemId] || GEM_PALETTES.unranked;
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <polygon points="6,3 18,3 22,9 12,21 2,9" fill={p.center} stroke={p.stroke} strokeWidth="1.2" />
      <polygon points="6,3 18,3 15,9 9,9" fill={p.top} opacity="0.92" />
      <polygon points="2,9 9,9 12,21" fill={p.left} opacity="0.88" />
      <polygon points="22,9 15,9 12,21" fill={p.right} opacity="0.88" />
      <polygon points="9,9 15,9 12,21" fill={p.center} />
    </svg>
  );
};

export const UnoGemBadge: React.FC<UnoGemBadgeProps> = ({
  netWins = 0,
  gemIdOverride,
  size = 'sm',
  showWins = false,
  hideIfUnranked = false,
}) => {
  const tier = getUnoGemTier(netWins);
  const effectiveId = gemIdOverride || tier.id;

  if (hideIfUnranked && effectiveId === 'unranked') {
    return null;
  }

  const sizeClasses =
    size === 'xs'
      ? 'px-2 py-0.5 text-[9.5px] gap-1'
      : size === 'md'
      ? 'px-3 py-1 text-xs gap-1.5'
      : 'px-2.5 py-0.5 text-[10.5px] gap-1.5';

  const iconSize = size === 'xs' ? 'w-3 h-3' : size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

  return (
    <span
      className={`inline-flex items-center rounded-full border font-mono font-extrabold uppercase tracking-wider backdrop-blur-md ${sizeClasses} ${tier.badgeClasses}`}
      style={{ boxShadow: tier.glowShadow }}
      title={`UNO Ranked Standing: ${tier.name} (${netWins} net wins • E$${tier.matchReward}/win)`}
    >
      <UnoGemIcon gemId={effectiveId} className={`${iconSize} shrink-0`} />
      <span>{tier.name}</span>
      {showWins && <span className="opacity-75 font-normal">({netWins}W)</span>}
    </span>
  );
};
