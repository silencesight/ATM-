import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Gamepad2,
  Swords,
  Users,
  Trophy,
  Plus,
  LogOut,
  Bot,
  RotateCw,
  RotateCcw,
  Flame,
  Lock,
  Sparkles,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Play,
  AlertTriangle,
} from 'lucide-react';
import { Student, TeacherSettings } from '../../types';
import {
  UNO_GEM_TIERS,
  formatLeaderboardShortName,
  getNextUnoGemTier,
  getUnoGemTier,
} from '../../utils/studentFormatters';
import { UnoGemBadge, UnoGemIcon } from '../UnoGemBadge';
import {
  LobbySignalMessage,
  RoomSignalMessage,
  UNO_TURN_DURATION_MS,
  UnoActiveColor,
  UnoCard,
  UnoPlayer,
  UnoRealtimeBus,
  UnoRoomState,
  UnoRoomSummary,
  applyCatchMissedUno,
  applyDrawCardMove,
  applyPlayCardMove,
  applyShoutUno,
  canPlayUnoCard,
  chooseSmartBotMove,
  createAiBotPlayer,
  createUnoChannelBus,
  generateRoomCode,
  startUnoRound,
} from '../../services/unoRealtime';

interface UnoArenaViewProps {
  student: Student;
  settings: TeacherSettings;
  onRecordMatchOutcome: (outcome: {
    matchId: string;
    mode: 'ranked' | 'custom';
    won: boolean;
    rewardEarned: number;
  }) => Promise<void> | void;
}

const LOBBY_CHANNEL = 'esl_atm_uno_lobby_v1';

const COLOR_STYLES: Record<
  UnoActiveColor,
  { bg: string; border: string; text: string; ring: string; label: string }
> = {
  red: {
    bg: 'bg-gradient-to-br from-rose-500 to-red-700',
    border: 'border-rose-300',
    text: 'text-rose-300',
    ring: 'ring-rose-400',
    label: 'RED',
  },
  blue: {
    bg: 'bg-gradient-to-br from-sky-500 to-blue-700',
    border: 'border-sky-300',
    text: 'text-sky-300',
    ring: 'ring-sky-400',
    label: 'BLUE',
  },
  green: {
    bg: 'bg-gradient-to-br from-emerald-500 to-green-700',
    border: 'border-emerald-300',
    text: 'text-emerald-300',
    ring: 'ring-emerald-400',
    label: 'GREEN',
  },
  yellow: {
    bg: 'bg-gradient-to-br from-amber-400 to-yellow-600',
    border: 'border-yellow-200',
    text: 'text-amber-300',
    ring: 'ring-amber-400',
    label: 'YELLOW',
  },
};

function renderCardLabel(card: UnoCard): { center: string; corner: string } {
  switch (card.value) {
    case 'skip':
      return { center: '⊘', corner: 'SKIP' };
    case 'reverse':
      return { center: '⇄', corner: 'REV' };
    case 'draw2':
      return { center: '+2', corner: '+2' };
    case 'wild':
      return { center: '★', corner: 'WILD' };
    case 'wild4':
      return { center: '+4', corner: 'W+4' };
    default:
      return { center: card.value, corner: card.value };
  }
}

const UnoCardVisual: React.FC<{
  card: UnoCard;
  playable?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
}> = ({ card, playable = false, disabled = false, size = 'md', onClick }) => {
  const { center, corner } = renderCardLabel(card);
  const bgClass =
    card.color === 'wild'
      ? 'bg-gradient-to-br from-rose-500 via-purple-600 to-cyan-500 border-white/80'
      : `${COLOR_STYLES[card.color].bg} ${COLOR_STYLES[card.color].border}`;

  const dims =
    size === 'lg'
      ? 'w-24 h-36 rounded-2xl'
      : size === 'sm'
      ? 'w-14 h-20 rounded-xl'
      : 'w-16 sm:w-20 h-24 sm:h-28 rounded-xl';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`relative ${dims} border-2 shadow-xl text-white font-headline select-none flex flex-col justify-between p-1.5 transition-all ${bgClass} ${
        playable && !disabled
          ? 'cursor-pointer hover:-translate-y-2.5 hover:scale-105 ring-2 ring-white/90 shadow-[0_8px_22px_rgba(255,255,255,0.28)]'
          : disabled
          ? 'opacity-55 cursor-not-allowed'
          : 'cursor-pointer'
      }`}
    >
      <span className="text-[10px] font-mono font-black leading-none self-start drop-shadow">
        {corner}
      </span>
      <div className="w-full my-auto py-1 rounded-full bg-black/25 border border-white/30 flex items-center justify-center">
        <span
          className={`${
            size === 'lg' ? 'text-3xl' : 'text-xl sm:text-2xl'
          } font-black tracking-tighter drop-shadow`}
        >
          {center}
        </span>
      </div>
      <span className="text-[10px] font-mono font-black leading-none self-end rotate-180 drop-shadow">
        {corner}
      </span>
    </button>
  );
};

