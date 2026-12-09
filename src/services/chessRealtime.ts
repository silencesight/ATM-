import { UnoGemId } from '../types';
import {
  ChessColor,
  ChessGameState,
  ChessMove,
  applyChessMove,
  createInitialChessGame,
} from './chessEngine';

export interface ChessPlayerSeat {
  id: string;
  displayName: string;
  gemId: UnoGemId;
  netWins: number;
  isBot: boolean;
  color: ChessColor;
  timeRemainingMs: number;
}

export interface ChessRoomState {
  roomId: string;
  roomCode: string;
  mode: 'ranked' | 'custom';
  hostId: string;
  status: 'waiting' | 'playing' | 'finished';
  roundNumber: number;
  matchId: string;
  players: ChessPlayerSeat[];
  game: ChessGameState;
  winnerId: string | 'draw' | null;
  lastTurnStartedMs: number;
  lastActionLog: string;
  updatedAtMs: number;
}

export interface ChessRoomSummary {
  roomId: string;
  roomCode: string;
  mode: 'ranked' | 'custom';
  hostId: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  status: 'waiting' | 'playing' | 'finished';
  updatedAtMs: number;
}

export type ChessLobbySignal =
  | { type: 'CHESS_LOBBY_ANNOUNCE'; summary: ChessRoomSummary }
  | { type: 'CHESS_LOBBY_CLOSED'; roomId: string }
  | { type: 'CHESS_LOBBY_DISCOVER' };

export type ChessRoomSignal =
  | {
      type: 'CHESS_JOIN_REQUEST';
      roomId: string;
      player: Omit<ChessPlayerSeat, 'color' | 'timeRemainingMs'>;
    }
  | {
      type: 'CHESS_LEAVE_ROOM';
      roomId: string;
      playerId: string;
    }
  | {
      type: 'CHESS_MOVE_INTENT';
      roomId: string;
      playerId: string;
      move: ChessMove;
    }
  | {
      type: 'CHESS_RESIGN_INTENT';
      roomId: string;
      playerId: string;
    }
  | {
      type: 'CHESS_STATE_SYNC';
      state: ChessRoomState;
    }
  | {
      type: 'CHESS_ROOM_DISBANDED';
      roomId: string;
    };

export const CHESS_INITIAL_CLOCK_MS = 5 * 60 * 1000; // 5-minute Blitz per side

export function startChessRound(room: ChessRoomState): ChessRoomState {
  const now = Date.now();
  const nextRound = room.roundNumber + 1;
  // Swap White/Black every rematch so both students get White fairly
  const swapColors = nextRound % 2 === 0 && room.players.length === 2;
  const seated: ChessPlayerSeat[] = room.players.map((p, idx) => ({
    ...p,
    color: swapColors ? (idx === 0 ? 'b' : 'w') : idx === 0 ? 'w' : 'b',
    timeRemainingMs: CHESS_INITIAL_CLOCK_MS,
  }));
  const whitePlayer = seated.find((p) => p.color === 'w');

  return {
    ...room,
    status: 'playing',
    roundNumber: nextRound,
    matchId: `chess_${room.mode}_${room.roomCode}_r${nextRound}_${now}`,
    players: seated,
    game: createInitialChessGame(),
    winnerId: null,
    lastTurnStartedMs: now,
    lastActionLog: `Round #${nextRound} started! ${whitePlayer?.displayName || 'White'} plays first.`,
    updatedAtMs: now,
  };
}

export function applyChessRoomMove(
  room: ChessRoomState,
  playerId: string,
  move: ChessMove
): ChessRoomState {
  if (room.status !== 'playing') return room;
  const activeSeat = room.players.find((p) => p.color === room.game.turn);
  if (!activeSeat || activeSeat.id !== playerId) return room;

  const now = Date.now();
  const elapsed = Math.max(0, now - room.lastTurnStartedMs);
  const remainingAfterTurn = Math.max(0, activeSeat.timeRemainingMs - elapsed);

  // Check if player flagged on time
  if (remainingAfterTurn <= 0) {
    const opp = room.players.find((p) => p.id !== activeSeat.id);
    return {
      ...room,
      status: 'finished',
      players: room.players.map((p) =>
        p.id === activeSeat.id ? { ...p, timeRemainingMs: 0 } : p
      ),
      game: { ...room.game, status: 'timeout', winner: opp?.color || null },
      winnerId: opp?.id || null,
      lastActionLog: `⏱️ ${activeSeat.displayName} ran out of time! ${opp?.displayName || 'Opponent'} wins!`,
      updatedAtMs: now,
    };
  }

  const nextGame = applyChessMove(room.game, move);
  if (nextGame === room.game) return room; // illegal move ignored

  const updatedPlayers = room.players.map((p) =>
    p.id === activeSeat.id ? { ...p, timeRemainingMs: remainingAfterTurn } : p
  );

  let nextStatus: ChessRoomState['status'] = 'playing';
  let winnerId: ChessRoomState['winnerId'] = null;
  const lastNotation = nextGame.moveHistory[nextGame.moveHistory.length - 1] || '';
  let logText = `${activeSeat.displayName} played ${lastNotation}`;

  if (nextGame.status !== 'playing') {
    nextStatus = 'finished';
    if (nextGame.winner === 'draw') {
      winnerId = 'draw';
      logText = `🤝 Draw (${nextGame.status.replace('draw_', '')}) after ${lastNotation}!`;
    } else if (nextGame.winner === 'w' || nextGame.winner === 'b') {
      const winnerSeat = updatedPlayers.find((p) => p.color === nextGame.winner);
      winnerId = winnerSeat?.id || null;
      logText = `♔ Checkmate! ${winnerSeat?.displayName || 'Winner'} wins with ${lastNotation}!`;
    }
  }

  return {
    ...room,
    status: nextStatus,
    players: updatedPlayers,
    game: nextGame,
    winnerId,
    lastTurnStartedMs: now,
    lastActionLog: logText,
    updatedAtMs: now,
  };
}

export function applyChessResign(room: ChessRoomState, playerId: string): ChessRoomState {
  if (room.status !== 'playing') return room;
  const resigner = room.players.find((p) => p.id === playerId);
  const opp = room.players.find((p) => p.id !== playerId);
  if (!resigner || !opp) return room;

  const now = Date.now();
  return {
    ...room,
    status: 'finished',
    game: { ...room.game, status: 'resigned', winner: opp.color },
    winnerId: opp.id,
    lastActionLog: `🏳️ ${resigner.displayName} resigned. ${opp.displayName} wins!`,
    updatedAtMs: now,
  };
}
