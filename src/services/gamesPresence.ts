import { RealtimeChannel } from '@supabase/supabase-js';
import { UnoGemId } from '../types';
import { getSupabaseClient } from './cloudSync';

export interface OnlineGameStudent {
  studentId: string;
  displayName: string;
  className?: string;
  activeGame: 'uno' | 'chess';
  unoGemId: UnoGemId;
  chessGemId: UnoGemId;
  onlineAt: string;
}

const GAMES_PRESENCE_CHANNEL = 'esl_atm_games_presence_v1';

/**
 * Tracks which students are currently online inside the Games Arena
 * using Supabase Realtime Presence (with automatic disconnect cleanup)
 * plus BroadcastChannel fallback for local same-browser tabs.
 */
export function subscribeToGamesPresence(
  me: OnlineGameStudent,
  onPresenceChange: (onlineStudents: OnlineGameStudent[]) => void,
  dbUrl?: string,
  supabaseKey?: string
): { updateGame: (activeGame: 'uno' | 'chess') => void; close: () => void } {
  let closed = false;
  let sbChannel: RealtimeChannel | null = null;
  let bc: BroadcastChannel | null = null;
  let currentMe = { ...me };
  const localMap = new Map<string, OnlineGameStudent>();
  localMap.set(currentMe.studentId, currentMe);

  const emitCombined = (presenceState?: Record<string, unknown[]>) => {
    if (closed) return;
    const byId = new Map<string, OnlineGameStudent>();
    byId.set(currentMe.studentId, currentMe);

    if (presenceState) {
      for (const entries of Object.values(presenceState)) {
        if (!Array.isArray(entries)) continue;
        for (const item of entries) {
          const p = item as Partial<OnlineGameStudent>;
          if (p && p.studentId && p.displayName) {
            byId.set(p.studentId, p as OnlineGameStudent);
          }
        }
      }
    }

    for (const [id, st] of localMap.entries()) {
      if (!byId.has(id)) byId.set(id, st);
    }

    const list = Array.from(byId.values()).sort((a, b) =>
      a.studentId === currentMe.studentId
        ? -1
        : b.studentId === currentMe.studentId
        ? 1
        : a.displayName.localeCompare(b.displayName)
    );
    onPresenceChange(list);
  };

  // Emit self immediately
  emitCombined();

  try {
    bc = new BroadcastChannel(`local_${GAMES_PRESENCE_CHANNEL}`);
    bc.onmessage = (ev) => {
      if (closed || !ev.data) return;
      if (ev.data.type === 'PING' && ev.data.student) {
        const st = ev.data.student as OnlineGameStudent;
        localMap.set(st.studentId, st);
        emitCombined();
      } else if (ev.data.type === 'LEAVE' && ev.data.studentId) {
        localMap.delete(ev.data.studentId);
        emitCombined();
      }
    };
    bc.postMessage({ type: 'PING', student: currentMe });
  } catch {
    // ignore
  }

  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (supabase) {
    try {
      sbChannel = supabase.channel(GAMES_PRESENCE_CHANNEL, {
        config: {
          presence: { key: currentMe.studentId },
        },
      });

      sbChannel
        .on('presence', { event: 'sync' }, () => {
          if (closed || !sbChannel) return;
          emitCombined(sbChannel.presenceState());
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED' && sbChannel && !closed) {
            sbChannel.track(currentMe).catch(() => {});
          }
        });
    } catch {
      // ignore
    }
  }

  return {
    updateGame: (activeGame: 'uno' | 'chess') => {
      currentMe = { ...currentMe, activeGame, onlineAt: new Date().toISOString() };
      localMap.set(currentMe.studentId, currentMe);
      emitCombined(sbChannel?.presenceState());
      try {
        bc?.postMessage({ type: 'PING', student: currentMe });
      } catch {}
      if (sbChannel) {
        sbChannel.track(currentMe).catch(() => {});
      }
    },
    close: () => {
      closed = true;
      try {
        bc?.postMessage({ type: 'LEAVE', studentId: currentMe.studentId });
        bc?.close();
      } catch {}
      if (sbChannel && supabase) {
        try {
          sbChannel.untrack();
          supabase.removeChannel(sbChannel);
        } catch {}
      }
    },
  };
}