export const UnoArenaView: React.FC<UnoArenaViewProps> = ({
  student,
  settings,
  onRecordMatchOutcome,
}) => {
  const isArenaOpen = settings.unoArenaOpen !== false;
  const myShortName = useMemo(() => formatLeaderboardShortName(student), [student]);
  const myNetWins = student.unoStats?.rankedNetWins || 0;
  const myGemTier = useMemo(() => getUnoGemTier(myNetWins), [myNetWins]);
  const nextGemTier = useMemo(() => getNextUnoGemTier(myNetWins), [myNetWins]);

  const [showGemRoadmap, setShowGemRoadmap] = useState(false);
  const [openRooms, setOpenRooms] = useState<Record<string, UnoRoomSummary>>({});
  const [customMaxPlayers, setCustomMaxPlayers] = useState<number>(10);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [isSearchingRanked, setIsSearchingRanked] = useState(false);
  const [copiedRoomCode, setCopiedRoomCode] = useState(false);

  // Active Room State
  const [room, setRoom] = useState<UnoRoomState | null>(null);
  const roomRef = useRef<UnoRoomState | null>(null);
  roomRef.current = room;

  const lobbyBusRef = useRef<UnoRealtimeBus<LobbySignalMessage> | null>(null);
  const roomBusRef = useRef<UnoRealtimeBus<RoomSignalMessage> | null>(null);
  const settledMatchIdsRef = useRef<Set<string>>(new Set());

  // Wild card color chooser pending card UID
  const [pendingWildCardUid, setPendingWildCardUid] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Tick every 500ms for turn timer & pruning stale lobby rooms
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      setOpenRooms((prev) => {
        let changed = false;
        const next: Record<string, UnoRoomSummary> = {};
        for (const [k, summary] of Object.entries(prev) as [string, UnoRoomSummary][]) {
          if (now - summary.updatedAtMs < 9000 && summary.status === 'waiting') {
            next[k] = summary;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 500);
    return () => clearInterval(id);
  }, []);

  // Connect to global UNO Lobby Discovery channel
  useEffect(() => {
    const bus = createUnoChannelBus<LobbySignalMessage>(
      LOBBY_CHANNEL,
      (msg) => {
        if (msg.type === 'LOBBY_ANNOUNCE') {
          if (msg.summary.status === 'waiting') {
            setOpenRooms((prev) => ({
              ...prev,
              [msg.summary.roomId]: { ...msg.summary, updatedAtMs: Date.now() },
            }));
          } else {
            setOpenRooms((prev) => {
              if (!prev[msg.summary.roomId]) return prev;
              const copy = { ...prev };
              delete copy[msg.summary.roomId];
              return copy;
            });
          }
        } else if (msg.type === 'LOBBY_CLOSED') {
          setOpenRooms((prev) => {
            if (!prev[msg.roomId]) return prev;
            const copy = { ...prev };
            delete copy[msg.roomId];
            return copy;
          });
        } else if (msg.type === 'LOBBY_DISCOVER') {
          const cur = roomRef.current;
          if (cur && cur.hostId === student.id && cur.status === 'waiting') {
            bus.send({
              type: 'LOBBY_ANNOUNCE',
              summary: buildSummary(cur),
            });
          }
        }
      },
      settings.cloudDatabaseUrl,
      settings.cloudSupabaseKey
    );

    lobbyBusRef.current = bus;
    bus.send({ type: 'LOBBY_DISCOVER' });

    return () => {
      bus.close();
      lobbyBusRef.current = null;
    };
  }, [student.id, settings.cloudDatabaseUrl, settings.cloudSupabaseKey]);

  const buildSummary = (r: UnoRoomState): UnoRoomSummary => {
    const hostPlayer = r.players.find((p) => p.id === r.hostId);
    return {
      roomId: r.roomId,
      roomCode: r.roomCode,
      mode: r.mode,
      hostId: r.hostId,
      hostName: hostPlayer?.displayName || 'Host',
      playerCount: r.players.length,
      humanCount: r.players.filter((p) => !p.isBot).length,
      maxPlayers: r.maxPlayers,
      status: r.status,
      updatedAtMs: Date.now(),
    };
  };

  // Host periodic lobby heartbeat while room is waiting
  useEffect(() => {
    if (!room || room.hostId !== student.id) return;
    if (room.status !== 'waiting') {
      lobbyBusRef.current?.send({ type: 'LOBBY_CLOSED', roomId: room.roomId });
      return;
    }

    const sendAnnounce = () => {
      const cur = roomRef.current;
      if (cur && cur.hostId === student.id && cur.status === 'waiting') {
        lobbyBusRef.current?.send({
          type: 'LOBBY_ANNOUNCE',
          summary: buildSummary(cur),
        });
      }
    };

    sendAnnounce();
    const id = window.setInterval(sendAnnounce, 2400);
    return () => clearInterval(id);
  }, [room?.roomId, room?.status, room?.players.length, student.id]);

  // Subscribe to specific Room Channel when inside a room
  const connectToRoomChannel = (targetRoomId: string) => {
    roomBusRef.current?.close();
    const bus = createUnoChannelBus<RoomSignalMessage>(
      `esl_atm_uno_room_${targetRoomId}`,
      (msg) => {
        const cur = roomRef.current;

        if (msg.type === 'ROOM_STATE_SYNC') {
          setRoom(msg.state);
          return;
        }

        if (msg.type === 'ROOM_DISBANDED') {
          setRoom(null);
          roomBusRef.current?.close();
          roomBusRef.current = null;
          setLobbyError('The host closed the UNO room.');
          return;
        }

        // Below intents are processed authoritatively by the Room Host
        if (!cur || cur.hostId !== student.id) return;

        let updated: UnoRoomState | null = null;

        if (msg.type === 'JOIN_REQUEST' && cur.status === 'waiting') {
          const exists = cur.players.some((p) => p.id === msg.player.id);
          if (!exists && cur.players.length < cur.maxPlayers) {
            updated = {
              ...cur,
              players: [
                ...cur.players,
                {
                  ...msg.player,
                  hand: [],
                  calledUno: false,
                },
              ],
              lastActionLog: `${msg.player.displayName} joined the lobby!`,
              updatedAtMs: Date.now(),
            };
          } else {
            // Re-sync existing state to rejoining client
            updated = { ...cur, updatedAtMs: Date.now() };
          }
        } else if (msg.type === 'LEAVE_ROOM') {
          const remaining = cur.players.filter((p) => p.id !== msg.playerId);
          const humanCount = remaining.filter((p) => !p.isBot).length;
          if (humanCount === 0) {
            setRoom(null);
            return;
          }
          updated = {
            ...cur,
            players: remaining,
            currentTurnIndex:
              cur.players.length > 0 ? cur.currentTurnIndex % remaining.length : 0,
            lastActionLog: 'A player left the table.',
            updatedAtMs: Date.now(),
          };
        } else if (msg.type === 'PLAY_CARD_INTENT') {
          updated = applyPlayCardMove(
            cur,
            msg.playerId,
            msg.cardUid,
            msg.chosenColor,
            msg.calledUno
          );
        } else if (msg.type === 'DRAW_CARD_INTENT') {
          updated = applyDrawCardMove(cur, msg.playerId);
        } else if (msg.type === 'SHOUT_UNO_INTENT') {
          updated = applyShoutUno(cur, msg.playerId);
        } else if (msg.type === 'CATCH_UNO_INTENT') {
          updated = applyCatchMissedUno(cur, msg.catcherId, msg.targetId);
        }

        if (updated) {
          setRoom(updated);
          bus.send({ type: 'ROOM_STATE_SYNC', state: updated });
        }
      },
      settings.cloudDatabaseUrl,
      settings.cloudSupabaseKey
    );

    roomBusRef.current = bus;
    return bus;
  };

  // Cleanup room channel on unmount
  useEffect(() => {
    return () => {
      const cur = roomRef.current;
      if (cur && roomBusRef.current) {
        if (cur.hostId === student.id) {
          roomBusRef.current.send({ type: 'ROOM_DISBANDED', roomId: cur.roomId });
          lobbyBusRef.current?.send({ type: 'LOBBY_CLOSED', roomId: cur.roomId });
        } else {
          roomBusRef.current.send({
            type: 'LEAVE_ROOM',
            roomId: cur.roomId,
            playerId: student.id,
          });
        }
        roomBusRef.current.close();
      }
    };
  }, [student.id]);

  // Host AI Bot Turn & Turn-Timeout Automation
  useEffect(() => {
    if (!room || room.status !== 'playing' || room.hostId !== student.id) return;

    const activePlayer = room.players[room.currentTurnIndex];
    if (!activePlayer) return;

    // 1. If active player is an AI Bot, execute smart move after ~1.1s natural delay
    if (activePlayer.isBot) {
      const timer = window.setTimeout(() => {
        const latest = roomRef.current;
        if (!latest || latest.status !== 'playing') return;
        const botNow = latest.players[latest.currentTurnIndex];
        if (!botNow || botNow.id !== activePlayer.id) return;

        const decision = chooseSmartBotMove(latest, botNow);
        const nextState =
          decision.action === 'play' && decision.cardUid
            ? applyPlayCardMove(
                latest,
                botNow.id,
                decision.cardUid,
                decision.chosenColor,
                decision.shoutUno
              )
            : applyDrawCardMove(latest, botNow.id);

        setRoom(nextState);
        roomBusRef.current?.send({ type: 'ROOM_STATE_SYNC', state: nextState });
      }, 1150);
      return () => clearTimeout(timer);
    }

    // 2. Human AFK Turn Timeout: auto-draw 1 card when deadline expires
    const msLeft = Math.max(250, room.turnDeadlineMs - Date.now());
    const timeoutId = window.setTimeout(() => {
      const latest = roomRef.current;
      if (!latest || latest.status !== 'playing') return;
      const stuckPlayer = latest.players[latest.currentTurnIndex];
      if (!stuckPlayer || stuckPlayer.id !== activePlayer.id) return;

      const nextState = applyDrawCardMove(latest, stuckPlayer.id);
      setRoom(nextState);
      roomBusRef.current?.send({ type: 'ROOM_STATE_SYNC', state: nextState });
    }, msLeft);

    return () => clearTimeout(timeoutId);
  }, [
    room?.status,
    room?.currentTurnIndex,
    room?.updatedAtMs,
    room?.hostId,
    student.id,
  ]);

  // Ranked 4-Human Auto-Start when Ranked Lobby hits 4 real players
  useEffect(() => {
    if (!room || room.status !== 'waiting' || room.mode !== 'ranked') return;
    if (room.hostId !== student.id) return;
    const humanCount = room.players.filter((p) => !p.isBot).length;
    if (humanCount >= 4) {
      const t = window.setTimeout(() => {
        const cur = roomRef.current;
        if (!cur || cur.status !== 'waiting') return;
        const started = startUnoRound(cur);
        setRoom(started);
        roomBusRef.current?.send({ type: 'ROOM_STATE_SYNC', state: started });
      }, 1200);
      return () => clearTimeout(t);
    }
  }, [room?.status, room?.mode, room?.players.length, room?.hostId, student.id]);

  // Record Match Outcome once when a match transitions to 'finished'
  useEffect(() => {
    if (!room || room.status !== 'finished' || !room.winnerId || !room.matchId) return;
    if (settledMatchIdsRef.current.has(room.matchId)) return;

    const amParticipant = room.players.some((p) => p.id === student.id && !p.isBot);
    const humanCount = room.players.filter((p) => !p.isBot).length;
    if (!amParticipant || humanCount < 2) return;

    settledMatchIdsRef.current.add(room.matchId);
    const didWin = room.winnerId === student.id;

    if (room.mode === 'ranked') {
      const currentTier = getUnoGemTier(student.unoStats?.rankedNetWins || 0);
      onRecordMatchOutcome({
        matchId: room.matchId,
        mode: 'ranked',
        won: didWin,
        rewardEarned: didWin ? currentTier.matchReward : 0,
      });
    } else if (room.mode === 'custom' && didWin) {
      onRecordMatchOutcome({
        matchId: room.matchId,
        mode: 'custom',
        won: true,
        rewardEarned: 10,
      });
    }
  }, [room?.status, room?.winnerId, room?.matchId, student.id]);

  const buildMyPlayerProfile = (): UnoPlayer => ({
    id: student.id,
    displayName: myShortName,
    avatarUrl: student.avatarUrl,
    gemId: myGemTier.id,
    netWins: myNetWins,
    isBot: false,
    hand: [],
    calledUno: false,
    joinedAt: Date.now(),
  });

  const handleCreateRoom = (mode: 'ranked' | 'custom', maxP: number) => {
    setLobbyError(null);
    const code = generateRoomCode();
    const roomId = `${mode}_${code}`;
    const me = buildMyPlayerProfile();
    const initialRoom: UnoRoomState = {
      roomId,
      roomCode: code,
      mode,
      hostId: student.id,
      maxPlayers: mode === 'ranked' ? 4 : Math.min(10, Math.max(2, maxP)),
      status: 'waiting',
      roundNumber: 0,
      matchId: '',
      players: [me],
      drawPile: [],
      discardPile: [],
      activeColor: 'red',
      currentTurnIndex: 0,
      direction: 1,
      turnDeadlineMs: 0,
      winnerId: null,
      lastActionLog: 'Waiting for classmates to join...',
      updatedAtMs: Date.now(),
    };

    connectToRoomChannel(roomId);
    setRoom(initialRoom);
  };

  const handleJoinExistingSummary = (summary: UnoRoomSummary) => {
    setLobbyError(null);
    const bus = connectToRoomChannel(summary.roomId);
    const me = buildMyPlayerProfile();
    // Set optimistic waiting skeleton until host replies with ROOM_STATE_SYNC
    setRoom({
      roomId: summary.roomId,
      roomCode: summary.roomCode,
      mode: summary.mode,
      hostId: summary.hostId,
      maxPlayers: summary.maxPlayers,
      status: 'waiting',
      roundNumber: 0,
      matchId: '',
      players: [me],
      drawPile: [],
      discardPile: [],
      activeColor: 'red',
      currentTurnIndex: 0,
      direction: 1,
      turnDeadlineMs: 0,
      winnerId: null,
      lastActionLog: `Connecting to ${summary.hostName}'s room...`,
      updatedAtMs: Date.now(),
    });

    // Send join request immediately and once more after 450ms to ensure WebSocket subscription is ready
    const joinPayload: RoomSignalMessage = {
      type: 'JOIN_REQUEST',
      roomId: summary.roomId,
      player: {
        id: me.id,
        displayName: me.displayName,
        avatarUrl: me.avatarUrl,
        gemId: me.gemId,
        netWins: me.netWins,
        isBot: false,
        joinedAt: me.joinedAt,
      },
    };
    bus.send(joinPayload);
    window.setTimeout(() => bus.send(joinPayload), 500);
  };

  const handleQuickRankedMatchmaking = () => {
    setLobbyError(null);
    setIsSearchingRanked(true);
    lobbyBusRef.current?.send({ type: 'LOBBY_DISCOVER' });

    window.setTimeout(() => {
      setIsSearchingRanked(false);
      // Check if an open waiting ranked room with space exists
      const candidates = (Object.values(openRooms) as UnoRoomSummary[]).filter(
        (r) =>
          r.mode === 'ranked' &&
          r.status === 'waiting' &&
          r.playerCount < 4 &&
          r.hostId !== student.id
      );

      if (candidates.length > 0) {
        handleJoinExistingSummary(candidates[0]);
      } else {
        handleCreateRoom('ranked', 4);
      }
    }, 900);
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCodeInput.trim().toUpperCase();
    if (cleaned.length !== 4) {
      setLobbyError('Enter a valid 4-character Room Code.');
      return;
    }

    const found = (Object.values(openRooms) as UnoRoomSummary[]).find(
      (r) => r.roomCode.toUpperCase() === cleaned && r.status === 'waiting'
    );
    if (found) {
      if (found.playerCount >= found.maxPlayers) {
        setLobbyError('That room is already full!');
        return;
      }
      handleJoinExistingSummary(found);
      setJoinCodeInput('');
      return;
    }

    // Direct channel probe for custom_<CODE> in case announce packet hasn't arrived yet
    handleJoinExistingSummary({
      roomId: `custom_${cleaned}`,
      roomCode: cleaned,
      mode: 'custom',
      hostId: '',
      hostName: 'Classmate',
      playerCount: 1,
      humanCount: 1,
      maxPlayers: 10,
      status: 'waiting',
      updatedAtMs: Date.now(),
    });
    setJoinCodeInput('');
  };

  const handleLeaveCurrentRoom = () => {
    if (!room) return;
    if (room.hostId === student.id) {
      roomBusRef.current?.send({ type: 'ROOM_DISBANDED', roomId: room.roomId });
      lobbyBusRef.current?.send({ type: 'LOBBY_CLOSED', roomId: room.roomId });
    } else {
      roomBusRef.current?.send({
        type: 'LEAVE_ROOM',
        roomId: room.roomId,
        playerId: student.id,
      });
    }
    roomBusRef.current?.close();
    roomBusRef.current = null;
    setRoom(null);
    setPendingWildCardUid(null);
  };

  const handleHostStartMatch = (fillBotsToFour = false) => {
    if (!room || room.hostId !== student.id) return;
    const humanCount = room.players.filter((p) => !p.isBot).length;
    if (humanCount < 2) {
      setLobbyError('At least 2 real classmates must be in the room to start!');
      return;
    }

    let targetRoom = room;
    if (fillBotsToFour && room.players.length < 4) {
      const botsNeeded = 4 - room.players.length;
      const newBots: UnoPlayer[] = [];
      for (let i = 0; i < botsNeeded; i++) {
        newBots.push(createAiBotPlayer(i + 1, myGemTier.id));
      }
      targetRoom = {
        ...room,
        players: [...room.players, ...newBots],
      };
    }

    const started = startUnoRound(targetRoom);
    setRoom(started);
    roomBusRef.current?.send({ type: 'ROOM_STATE_SYNC', state: started });
  };

  const handleHostAddBotInCustom = () => {
    if (!room || room.hostId !== student.id || room.status !== 'waiting') return;
    if (room.players.length >= room.maxPlayers) return;
    const botCount = room.players.filter((p) => p.isBot).length;
    const updated: UnoRoomState = {
      ...room,
      players: [...room.players, createAiBotPlayer(botCount + 1, 'bronze')],
      updatedAtMs: Date.now(),
    };
    setRoom(updated);
    roomBusRef.current?.send({ type: 'ROOM_STATE_SYNC', state: updated });
  };

  const dispatchOrApplyPlayCard = (cardUid: string, chosenColor?: UnoActiveColor) => {
    if (!room) return;
    setPendingWildCardUid(null);
    const me = room.players.find((p) => p.id === student.id);
    const autoUno = me?.calledUno || false;

    if (room.hostId === student.id) {
      const updated = applyPlayCardMove(room, student.id, cardUid, chosenColor, autoUno);
      setRoom(updated);
      roomBusRef.current?.send({ type: 'ROOM_STATE_SYNC', state: updated });
    } else {
      roomBusRef.current?.send({
        type: 'PLAY_CARD_INTENT',
        roomId: room.roomId,
        playerId: student.id,
        cardUid,
        chosenColor,
        calledUno: autoUno,
      });
    }
  };

  const handleClickMyCard = (card: UnoCard) => {
    if (!room || room.status !== 'playing') return;
    const isMyTurn = room.players[room.currentTurnIndex]?.id === student.id;
    if (!isMyTurn) return;

    const topCard = room.discardPile[room.discardPile.length - 1];
    if (!canPlayUnoCard(card, topCard, room.activeColor)) return;

    if (card.color === 'wild') {
      setPendingWildCardUid(card.uid);
      return;
    }

    dispatchOrApplyPlayCard(card.uid);
  };

  const handleDrawCard = () => {
    if (!room || room.status !== 'playing') return;
    const isMyTurn = room.players[room.currentTurnIndex]?.id === student.id;
    if (!isMyTurn) return;

    if (room.hostId === student.id) {
      const updated = applyDrawCardMove(room, student.id);
      setRoom(updated);
      roomBusRef.current?.send({ type: 'ROOM_STATE_SYNC', state: updated });
    } else {
      roomBusRef.current?.send({
        type: 'DRAW_CARD_INTENT',
        roomId: room.roomId,
        playerId: student.id,
      });
    }
  };

  const handleShoutUno = () => {
    if (!room || room.status !== 'playing') return;
    if (room.hostId === student.id) {
      const updated = applyShoutUno(room, student.id);
      setRoom(updated);
      roomBusRef.current?.send({ type: 'ROOM_STATE_SYNC', state: updated });
    } else {
      roomBusRef.current?.send({
        type: 'SHOUT_UNO_INTENT',
        roomId: room.roomId,
        playerId: student.id,
      });
    }
  };

  const handleCatchUno = (targetId: string) => {
    if (!room || room.status !== 'playing') return;
    if (room.hostId === student.id) {
      const updated = applyCatchMissedUno(room, student.id, targetId);
      setRoom(updated);
      roomBusRef.current?.send({ type: 'ROOM_STATE_SYNC', state: updated });
    } else {
      roomBusRef.current?.send({
        type: 'CATCH_UNO_INTENT',
        roomId: room.roomId,
        catcherId: student.id,
        targetId,
      });
    }
  };

  // =========================================================================
  // PAUSED BY TEACHER SCREEN
  // =========================================================================
  if (!isArenaOpen) {
    return (
      <div className="glass-panel rounded-3xl p-8 border border-amber-400/40 text-center space-y-4 specular-edge">
        <div className="w-16 h-16 rounded-2xl bg-amber-400/20 border border-amber-400/45 flex items-center justify-center text-amber-300 mx-auto">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-headline font-extrabold text-on-surface">
          UNO Arena Paused for Class Lesson
        </h2>
        <p className="text-xs font-mono text-on-surface-variant max-w-md mx-auto">
          Your Teacher has temporarily paused live UNO matches during lesson time. Your Ranked Gem
          standing is safely saved!
        </p>
        <div className="pt-2 flex justify-center">
          <UnoGemBadge netWins={myNetWins} size="md" showWins={true} />
        </div>
      </div>
    );
  }

  // =========================================================================
  // ACTIVE ROOM VIEW (WAITING LOBBY / LIVE GAME TABLE / FINISHED MODAL)
  // =========================================================================
  if (room) {
    const isHost = room.hostId === student.id;
    const humanCount = room.players.filter((p) => !p.isBot).length;
    const meInRoom = room.players.find((p) => p.id === student.id);
    const topCard = room.discardPile[room.discardPile.length - 1];
    const activeTurnPlayer = room.players[room.currentTurnIndex];
    const isMyTurn = room.status === 'playing' && activeTurnPlayer?.id === student.id;
    const secsLeft =
      room.status === 'playing'
        ? Math.max(0, Math.ceil((room.turnDeadlineMs - nowMs) / 1000))
        : 0;

    return (
      <div className="space-y-4">
        {/* Top Room Bar */}
        <div className="glass-panel rounded-2xl px-4 py-3 border border-outline-variant/25 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-extrabold uppercase ${
                room.mode === 'ranked'
                  ? 'bg-amber-400/20 text-amber-300 border border-amber-400/45'
                  : 'bg-cyan-400/20 text-cyan-300 border border-cyan-400/45'
              }`}
            >
              {room.mode === 'ranked'
                ? `Ranked Match (Win: +E$${myGemTier.matchReward})`
                : 'Custom Room (Win: +E$10 / Round)'}
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(room.roomCode);
                setCopiedRoomCode(true);
                setTimeout(() => setCopiedRoomCode(false), 1800);
              }}
              className="px-3 py-1 rounded-xl glass-pill text-xs font-mono font-bold text-on-surface flex items-center gap-1.5 cursor-pointer"
              title="Copy 4-letter Room Code"
            >
              <span>Code: {room.roomCode}</span>
              {copiedRoomCode ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-primary-container" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={handleLeaveCurrentRoom}
            className="px-3 py-1.5 rounded-xl glass-pill border border-rose-500/40 text-rose-300 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer hover:bg-rose-500/15"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Leave Room</span>
          </button>
        </div>

        {/* WAITING ROOM STATE */}
        {room.status === 'waiting' && (
          <div className="glass-panel rounded-3xl p-6 border border-primary-container/35 space-y-5 specular-edge">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-primary-container font-bold block">
                  {room.mode === 'ranked' ? 'Ranked Arena Queue' : 'Custom Multiplayer Lobby'}
                </span>
                <h3 className="text-xl font-headline font-extrabold text-on-surface">
                  Room Code: <span className="text-primary-container font-mono">{room.roomCode}</span>{' '}
                  ({room.players.length}/{room.maxPlayers} Players)
                </h3>
              </div>
              {humanCount < 2 && (
                <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs font-mono flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>Waiting for at least 1 real classmate...</span>
                </div>
              )}
            </div>

            {/* Seated Players Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {room.players.map((p) => (
                <div
                  key={p.id}
                  className="glass-well rounded-2xl p-3 border border-outline-variant/30 flex flex-col items-center text-center gap-2"
                >
                  <div className="w-10 h-10 rounded-full bg-primary-container/20 border border-primary-container/40 flex items-center justify-center font-headline font-extrabold text-sm text-on-surface">
                    {p.isBot ? <Bot className="w-5 h-5 text-cyan-300" /> : p.displayName.charAt(0)}
                  </div>
                  <div>
                    <p className="text-xs font-headline font-bold text-on-surface truncate max-w-[110px]">
                      {p.displayName}
                    </p>
                    <div className="mt-1">
                      <UnoGemBadge gemIdOverride={p.gemId} netWins={p.netWins} size="xs" />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Host Controls */}
            {isHost ? (
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-outline-variant/20">
                {room.mode === 'custom' && room.players.length < room.maxPlayers && (
                  <button
                    type="button"
                    onClick={handleHostAddBotInCustom}
                    className="px-3.5 py-2.5 rounded-xl glass-pill text-xs font-headline font-bold text-cyan-300 hover:border-cyan-400/50 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Bot className="w-4 h-4" />
                    <span>+ Add AI Bot</span>
                  </button>
                )}

                {room.mode === 'ranked' && humanCount >= 2 && room.players.length < 4 && (
                  <button
                    type="button"
                    onClick={() => handleHostStartMatch(true)}
                    className="px-4 py-2.5 rounded-xl glass-pill border border-amber-400/50 text-amber-200 text-xs font-headline font-bold flex items-center gap-1.5 cursor-pointer hover:bg-amber-500/15"
                  >
                    <Bot className="w-4 h-4 text-amber-300" />
                    <span>Fill Empty Seats with Bots (4P) &amp; Start</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={humanCount < 2}
                  onClick={() => handleHostStartMatch(false)}
                  className="liquid-button-primary px-5 py-2.5 rounded-xl text-xs font-headline font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-45"
                >
                  <Play className="w-4 h-4" />
                  <span>
                    {humanCount < 2
                      ? 'Need at least 2 Real Students'
                      : `Start ${room.mode === 'ranked' ? 'Ranked Match' : 'Custom Round'} (${
                          room.players.length
                        }P)`}
                  </span>
                </button>
              </div>
            ) : (
              <p className="text-xs font-mono text-center text-on-surface-variant">
                Waiting for the room host to start the deal...
              </p>
            )}
          </div>
        )}

        {/* LIVE GAMEPLAY & FINISHED TABLE */}
        {(room.status === 'playing' || room.status === 'finished') && (
          <div className="glass-panel rounded-3xl p-4 sm:p-6 border border-primary-container/35 space-y-5 specular-edge relative overflow-hidden">
            {/* Opponents Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
              {room.players.map((p, idx) => {
                const isTurn = room.status === 'playing' && idx === room.currentTurnIndex;
                const canCatchUno =
                  room.status === 'playing' &&
                  p.id !== student.id &&
                  p.hand.length === 1 &&
                  !p.calledUno;

                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl p-2.5 border transition-all flex flex-col justify-between gap-1.5 ${
                      isTurn
                        ? 'bg-primary-container/20 border-primary-container ring-2 ring-primary-container/60 shadow-lg'
                        : 'glass-well border-outline-variant/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-headline font-extrabold text-on-surface truncate">
                        {p.displayName} {p.id === student.id ? '(You)' : ''}
                      </span>
                      <UnoGemIcon gemId={p.gemId} className="w-3.5 h-3.5 shrink-0" />
                    </div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-mono font-black ${
                          p.hand.length === 1 ? 'text-amber-300 animate-pulse' : 'text-cyan-300'
                        }`}
                      >
                        🂠 {p.hand.length} {p.hand.length === 1 ? 'CARD!' : 'cards'}
                      </span>
                      {p.calledUno && p.hand.length === 1 && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black text-[9px] font-mono font-black">
                          UNO!
                        </span>
                      )}
                    </div>
                    {canCatchUno && (
                      <button
                        type="button"
                        onClick={() => handleCatchUno(p.id)}
                        className="mt-1 w-full py-1 rounded-lg bg-rose-500 text-white text-[10px] font-mono font-black uppercase animate-bounce cursor-pointer"
                      >
                        Catch UNO! (+2)
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Center Table: Draw Pile, Active Discard, Color & Direction */}
            <div className="glass-well rounded-3xl p-5 border border-outline-variant/30 flex flex-col items-center justify-center gap-4">
              <div className="flex items-center gap-3 flex-wrap justify-center text-xs font-mono">
                <span
                  className={`px-3 py-1 rounded-full font-extrabold border ${
                    COLOR_STYLES[room.activeColor].bg
                  } text-white`}
                >
                  Active Color: {COLOR_STYLES[room.activeColor].label}
                </span>
                <span className="px-3 py-1 rounded-full glass-pill text-on-surface flex items-center gap-1">
                  {room.direction === 1 ? (
                    <>
                      <RotateCw className="w-3.5 h-3.5 text-cyan-300" /> Clockwise
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-3.5 h-3.5 text-amber-300" /> Reversed
                    </>
                  )}
                </span>
                {room.status === 'playing' && (
                  <span
                    className={`px-3 py-1 rounded-full font-bold ${
                      isMyTurn
                        ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                        : 'glass-pill text-on-surface-variant'
                    }`}
                  >
                    {isMyTurn
                      ? `YOUR TURN (${secsLeft}s)`
                      : `${activeTurnPlayer?.displayName}'s Turn (${secsLeft}s)`}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-center gap-8 my-1">
                {/* Draw Deck */}
                <button
                  type="button"
                  disabled={!isMyTurn}
                  onClick={handleDrawCard}
                  className={`w-24 h-36 rounded-2xl border-2 border-slate-300/50 bg-gradient-to-br from-slate-800 via-indigo-950 to-black shadow-2xl flex flex-col items-center justify-center gap-1 text-white transition-all ${
                    isMyTurn
                      ? 'cursor-pointer hover:scale-105 ring-2 ring-cyan-300/80'
                      : 'opacity-70 cursor-not-allowed'
                  }`}
                >
                  <span className="text-lg font-headline font-black tracking-wider text-amber-300">
                    UNO
                  </span>
                  <span className="text-[10px] font-mono uppercase text-cyan-200">
                    {isMyTurn ? 'Tap to Draw' : `${room.drawPile.length} Left`}
                  </span>
                </button>

                {/* Top Discard Card */}
                {topCard && <UnoCardVisual card={topCard} size="lg" disabled={false} />}
              </div>

              <p className="text-xs font-mono text-center text-on-surface-variant">
                {room.lastActionLog}
              </p>
            </div>

            {/* Wild Color Chooser Modal */}
            {pendingWildCardUid && (
              <div className="glass-panel rounded-2xl p-4 border-2 border-white/50 text-center space-y-3">
                <p className="text-xs font-headline font-extrabold text-on-surface uppercase tracking-wider">
                  Choose Active Wild Color:
                </p>
                <div className="flex items-center justify-center gap-3">
                  {(['red', 'blue', 'green', 'yellow'] as UnoActiveColor[]).map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => dispatchOrApplyPlayCard(pendingWildCardUid, col)}
                      className={`px-4 py-2.5 rounded-xl font-headline font-extrabold text-xs text-white shadow-lg cursor-pointer hover:scale-105 transition-transform ${COLOR_STYLES[col].bg}`}
                    >
                      {COLOR_STYLES[col].label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setPendingWildCardUid(null)}
                    className="px-3 py-2.5 rounded-xl glass-pill text-xs font-mono text-on-surface-variant cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Player's Hand & UNO Shout Button */}
            {meInRoom && room.status === 'playing' && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-mono uppercase tracking-wider text-on-surface-variant font-bold">
                    Your Hand ({meInRoom.hand.length} Cards)
                  </span>

                  {meInRoom.hand.length <= 2 && !meInRoom.calledUno && (
                    <button
                      type="button"
                      onClick={handleShoutUno}
                      className="px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-400 to-rose-500 text-black font-headline font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg animate-pulse cursor-pointer"
                    >
                      <Flame className="w-4 h-4" />
                      <span>SHOUT &ldquo;UNO!&rdquo;</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 py-2">
                  {meInRoom.hand.map((card) => {
                    const playable =
                      isMyTurn && canPlayUnoCard(card, topCard, room.activeColor);
                    return (
                      <UnoCardVisual
                        key={card.uid}
                        card={card}
                        playable={playable}
                        disabled={!playable}
                        onClick={() => handleClickMyCard(card)}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* FINISHED OVERLAY */}
            {room.status === 'finished' && (
              <div className="glass-well rounded-3xl p-6 border-2 border-amber-400/55 text-center space-y-4">
                <Trophy className="w-12 h-12 text-amber-300 mx-auto" />
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-amber-300 font-bold block">
                    {room.mode === 'ranked' ? 'Ranked Match Complete' : `Round #${room.roundNumber} Complete`}
                  </span>
                  <h3 className="text-2xl font-headline font-black text-on-surface mt-1">
                    {room.winnerId === student.id
                      ? '🎉 YOU WON THE MATCH!'
                      : `Winner: ${
                          room.players.find((p) => p.id === room.winnerId)?.displayName || 'Player'
                        }`}
                  </h3>
                </div>

                {room.mode === 'ranked' ? (
                  <p className="text-xs font-mono text-on-surface-variant">
                    {room.winnerId === student.id
                      ? `+E$${myGemTier.matchReward} credited to your wallet & +1 Ranked Gem Win!`
                      : 'Match lost (-1 Ranked Net Win progress). Queue again to climb back up!'}
                  </p>
                ) : (
                  <p className="text-xs font-mono text-on-surface-variant">
                    {room.winnerId === student.id
                      ? '+E$10 Custom Round reward credited to your wallet!'
                      : 'Custom Room round finished — zero rank penalty!'}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  {room.mode === 'custom' && isHost && humanCount >= 2 && (
                    <button
                      type="button"
                      onClick={() => handleHostStartMatch(false)}
                      className="liquid-button-primary px-5 py-2.5 rounded-xl text-xs font-headline font-extrabold flex items-center gap-2 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Deal Next Round (+E$10 Prize)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleLeaveCurrentRoom}
                    className="px-5 py-2.5 rounded-xl glass-pill text-xs font-headline font-bold text-on-surface cursor-pointer"
                  >
                    Back to UNO Arena Lobby
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // MAIN UNO ARENA LOBBY VIEW
  // =========================================================================
  const progressPercent = nextGemTier
    ? Math.min(
        100,
        Math.round(
          ((myNetWins - myGemTier.minWins) /
            Math.max(1, nextGemTier.minWins - myGemTier.minWins)) *
            100
        )
      )
    : 100;

  const openRoomList = Object.values(openRooms) as UnoRoomSummary[];

  return (
    <div className="space-y-5">
      {/* Gem Standing & Progress Header */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 border border-primary-container/35 specular-edge space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-primary-container/20 border border-primary-container/45 flex items-center justify-center">
              <UnoGemIcon gemId={myGemTier.id} className="w-7 h-7" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-primary-container font-bold block">
                UNO Ranked Gem Standing
              </span>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                <UnoGemBadge netWins={myNetWins} size="md" />
                <span className="text-xs font-mono text-emerald-300 font-bold">
                  • Ranked Win Prize: +E${myGemTier.matchReward}
                </span>
              </div>
            </div>
          </div>

          <div className="text-left sm:text-right font-mono">
            <span className="text-sm font-extrabold text-on-surface block">
              {myNetWins} Net Ranked Wins
            </span>
            <span className="text-[11px] text-on-surface-variant">
              {nextGemTier
                ? `${nextGemTier.minWins - myNetWins} more win${
                    nextGemTier.minWins - myNetWins === 1 ? '' : 's'
                  } to unlock ${nextGemTier.name} (E$${nextGemTier.matchReward}/win)`
                : 'MAX RANK ACHIEVED: Diamond Gem!'}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2.5 rounded-full bg-black/40 overflow-hidden border border-outline-variant/25">
          <div
            className={`h-full bg-gradient-to-r ${myGemTier.gradientFromTo} transition-all duration-500`}
            style={{ width: `${Math.max(4, progressPercent)}%` }}
          />
        </div>

        {/* Toggle Full Gem Roadmap */}
        <div>
          <button
            type="button"
            onClick={() => setShowGemRoadmap((prev) => !prev)}
            className="text-xs font-mono text-primary-container hover:underline flex items-center gap-1 cursor-pointer"
          >
            {showGemRoadmap ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>View All 8 Ranked Gem Badges &amp; Match Prizes</span>
          </button>

          {showGemRoadmap && (
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {UNO_GEM_TIERS.filter((t) => t.id !== 'unranked').map((tier) => {
                const unlocked = myNetWins >= tier.minWins;
                return (
                  <div
                    key={tier.id}
                    className={`rounded-xl p-2.5 border text-xs font-mono space-y-1 ${
                      unlocked
                        ? 'glass-well border-emerald-400/45'
                        : 'bg-black/20 border-outline-variant/20 opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold text-on-surface">
                      <UnoGemIcon gemId={tier.id} className="w-4 h-4 shrink-0" />
                      <span className="truncate">{tier.name}</span>
                    </div>
                    <p className="text-[10px] text-on-surface-variant">
                      Requires: <strong>{tier.minWins} Wins</strong>
                    </p>
                    <p className="text-[11px] font-extrabold text-emerald-300">
                      +E${tier.matchReward} / won match
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {lobbyError && (
        <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-xs font-mono flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{lobbyError}</span>
        </div>
      )}

      {/* Ranked vs Custom Mode Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 1. Ranked Matchmaking (Max 4) */}
        <div className="glass-panel rounded-3xl p-5 sm:p-6 border border-amber-400/40 specular-edge flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-400/20 border border-amber-400/45 flex items-center justify-center text-amber-300">
                <Swords className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-amber-300 font-bold block">
                  Competitive Gem Ladder
                </span>
                <h3 className="text-lg font-headline font-extrabold text-on-surface">
                  Ranked Match (Max 4 Players)
                </h3>
              </div>
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Compete to climb from <strong>Bronze Gem</strong> to <strong>Diamond Gem</strong>!
              Earn <strong className="text-emerald-300">+E${myGemTier.matchReward}</strong> per
              match won. Careful: losing 1 Ranked match costs <strong>-1 net win</strong>!
            </p>
          </div>

          <button
            type="button"
            disabled={isSearchingRanked}
            onClick={handleQuickRankedMatchmaking}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-black font-headline font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer hover:brightness-110 disabled:opacity-60"
          >
            <Swords className="w-4 h-4" />
            <span>
              {isSearchingRanked ? 'Searching Ranked Queue...' : 'Find / Host Ranked Match (Max 4)'}
            </span>
          </button>
        </div>

        {/* 2. Custom Rooms (Up to 10 Players) */}
        <div className="glass-panel rounded-3xl p-5 sm:p-6 border border-cyan-400/40 specular-edge flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-cyan-400/20 border border-cyan-400/45 flex items-center justify-center text-cyan-300">
                <Gamepad2 className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-300 font-bold block">
                  Casual Party Mode • Zero Rank Loss
                </span>
                <h3 className="text-lg font-headline font-extrabold text-on-surface">
                  Custom Rooms (Up to 10 Players)
                </h3>
              </div>
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Create a private or public room for up to <strong>10 friends</strong>! Earn{' '}
              <strong className="text-emerald-300">+E$10 per round won</strong> with zero risk to
              your Gem rank.
            </p>

            <div className="flex items-center gap-2">
              <label className="text-[11px] font-mono text-on-surface-variant shrink-0">
                Room Size:
              </label>
              <select
                value={customMaxPlayers}
                onChange={(e) => setCustomMaxPlayers(Number(e.target.value))}
                className="glass-well rounded-xl px-2.5 py-1.5 text-xs font-mono font-bold text-on-surface"
              >
                {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <option key={n} value={n} className="bg-slate-900 text-white">
                    Max {n} Players
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleCreateRoom('custom', customMaxPlayers)}
                className="flex-1 liquid-button-primary py-2 rounded-xl text-xs font-headline font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Room</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleJoinByCode} className="flex items-center gap-2 pt-2 border-t border-outline-variant/20">
            <input
              type="text"
              maxLength={4}
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
              placeholder="4-LETTER CODE"
              className="flex-1 glass-well rounded-xl px-3 py-2 text-xs font-mono font-bold uppercase tracking-widest text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:ring-1 focus:ring-cyan-400"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl glass-pill border border-cyan-400/50 text-cyan-200 text-xs font-headline font-bold cursor-pointer hover:bg-cyan-500/15"
            >
              Join Code
            </button>
          </form>
        </div>
      </div>

      {/* Live Open Rooms List */}
      {openRoomList.length > 0 && (
        <div className="glass-panel rounded-3xl p-5 border border-outline-variant/25 space-y-3">
          <h4 className="text-xs font-mono uppercase tracking-widest text-primary-container font-bold">
            Live Open Rooms Waiting for Players ({openRoomList.length})
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {openRoomList.map((summary) => (
              <div
                key={summary.roomId}
                className="glass-well rounded-2xl p-3.5 border border-outline-variant/25 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[9.5px] font-mono font-bold uppercase ${
                        summary.mode === 'ranked'
                          ? 'bg-amber-400/20 text-amber-300'
                          : 'bg-cyan-400/20 text-cyan-300'
                      }`}
                    >
                      {summary.mode}
                    </span>
                    <span className="text-xs font-headline font-extrabold text-on-surface">
                      Host: {summary.hostName}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-on-surface-variant">
                    Code: {summary.roomCode} • {summary.playerCount}/{summary.maxPlayers} Players
                  </span>
                </div>
                <button
                  type="button"
                  disabled={summary.playerCount >= summary.maxPlayers}
                  onClick={() => handleJoinExistingSummary(summary)}
                  className="liquid-button-primary px-3.5 py-2 rounded-xl text-xs font-headline font-bold cursor-pointer disabled:opacity-45"
                >
                  Join
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
