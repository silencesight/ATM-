import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Swords,
  Users,
  Trophy,
  Plus,
  LogOut,
  Bot,
  Flag,
  Lock,
  Sparkles,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Play,
  AlertTriangle,
  Clock,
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
  UnoRealtimeBus,
  createUnoChannelBus,
  generateRoomCode,
} from '../../services/unoRealtime';
import {
  ChessColor,
  ChessMove,
  ChessPiece,
  ChessPieceType,
  ChessSquare,
  PromotionPieceType,
  chooseSmartChessBotMove,
  getLegalMoves,
} from '../../services/chessEngine';
import {
  CHESS_INITIAL_CLOCK_MS,
  ChessLobbySignal,
  ChessPlayerSeat,
  ChessRoomSignal,
  ChessRoomState,
  ChessRoomSummary,
  applyChessResign,
  applyChessRoomMove,
  startChessRound,
} from '../../services/chessRealtime';

interface ChessArenaViewProps {
  student: Student;
  settings: TeacherSettings;
  onRecordMatchOutcome: (outcome: {
    matchId: string;
    mode: 'ranked' | 'custom';
    won: boolean;
    draw?: boolean;
    rewardEarned: number;
  }) => Promise<void> | void;
}

const CHESS_LOBBY_CHANNEL = 'esl_atm_chess_lobby_v1';

const PIECE_UNICODE: Record<ChessColor, Record<ChessPieceType, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const ChessArenaView: React.FC<ChessArenaViewProps> = ({
  student,
  settings,
  onRecordMatchOutcome,
}) => {
  const isArenaOpen = settings.chessArenaOpen !== false && settings.unoArenaOpen !== false;
  const myShortName = useMemo(() => formatLeaderboardShortName(student), [student]);
  const myNetWins = student.chessStats?.rankedNetWins || 0;
  const myGemTier = useMemo(() => getUnoGemTier(myNetWins), [myNetWins]);
  const nextGemTier = useMemo(() => getNextUnoGemTier(myNetWins), [myNetWins]);

  const [showGemRoadmap, setShowGemRoadmap] = useState(false);
  const [openRooms, setOpenRooms] = useState<Record<string, ChessRoomSummary>>({});
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [isSearchingRanked, setIsSearchingRanked] = useState(false);
  const [copiedRoomCode, setCopiedRoomCode] = useState(false);

  const [room, setRoom] = useState<ChessRoomState | null>(null);
  const roomRef = useRef<ChessRoomState | null>(null);
  roomRef.current = room;

  const lobbyBusRef = useRef<UnoRealtimeBus<ChessLobbySignal> | null>(null);
  const roomBusRef = useRef<UnoRealtimeBus<ChessRoomSignal> | null>(null);
  const settledMatchIdsRef = useRef<Set<string>>(new Set());

  const [selectedSquare, setSelectedSquare] = useState<ChessSquare | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: ChessSquare;
    to: ChessSquare;
  } | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Tick every 500ms for blitz clock & pruning stale lobbies
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      setOpenRooms((prev) => {
        let changed = false;
        const next: Record<string, ChessRoomSummary> = {};
        for (const [k, summary] of Object.entries(prev) as [string, ChessRoomSummary][]) {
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

  const buildSummary = (r: ChessRoomState): ChessRoomSummary => {
    const hostPlayer = r.players.find((p) => p.id === r.hostId);
    return {
      roomId: r.roomId,
      roomCode: r.roomCode,
      mode: r.mode,
      hostId: r.hostId,
      hostName: hostPlayer?.displayName || 'Host',
      playerCount: r.players.length,
      maxPlayers: 2,
      status: r.status,
      updatedAtMs: Date.now(),
    };
  };

  // Global Chess Lobby Discovery
  useEffect(() => {
    const bus = createUnoChannelBus<ChessLobbySignal>(
      CHESS_LOBBY_CHANNEL,
      (msg) => {
        if (msg.type === 'CHESS_LOBBY_ANNOUNCE') {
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
        } else if (msg.type === 'CHESS_LOBBY_CLOSED') {
          setOpenRooms((prev) => {
            if (!prev[msg.roomId]) return prev;
            const copy = { ...prev };
            delete copy[msg.roomId];
            return copy;
          });
        } else if (msg.type === 'CHESS_LOBBY_DISCOVER') {
          const cur = roomRef.current;
          if (cur && cur.hostId === student.id && cur.status === 'waiting') {
            bus.send({ type: 'CHESS_LOBBY_ANNOUNCE', summary: buildSummary(cur) });
          }
        }
      },
      settings.cloudDatabaseUrl,
      settings.cloudSupabaseKey
    );

    lobbyBusRef.current = bus;
    bus.send({ type: 'CHESS_LOBBY_DISCOVER' });

    return () => {
      bus.close();
      lobbyBusRef.current = null;
    };
  }, [student.id, settings.cloudDatabaseUrl, settings.cloudSupabaseKey]);

  // Host lobby heartbeat
  useEffect(() => {
    if (!room || room.hostId !== student.id) return;
    if (room.status !== 'waiting') {
      lobbyBusRef.current?.send({ type: 'CHESS_LOBBY_CLOSED', roomId: room.roomId });
      return;
    }

    const sendAnnounce = () => {
      const cur = roomRef.current;
      if (cur && cur.hostId === student.id && cur.status === 'waiting') {
        lobbyBusRef.current?.send({ type: 'CHESS_LOBBY_ANNOUNCE', summary: buildSummary(cur) });
      }
    };

    sendAnnounce();
    const id = window.setInterval(sendAnnounce, 2400);
    return () => clearInterval(id);
  }, [room?.roomId, room?.status, room?.players.length, student.id]);

  const connectToRoomChannel = (targetRoomId: string) => {
    roomBusRef.current?.close();
    const bus = createUnoChannelBus<ChessRoomSignal>(
      `esl_atm_chess_room_${targetRoomId}`,
      (msg) => {
        const cur = roomRef.current;

        if (msg.type === 'CHESS_STATE_SYNC') {
          setRoom(msg.state);
          return;
        }

        if (msg.type === 'CHESS_ROOM_DISBANDED') {
          setRoom(null);
          roomBusRef.current?.close();
          roomBusRef.current = null;
          setLobbyError('The host closed the Chess room.');
          return;
        }

        if (!cur || cur.hostId !== student.id) return;

        let updated: ChessRoomState | null = null;

        if (msg.type === 'CHESS_JOIN_REQUEST' && cur.status === 'waiting') {
          const exists = cur.players.some((p) => p.id === msg.player.id);
          if (!exists && cur.players.length < 2) {
            updated = {
              ...cur,
              players: [
                ...cur.players,
                {
                  ...msg.player,
                  color: 'b',
                  timeRemainingMs: CHESS_INITIAL_CLOCK_MS,
                },
              ],
              lastActionLog: `${msg.player.displayName} joined the table!`,
              updatedAtMs: Date.now(),
            };
          } else {
            updated = { ...cur, updatedAtMs: Date.now() };
          }
        } else if (msg.type === 'CHESS_LEAVE_ROOM') {
          const remaining = cur.players.filter((p) => p.id !== msg.playerId);
          if (remaining.filter((p) => !p.isBot).length === 0) {
            setRoom(null);
            return;
          }
          updated = {
            ...cur,
            status: cur.status === 'playing' ? 'finished' : cur.status,
            winnerId: cur.status === 'playing' ? remaining[0].id : cur.winnerId,
            players: remaining,
            lastActionLog: 'Opponent left the Chess match.',
            updatedAtMs: Date.now(),
          };
        } else if (msg.type === 'CHESS_MOVE_INTENT') {
          updated = applyChessRoomMove(cur, msg.playerId, msg.move);
        } else if (msg.type === 'CHESS_RESIGN_INTENT') {
          updated = applyChessResign(cur, msg.playerId);
        }

        if (updated) {
          setRoom(updated);
          bus.send({ type: 'CHESS_STATE_SYNC', state: updated });
        }
      },
      settings.cloudDatabaseUrl,
      settings.cloudSupabaseKey
    );

    roomBusRef.current = bus;
    return bus;
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      const cur = roomRef.current;
      if (cur && roomBusRef.current) {
        if (cur.hostId === student.id) {
          roomBusRef.current.send({ type: 'CHESS_ROOM_DISBANDED', roomId: cur.roomId });
          lobbyBusRef.current?.send({ type: 'CHESS_LOBBY_CLOSED', roomId: cur.roomId });
        } else {
          roomBusRef.current.send({
            type: 'CHESS_LEAVE_ROOM',
            roomId: cur.roomId,
            playerId: student.id,
          });
        }
        roomBusRef.current.close();
      }
    };
  }, [student.id]);

  // Host: auto-start when 2 players join a Ranked room, + AI Bot moves + Clock timeout
  useEffect(() => {
    if (!room || room.hostId !== student.id) return;

    if (room.status === 'waiting' && room.mode === 'ranked' && room.players.length === 2) {
      const t = window.setTimeout(() => {
        const cur = roomRef.current;
        if (!cur || cur.status !== 'waiting' || cur.players.length < 2) return;
        const started = startChessRound(cur);
        setRoom(started);
        roomBusRef.current?.send({ type: 'CHESS_STATE_SYNC', state: started });
      }, 900);
      return () => clearTimeout(t);
    }

    if (room.status !== 'playing') return;

    const activeSeat = room.players.find((p) => p.color === room.game.turn);
    if (!activeSeat) return;

    if (activeSeat.isBot) {
      const botTimer = window.setTimeout(() => {
        const latest = roomRef.current;
        if (!latest || latest.status !== 'playing') return;
        const botNow = latest.players.find((p) => p.color === latest.game.turn);
        if (!botNow || !botNow.isBot) return;
        const mv = chooseSmartChessBotMove(latest.game);
        if (mv) {
          const next = applyChessRoomMove(latest, botNow.id, mv);
          setRoom(next);
          roomBusRef.current?.send({ type: 'CHESS_STATE_SYNC', state: next });
        }
      }, 650);
      return () => clearTimeout(botTimer);
    }

    // Blitz Clock Timeout Enforcement
    const msLeft = Math.max(250, activeSeat.timeRemainingMs - (Date.now() - room.lastTurnStartedMs));
    const timeoutId = window.setTimeout(() => {
      const latest = roomRef.current;
      if (!latest || latest.status !== 'playing') return;
      const opp = latest.players.find((p) => p.id !== activeSeat.id);
      const finished: ChessRoomState = {
        ...latest,
        status: 'finished',
        players: latest.players.map((p) =>
          p.id === activeSeat.id ? { ...p, timeRemainingMs: 0 } : p
        ),
        game: { ...latest.game, status: 'timeout', winner: opp?.color || null },
        winnerId: opp?.id || null,
        lastActionLog: `⏱️ ${activeSeat.displayName} ran out of time! ${opp?.displayName || 'Opponent'} wins!`,
        updatedAtMs: Date.now(),
      };
      setRoom(finished);
      roomBusRef.current?.send({ type: 'CHESS_STATE_SYNC', state: finished });
    }, msLeft);

    return () => clearTimeout(timeoutId);
  }, [
    room?.status,
    room?.mode,
    room?.players.length,
    room?.game.turn,
    room?.updatedAtMs,
    room?.hostId,
    student.id,
  ]);

  // Settle Match Outcome when finished (only when 2 real students played!)
  useEffect(() => {
    if (!room || room.status !== 'finished' || !room.winnerId || !room.matchId) return;
    if (settledMatchIdsRef.current.has(room.matchId)) return;

    const humanCount = room.players.filter((p) => !p.isBot).length;
    const amParticipant = room.players.some((p) => p.id === student.id && !p.isBot);
    if (!amParticipant || humanCount < 2) return;

    settledMatchIdsRef.current.add(room.matchId);
    const isDraw = room.winnerId === 'draw';
    const didWin = !isDraw && room.winnerId === student.id;

    if (room.mode === 'ranked') {
      const currentTier = getUnoGemTier(student.chessStats?.rankedNetWins || 0);
      onRecordMatchOutcome({
        matchId: room.matchId,
        mode: 'ranked',
        won: didWin,
        draw: isDraw,
        rewardEarned: didWin ? currentTier.matchReward : 0,
      });
    } else if (room.mode === 'custom' && didWin) {
      onRecordMatchOutcome({
        matchId: room.matchId,
        mode: 'custom',
        won: true,
        draw: false,
        rewardEarned: 10,
      });
    }
  }, [room?.status, room?.winnerId, room?.matchId, student.id]);

  const buildMySeat = (): ChessPlayerSeat => ({
    id: student.id,
    displayName: myShortName,
    gemId: myGemTier.id,
    netWins: myNetWins,
    isBot: false,
    color: 'w',
    timeRemainingMs: CHESS_INITIAL_CLOCK_MS,
  });

  const handleCreateRoom = (mode: 'ranked' | 'custom', withBot = false) => {
    setLobbyError(null);
    const code = generateRoomCode();
    const roomId = `chess_${mode}_${code}`;
    const me = buildMySeat();
    const players: ChessPlayerSeat[] = [me];

    if (withBot && mode === 'custom') {
      players.push({
        id: `chess_bot_${Date.now()}`,
        displayName: 'Chess AI Bot',
        gemId: myGemTier.id,
        netWins: myNetWins,
        isBot: true,
        color: 'b',
        timeRemainingMs: CHESS_INITIAL_CLOCK_MS,
      });
    }

    const baseRoom: ChessRoomState = {
      roomId,
      roomCode: code,
      mode,
      hostId: student.id,
      status: 'waiting',
      roundNumber: 0,
      matchId: '',
      players,
      game: startChessRound({
        roomId,
        roomCode: code,
        mode,
        hostId: student.id,
        status: 'waiting',
        roundNumber: 0,
        matchId: '',
        players,
        game: null as unknown as ChessRoomState['game'],
        winnerId: null,
        lastTurnStartedMs: Date.now(),
        lastActionLog: '',
        updatedAtMs: Date.now(),
      }).game,
      winnerId: null,
      lastTurnStartedMs: Date.now(),
      lastActionLog: withBot
        ? 'Practice match ready against Chess AI Bot!'
        : 'Waiting for 1 classmate to join...',
      updatedAtMs: Date.now(),
    };

    const finalRoom = withBot ? startChessRound({ ...baseRoom, roundNumber: 0 }) : baseRoom;
    connectToRoomChannel(roomId);
    setRoom(finalRoom);
  };

  const handleJoinExistingSummary = (summary: ChessRoomSummary) => {
    setLobbyError(null);
    const bus = connectToRoomChannel(summary.roomId);
    const me = buildMySeat();
    setRoom({
      roomId: summary.roomId,
      roomCode: summary.roomCode,
      mode: summary.mode,
      hostId: summary.hostId,
      status: 'waiting',
      roundNumber: 0,
      matchId: '',
      players: [me],
      game: startChessRound({
        roomId: summary.roomId,
        roomCode: summary.roomCode,
        mode: summary.mode,
        hostId: summary.hostId,
        status: 'waiting',
        roundNumber: 0,
        matchId: '',
        players: [me],
        game: null as unknown as ChessRoomState['game'],
        winnerId: null,
        lastTurnStartedMs: Date.now(),
        lastActionLog: '',
        updatedAtMs: Date.now(),
      }).game,
      winnerId: null,
      lastTurnStartedMs: Date.now(),
      lastActionLog: `Connecting to ${summary.hostName}'s Chess table...`,
      updatedAtMs: Date.now(),
    });

    const joinPayload: ChessRoomSignal = {
      type: 'CHESS_JOIN_REQUEST',
      roomId: summary.roomId,
      player: {
        id: me.id,
        displayName: me.displayName,
        gemId: me.gemId,
        netWins: me.netWins,
        isBot: false,
      },
    };
    bus.send(joinPayload);
    window.setTimeout(() => bus.send(joinPayload), 500);
  };

  const handleQuickRankedMatchmaking = () => {
    setLobbyError(null);
    setIsSearchingRanked(true);
    lobbyBusRef.current?.send({ type: 'CHESS_LOBBY_DISCOVER' });

    window.setTimeout(() => {
      setIsSearchingRanked(false);
      const candidates = (Object.values(openRooms) as ChessRoomSummary[]).filter(
        (r) => r.mode === 'ranked' && r.status === 'waiting' && r.playerCount < 2 && r.hostId !== student.id
      );
      if (candidates.length > 0) {
        handleJoinExistingSummary(candidates[0]);
      } else {
        handleCreateRoom('ranked', false);
      }
    }, 850);
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCodeInput.trim().toUpperCase();
    if (cleaned.length !== 4) {
      setLobbyError('Enter a valid 4-character Room Code.');
      return;
    }
    const found = (Object.values(openRooms) as ChessRoomSummary[]).find(
      (r) => r.roomCode.toUpperCase() === cleaned && r.status === 'waiting'
    );
    if (found) {
      if (found.playerCount >= 2) {
        setLobbyError('That Chess table is already full!');
        return;
      }
      handleJoinExistingSummary(found);
      setJoinCodeInput('');
      return;
    }
    handleJoinExistingSummary({
      roomId: `chess_custom_${cleaned}`,
      roomCode: cleaned,
      mode: 'custom',
      hostId: '',
      hostName: 'Classmate',
      playerCount: 1,
      maxPlayers: 2,
      status: 'waiting',
      updatedAtMs: Date.now(),
    });
    setJoinCodeInput('');
  };

  const handleLeaveCurrentRoom = () => {
    if (!room) return;
    if (room.hostId === student.id) {
      roomBusRef.current?.send({ type: 'CHESS_ROOM_DISBANDED', roomId: room.roomId });
      lobbyBusRef.current?.send({ type: 'CHESS_LOBBY_CLOSED', roomId: room.roomId });
    } else {
      roomBusRef.current?.send({
        type: 'CHESS_LEAVE_ROOM',
        roomId: room.roomId,
        playerId: student.id,
      });
    }
    roomBusRef.current?.close();
    roomBusRef.current = null;
    setRoom(null);
    setSelectedSquare(null);
    setPendingPromotion(null);
  };

  const dispatchOrApplyMove = (move: ChessMove) => {
    if (!room) return;
    setSelectedSquare(null);
    setPendingPromotion(null);
    if (room.hostId === student.id) {
      const updated = applyChessRoomMove(room, student.id, move);
      setRoom(updated);
      roomBusRef.current?.send({ type: 'CHESS_STATE_SYNC', state: updated });
    } else {
      roomBusRef.current?.send({
        type: 'CHESS_MOVE_INTENT',
        roomId: room.roomId,
        playerId: student.id,
        move,
      });
    }
  };

  const handleResign = () => {
    if (!room || room.status !== 'playing') return;
    if (room.hostId === student.id) {
      const updated = applyChessResign(room, student.id);
      setRoom(updated);
      roomBusRef.current?.send({ type: 'CHESS_STATE_SYNC', state: updated });
    } else {
      roomBusRef.current?.send({
        type: 'CHESS_RESIGN_INTENT',
        roomId: room.roomId,
        playerId: student.id,
      });
    }
  };

  if (!isArenaOpen) {
    return (
      <div className="glass-panel rounded-3xl p-8 border border-amber-400/40 text-center space-y-4 specular-edge">
        <div className="w-16 h-16 rounded-2xl bg-amber-400/20 border border-amber-400/45 flex items-center justify-center text-amber-300 mx-auto">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-headline font-extrabold text-on-surface">
          Chess Arena Paused for Class Lesson
        </h2>
        <p className="text-xs font-mono text-on-surface-variant max-w-md mx-auto">
          Your Teacher has temporarily paused live games during lesson time. Your Chess Gem standing
          is safely saved!
        </p>
        <div className="pt-2 flex justify-center">
          <UnoGemBadge netWins={myNetWins} size="md" showWins={true} />
        </div>
      </div>
    );
  }

  // =========================================================================
  // ACTIVE ROOM VIEW
  // =========================================================================
  if (room) {
    const isHost = room.hostId === student.id;
    const mySeat = room.players.find((p) => p.id === student.id);
    const oppSeat = room.players.find((p) => p.id !== student.id);
    const myColor: ChessColor = mySeat?.color || 'w';
    const isMyTurn = room.status === 'playing' && room.game.turn === myColor;
    const isPracticeBot = room.players.some((p) => p.isBot);

    const legalFromSelected =
      isMyTurn && selectedSquare ? getLegalMoves(room.game, selectedSquare) : [];

    const handleSquareClick = (r: number, c: number) => {
      if (!isMyTurn || pendingPromotion) return;

      // Check if clicking a legal destination square for the currently selected piece
      if (selectedSquare) {
        const matchingMoves = legalFromSelected.filter((m) => m.to.r === r && m.to.c === c);
        if (matchingMoves.length > 0) {
          if (matchingMoves.some((m) => m.promotion)) {
            setPendingPromotion({ from: selectedSquare, to: { r, c } });
          } else {
            dispatchOrApplyMove(matchingMoves[0]);
          }
          return;
        }
      }

      const piece: ChessPiece | null = room.game.board[r][c];
      if (piece && piece.color === myColor) {
        setSelectedSquare({ r, c });
      } else {
        setSelectedSquare(null);
      }
    };

    const getLiveClock = (seat: ChessPlayerSeat | undefined) => {
      if (!seat) return CHESS_INITIAL_CLOCK_MS;
      if (room.status === 'playing' && seat.color === room.game.turn) {
        return Math.max(0, seat.timeRemainingMs - (nowMs - room.lastTurnStartedMs));
      }
      return seat.timeRemainingMs;
    };

    // Render board oriented so player's own color is always at the bottom
    const rowOrder = myColor === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
    const colOrder = myColor === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];

    return (
      <div className="space-y-4">
        {/* Top Bar */}
        <div className="glass-panel rounded-2xl px-4 py-3 border border-outline-variant/25 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-extrabold uppercase ${
                room.mode === 'ranked'
                  ? 'bg-amber-400/20 text-amber-300 border border-amber-400/45'
                  : 'bg-cyan-400/20 text-cyan-300 border border-cyan-400/45'
              }`}
            >
              {isPracticeBot
                ? 'Bot Practice (0 E$)'
                : room.mode === 'ranked'
                ? `Ranked Chess (Win: +E$${myGemTier.matchReward})`
                : 'Custom Chess (Win: +E$10 / Round)'}
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(room.roomCode);
                setCopiedRoomCode(true);
                setTimeout(() => setCopiedRoomCode(false), 1800);
              }}
              className="px-3 py-1 rounded-xl glass-pill text-xs font-mono font-bold text-on-surface flex items-center gap-1.5 cursor-pointer"
            >
              <span>Code: {room.roomCode}</span>
              {copiedRoomCode ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-primary-container" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {room.status === 'playing' && (
              <button
                type="button"
                onClick={handleResign}
                className="px-3 py-1.5 rounded-xl glass-pill border border-amber-400/40 text-amber-300 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer hover:bg-amber-500/15"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>Resign</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleLeaveCurrentRoom}
              className="px-3 py-1.5 rounded-xl glass-pill border border-rose-500/40 text-rose-300 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer hover:bg-rose-500/15"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Leave</span>
            </button>
          </div>
        </div>

        {/* WAITING LOBBY */}
        {room.status === 'waiting' && (
          <div className="glass-panel rounded-3xl p-6 border border-cyan-400/35 space-y-5 specular-edge text-center">
            <Crown className="w-10 h-10 text-cyan-300 mx-auto" />
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-300 font-bold block">
                {room.mode === 'ranked' ? 'Ranked 1v1 Queue' : 'Custom 1v1 Chess Room'}
              </span>
              <h3 className="text-xl font-headline font-extrabold text-on-surface mt-1">
                Room Code: <span className="text-primary-container font-mono">{room.roomCode}</span> ({room.players.length}/2)
              </h3>
            </div>
            <div className="flex items-center justify-center gap-4 flex-wrap">
              {room.players.map((p) => (
                <div
                  key={p.id}
                  className="glass-well rounded-2xl px-4 py-3 border border-outline-variant/30 flex items-center gap-2.5"
                >
                  <span className="text-sm font-headline font-bold text-on-surface">
                    {p.displayName}
                  </span>
                  <UnoGemBadge gemIdOverride={p.gemId} netWins={p.netWins} size="xs" />
                </div>
              ))}
            </div>
            {isHost && room.mode === 'custom' && room.players.length === 2 && (
              <button
                type="button"
                onClick={() => {
                  const started = startChessRound(room);
                  setRoom(started);
                  roomBusRef.current?.send({ type: 'CHESS_STATE_SYNC', state: started });
                }}
                className="liquid-button-primary px-6 py-3 rounded-xl text-xs font-headline font-extrabold inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Start Chess Match!</span>
              </button>
            )}
            {room.players.length < 2 && (
              <p className="text-xs font-mono text-on-surface-variant">
                Share code <strong>{room.roomCode}</strong> with a classmate to start!
              </p>
            )}
          </div>
        )}

        {/* LIVE CHESSBOARD */}
        {(room.status === 'playing' || room.status === 'finished') && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Board Column */}
            <div className="lg:col-span-8 glass-panel rounded-3xl p-3 sm:p-5 border border-cyan-400/30 space-y-3 specular-edge">
              {/* Opponent Header */}
              <div
                className={`rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2 ${
                  room.status === 'playing' && oppSeat?.color === room.game.turn
                    ? 'bg-amber-400/15 border-amber-400/55'
                    : 'glass-well border-outline-variant/25'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-lg">
                    {oppSeat?.color === 'w' ? '♔' : '♚'}
                  </span>
                  <span className="text-xs sm:text-sm font-headline font-extrabold text-on-surface truncate">
                    {oppSeat?.displayName || 'Opponent'}
                  </span>
                  {oppSeat && !oppSeat.isBot && (
                    <UnoGemBadge gemIdOverride={oppSeat.gemId} netWins={oppSeat.netWins} size="xs" />
                  )}
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-black/40 border border-outline-variant/30 text-xs font-mono font-black text-on-surface flex items-center gap-1 shrink-0">
                  <Clock className="w-3 h-3 text-cyan-300" />
                  {formatClock(getLiveClock(oppSeat))}
                </span>
              </div>

              {/* 8x8 Interactive Board */}
              <div className="relative w-full max-w-[480px] mx-auto aspect-square rounded-2xl overflow-hidden border-2 border-slate-600/70 shadow-2xl select-none">
                <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
                  {rowOrder.map((r) =>
                    colOrder.map((c) => {
                      const isLight = (r + c) % 2 === 0;
                      const piece = room.game.board[r][c];
                      const isSelected = selectedSquare?.r === r && selectedSquare?.c === c;
                      const isLastMove =
                        (room.game.lastMove?.from.r === r && room.game.lastMove?.from.c === c) ||
                        (room.game.lastMove?.to.r === r && room.game.lastMove?.to.c === c);
                      const isKingChecked =
                        room.game.inCheck &&
                        piece?.type === 'k' &&
                        piece.color === room.game.turn;
                      const legalTarget = legalFromSelected.find(
                        (m) => m.to.r === r && m.to.c === c
                      );

                      return (
                        <button
                          key={`${r}-${c}`}
                          type="button"
                          onClick={() => handleSquareClick(r, c)}
                          className={`relative flex items-center justify-center transition-colors ${
                            isKingChecked
                              ? 'bg-rose-600'
                              : isSelected
                              ? 'bg-amber-400/80'
                              : isLastMove
                              ? isLight
                                ? 'bg-amber-200/85'
                                : 'bg-amber-700/75'
                              : isLight
                              ? 'bg-[#e8dcc4]'
                              : 'bg-[#5c7a67]'
                          } ${isMyTurn ? 'cursor-pointer' : 'cursor-default'}`}
                        >
                          {piece && (
                            <span
                              className={`text-2xl sm:text-4xl leading-none drop-shadow ${
                                piece.color === 'w'
                                  ? 'text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]'
                                  : 'text-slate-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.35)]'
                              }`}
                            >
                              {PIECE_UNICODE[piece.color][piece.type]}
                            </span>
                          )}

                          {/* Legal Move Indicator */}
                          {legalTarget && !piece && (
                            <span className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-black/30 pointer-events-none" />
                          )}
                          {legalTarget && piece && (
                            <span className="absolute inset-1 rounded-full border-4 border-black/35 pointer-events-none" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Pawn Promotion Chooser Overlay */}
                {pendingPromotion && (
                  <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-20">
                    <div className="glass-panel rounded-2xl p-4 border border-amber-400/50 text-center space-y-3">
                      <p className="text-xs font-headline font-extrabold text-white uppercase">
                        Promote Pawn To:
                      </p>
                      <div className="flex items-center gap-2.5 justify-center">
                        {(['q', 'r', 'b', 'n'] as PromotionPieceType[]).map((pt) => (
                          <button
                            key={pt}
                            type="button"
                            onClick={() =>
                              dispatchOrApplyMove({
                                from: pendingPromotion.from,
                                to: pendingPromotion.to,
                                promotion: pt,
                              })
                            }
                            className="w-12 h-12 rounded-xl bg-amber-400/20 hover:bg-amber-400/40 border border-amber-300/60 text-3xl text-white flex items-center justify-center cursor-pointer"
                          >
                            {PIECE_UNICODE[myColor][pt]}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* My Header */}
              <div
                className={`rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2 ${
                  isMyTurn
                    ? 'bg-emerald-500/20 border-emerald-400/60'
                    : 'glass-well border-outline-variant/25'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-lg">{myColor === 'w' ? '♔' : '♚'}</span>
                  <span className="text-xs sm:text-sm font-headline font-extrabold text-on-surface truncate">
                    {mySeat?.displayName || myShortName} (You)
                  </span>
                  <UnoGemBadge netWins={myNetWins} size="xs" />
                  {isMyTurn && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-400 text-black text-[9.5px] font-mono font-black uppercase">
                      Your Move
                    </span>
                  )}
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-black/40 border border-outline-variant/30 text-xs font-mono font-black text-on-surface flex items-center gap-1 shrink-0">
                  <Clock className="w-3 h-3 text-emerald-300" />
                  {formatClock(getLiveClock(mySeat))}
                </span>
              </div>
            </div>

            {/* Right Sidebar: Status, Moves & Result */}
            <div className="lg:col-span-4 space-y-4">
              <div className="glass-panel rounded-3xl p-4 border border-outline-variant/25 space-y-3">
                <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-300 font-bold block">
                  Match Telemetry
                </span>
                <p className="text-xs font-mono text-on-surface">{room.lastActionLog}</p>
                {room.game.inCheck && room.status === 'playing' && (
                  <div className="px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-200 text-xs font-mono font-bold">
                    ⚠️ CHECK!
                  </div>
                )}

                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-on-surface-variant block">
                    Move Log ({room.game.moveHistory.length} moves)
                  </span>
                  <div className="glass-well rounded-xl p-2.5 max-h-44 overflow-y-auto text-[11px] font-mono text-on-surface-variant grid grid-cols-2 gap-x-3 gap-y-1">
                    {room.game.moveHistory.length === 0 ? (
                      <span className="col-span-2 opacity-60">Waiting for 1st move...</span>
                    ) : (
                      room.game.moveHistory.map((mv, i) => (
                        <span key={i}>
                          {i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}
                          <strong className="text-on-surface">{mv}</strong>
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {room.status === 'finished' && (
                <div className="glass-panel rounded-3xl p-5 border-2 border-amber-400/55 text-center space-y-3">
                  <Trophy className="w-10 h-10 text-amber-300 mx-auto" />
                  <h4 className="text-lg font-headline font-black text-on-surface">
                    {room.winnerId === 'draw'
                      ? '🤝 Match Draw!'
                      : room.winnerId === student.id
                      ? '🎉 YOU WON!'
                      : `Winner: ${
                          room.players.find((p) => p.id === room.winnerId)?.displayName || 'Opponent'
                        }`}
                  </h4>
                  <p className="text-[11px] font-mono text-on-surface-variant">
                    {isPracticeBot
                      ? 'Bot practice complete (no E$ or rank change).'
                      : room.winnerId === 'draw'
                      ? 'Draw — 0 rank change.'
                      : room.mode === 'ranked'
                      ? room.winnerId === student.id
                        ? `+E$${myGemTier.matchReward} credited & +1 Chess Ranked Win!`
                        : 'Match lost (-1 Chess Ranked Net Win).'
                      : room.winnerId === student.id
                      ? '+E$10 Custom Chess prize credited!'
                      : 'Custom Chess finished — zero rank loss!'}
                  </p>
                  <div className="flex flex-col gap-2 pt-1">
                    {(room.mode === 'custom' || isPracticeBot) && isHost && (
                      <button
                        type="button"
                        onClick={() => {
                          const restarted = startChessRound(room);
                          setRoom(restarted);
                          roomBusRef.current?.send({ type: 'CHESS_STATE_SYNC', state: restarted });
                        }}
                        className="liquid-button-primary py-2.5 rounded-xl text-xs font-headline font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>Play Rematch (Swap Colors)</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleLeaveCurrentRoom}
                      className="py-2.5 rounded-xl glass-pill text-xs font-headline font-bold text-on-surface cursor-pointer"
                    >
                      Back to Chess Lobby
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // CHESS ARENA LOBBY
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
  const openRoomList = Object.values(openRooms) as ChessRoomSummary[];

  return (
    <div className="space-y-5">
      {/* Chess Gem Standing Header */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 border border-cyan-400/35 specular-edge space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 border border-cyan-400/45 flex items-center justify-center">
              <UnoGemIcon gemId={myGemTier.id} className="w-7 h-7" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-300 font-bold block">
                Chess Ranked Gem Standing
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

        <div className="w-full h-2.5 rounded-full bg-black/40 overflow-hidden border border-outline-variant/25">
          <div
            className={`h-full bg-gradient-to-r ${myGemTier.gradientFromTo} transition-all duration-500`}
            style={{ width: `${Math.max(4, progressPercent)}%` }}
          />
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowGemRoadmap((prev) => !prev)}
            className="text-xs font-mono text-cyan-300 hover:underline flex items-center gap-1 cursor-pointer"
          >
            {showGemRoadmap ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>View All 8 Chess Gem Badges &amp; Match Prizes (Same as UNO)</span>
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

      {/* Ranked vs Custom / AI Practice Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-panel rounded-3xl p-5 sm:p-6 border border-amber-400/40 specular-edge flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-400/20 border border-amber-400/45 flex items-center justify-center text-amber-300">
                <Swords className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-amber-300 font-bold block">
                  1v1 Competitive Gem Ladder
                </span>
                <h3 className="text-lg font-headline font-extrabold text-on-surface">
                  Ranked Chess (5-Min Blitz)
                </h3>
              </div>
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Play a classmate 1v1 to climb from <strong>Bronze Gem</strong> to{' '}
              <strong>Diamond Gem</strong>! Earn{' '}
              <strong className="text-emerald-300">+E${myGemTier.matchReward}</strong> per win
              (losing costs -1 net win; draws are safe).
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
              {isSearchingRanked ? 'Finding Opponent...' : 'Find / Host Ranked Chess (1v1)'}
            </span>
          </button>
        </div>

        <div className="glass-panel rounded-3xl p-5 sm:p-6 border border-cyan-400/40 specular-edge flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-cyan-400/20 border border-cyan-400/45 flex items-center justify-center text-cyan-300">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-300 font-bold block">
                  Friendly &amp; AI Practice • Zero Rank Loss
                </span>
                <h3 className="text-lg font-headline font-extrabold text-on-surface">
                  Custom Chess &amp; Bot Practice
                </h3>
              </div>
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Challenge a friend with a 4-letter Room Code for{' '}
              <strong className="text-emerald-300">+E$10/round</strong>, or practice anytime against
              the built-in Chess AI Bot!
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleCreateRoom('custom', false)}
                className="liquid-button-primary py-2.5 rounded-xl text-xs font-headline font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create 1v1 Room</span>
              </button>
              <button
                type="button"
                onClick={() => handleCreateRoom('custom', true)}
                className="glass-pill border border-cyan-400/45 py-2.5 rounded-xl text-xs font-headline font-bold text-cyan-200 flex items-center justify-center gap-1.5 cursor-pointer hover:bg-cyan-500/15"
              >
                <Bot className="w-3.5 h-3.5" />
                <span>Practice vs Bot</span>
              </button>
            </div>
          </div>

          <form
            onSubmit={handleJoinByCode}
            className="flex items-center gap-2 pt-2 border-t border-outline-variant/20"
          >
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

      {/* Live Open Chess Rooms */}
      {openRoomList.length > 0 && (
        <div className="glass-panel rounded-3xl p-5 border border-outline-variant/25 space-y-3">
          <h4 className="text-xs font-mono uppercase tracking-widest text-cyan-300 font-bold">
            Live Open Chess Tables ({openRoomList.length})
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
                    Code: {summary.roomCode} • {summary.playerCount}/2 Players
                  </span>
                </div>
                <button
                  type="button"
                  disabled={summary.playerCount >= 2}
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
