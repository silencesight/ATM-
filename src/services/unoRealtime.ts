import { RealtimeChannel } from '@supabase/supabase-js';
import { UnoGemId } from '../types';
import { getSupabaseClient } from './cloudSync';

export type UnoColor = 'red' | 'blue' | 'green' | 'yellow' | 'wild';
export type UnoActiveColor = 'red' | 'blue' | 'green' | 'yellow';

export type UnoValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild'
  | 'wild4';

export interface UnoCard {
  uid: string;
  color: UnoColor;
  value: UnoValue;
}

export interface UnoPlayer {
  id: string;
  displayName: string; // FirstName L.
  avatarUrl?: string;
  gemId: UnoGemId;
  netWins: number;
  isBot: boolean;
  hand: UnoCard[];
  calledUno: boolean;
  joinedAt: number;
}

export interface UnoRoomState {
  roomId: string;
  roomCode: string; // 4-char code
  mode: 'ranked' | 'custom';
  hostId: string;
  maxPlayers: number; // 4 for ranked, 2..10 for custom
  status: 'waiting' | 'playing' | 'finished';
  roundNumber: number;
  matchId: string;
  players: UnoPlayer[];
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  activeColor: UnoActiveColor;
  currentTurnIndex: number;
  direction: 1 | -1;
  turnDeadlineMs: number;
  winnerId: string | null;
  lastActionLog: string;
  updatedAtMs: number;
}

export interface UnoRoomSummary {
  roomId: string;
  roomCode: string;
  mode: 'ranked' | 'custom';
  hostId: string;
  hostName: string;
  playerCount: number;
  humanCount: number;
  maxPlayers: number;
  status: 'waiting' | 'playing' | 'finished';
  updatedAtMs: number;
}

export type LobbySignalMessage =
  | { type: 'LOBBY_ANNOUNCE'; summary: UnoRoomSummary }
  | { type: 'LOBBY_CLOSED'; roomId: string }
  | { type: 'LOBBY_DISCOVER' };

export type RoomSignalMessage =
  | {
      type: 'JOIN_REQUEST';
      roomId: string;
      player: Omit<UnoPlayer, 'hand' | 'calledUno'>;
    }
  | {
      type: 'LEAVE_ROOM';
      roomId: string;
      playerId: string;
    }
  | {
      type: 'PLAY_CARD_INTENT';
      roomId: string;
      playerId: string;
      cardUid: string;
      chosenColor?: UnoActiveColor;
      calledUno?: boolean;
    }
  | {
      type: 'DRAW_CARD_INTENT';
      roomId: string;
      playerId: string;
    }
  | {
      type: 'SHOUT_UNO_INTENT';
      roomId: string;
      playerId: string;
    }
  | {
      type: 'CATCH_UNO_INTENT';
      roomId: string;
      catcherId: string;
      targetId: string;
    }
  | {
      type: 'ROOM_STATE_SYNC';
      state: UnoRoomState;
    }
  | {
      type: 'ROOM_DISBANDED';
      roomId: string;
    };

export const UNO_TURN_DURATION_MS = 22000;

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return code;
}

export function buildUnoDeck(): UnoCard[] {
  const colors: UnoActiveColor[] = ['red', 'blue', 'green', 'yellow'];
  const deck: UnoCard[] = [];
  let seq = 1;

  for (const color of colors) {
    deck.push({ uid: `c_${seq++}`, color, value: '0' });
    const doubledValues: UnoValue[] = [
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      'skip',
      'reverse',
      'draw2',
    ];
    for (const val of doubledValues) {
      deck.push({ uid: `c_${seq++}`, color, value: val });
      deck.push({ uid: `c_${seq++}`, color, value: val });
    }
  }

  for (let i = 0; i < 4; i++) {
    deck.push({ uid: `c_${seq++}`, color: 'wild', value: 'wild' });
    deck.push({ uid: `c_${seq++}`, color: 'wild', value: 'wild4' });
  }

  return shuffleCards(deck);
}

export function shuffleCards(cards: UnoCard[]): UnoCard[] {
  const arr = cards.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function canPlayUnoCard(
  card: UnoCard,
  topCard: UnoCard | undefined,
  activeColor: UnoActiveColor
): boolean {
  if (!topCard) return true;
  if (card.color === 'wild') return true;
  if (card.color === activeColor) return true;
  if (card.value === topCard.value) return true;
  return false;
}

export function drawCardsFromState(
  drawPile: UnoCard[],
  discardPile: UnoCard[],
  count: number
): { drawn: UnoCard[]; nextDrawPile: UnoCard[]; nextDiscardPile: UnoCard[] } {
  let currentDraw = drawPile.slice();
  let currentDiscard = discardPile.slice();
  const drawn: UnoCard[] = [];

  for (let i = 0; i < count; i++) {
    if (currentDraw.length === 0) {
      if (currentDiscard.length <= 1) {
        // Emergency fresh deck if 10 players hold massive hands
        currentDraw = buildUnoDeck();
      } else {
        const top = currentDiscard[currentDiscard.length - 1];
        const recycled = shuffleCards(currentDiscard.slice(0, -1));
        currentDraw = recycled;
        currentDiscard = [top];
      }
    }
    const nextCard = currentDraw.pop();
    if (nextCard) drawn.push(nextCard);
  }

  return {
    drawn,
    nextDrawPile: currentDraw,
    nextDiscardPile: currentDiscard,
  };
}

export function startUnoRound(room: UnoRoomState): UnoRoomState {
  const freshDeck = buildUnoDeck();
  let cursor = 0;

  const dealtPlayers: UnoPlayer[] = room.players.map((p) => {
    const hand = freshDeck.slice(cursor, cursor + 7);
    cursor += 7;
    return {
      ...p,
      hand,
      calledUno: false,
    };
  });

  const remaining = freshDeck.slice(cursor);
  // Pick a guaranteed colored number card as initial discard
  let startIdx = remaining.findIndex(
    (c) =>
      c.color !== 'wild' &&
      c.value !== 'skip' &&
      c.value !== 'reverse' &&
      c.value !== 'draw2'
  );
  if (startIdx === -1) startIdx = 0;
  const firstCard = remaining[startIdx];
  const drawPile = remaining.filter((_, i) => i !== startIdx);
  const startColor: UnoActiveColor =
    firstCard.color === 'wild' ? 'red' : firstCard.color;

  const nextRound = room.roundNumber + 1;
  const now = Date.now();

  return {
    ...room,
    status: 'playing',
    roundNumber: nextRound,
    matchId: `uno_${room.mode}_${room.roomCode}_r${nextRound}_${now}`,
    players: dealtPlayers,
    drawPile,
    discardPile: [firstCard],
    activeColor: startColor,
    currentTurnIndex: 0,
    direction: 1,
    turnDeadlineMs: now + UNO_TURN_DURATION_MS,
    winnerId: null,
    lastActionLog: `Round #${nextRound} started! ${dealtPlayers[0]?.displayName}'s turn.`,
    updatedAtMs: now,
  };
}

function advanceIndex(current: number, step: number, total: number): number {
  return ((current + step) % total + total) % total;
}

export function applyPlayCardMove(
  room: UnoRoomState,
  playerId: string,
  cardUid: string,
  chosenColor?: UnoActiveColor,
  calledUnoNow?: boolean
): UnoRoomState {
  if (room.status !== 'playing') return room;
  const pIndex = room.players.findIndex((p) => p.id === playerId);
  if (pIndex === -1 || pIndex !== room.currentTurnIndex) return room;

  const player = room.players[pIndex];
  const card = player.hand.find((c) => c.uid === cardUid);
  if (!card) return room;

  const topCard = room.discardPile[room.discardPile.length - 1];
  if (!canPlayUnoCard(card, topCard, room.activeColor)) return room;

  const nextHand = player.hand.filter((c) => c.uid !== cardUid);
  const nextDiscard = [...room.discardPile, card];
  let nextDraw = room.drawPile.slice();
  let nextDirection = room.direction;
  const nextColor: UnoActiveColor =
    card.color === 'wild' ? chosenColor || 'red' : card.color;

  const totalPlayers = room.players.length;
  const now = Date.now();

  // Check instant victory!
  if (nextHand.length === 0) {
    const finishedPlayers = room.players.map((p, i) =>
      i === pIndex ? { ...p, hand: [], calledUno: true } : p
    );
    return {
      ...room,
      status: 'finished',
      players: finishedPlayers,
      discardPile: nextDiscard,
      activeColor: nextColor,
      winnerId: player.id,
      lastActionLog: `🏆 ${player.displayName} played their final card and WON!`,
      updatedAtMs: now,
    };
  }

  let nextPlayers = room.players.map((p, i) =>
    i === pIndex
      ? {
          ...p,
          hand: nextHand,
          calledUno: nextHand.length === 1 ? Boolean(p.calledUno || calledUnoNow) : false,
        }
      : p
  );

  let step = nextDirection;
  let logText = `${player.displayName} played ${
    card.color === 'wild' ? '' : card.color.toUpperCase() + ' '
  }${card.value.toUpperCase()}`;

  if (card.value === 'reverse') {
    if (totalPlayers === 2) {
      // Official 2-player UNO rule: Reverse acts as Skip!
      step = nextDirection * 2;
      logText += ' (2P Reverse = Play Again!)';
    } else {
      nextDirection = (nextDirection * -1) as 1 | -1;
      step = nextDirection;
      logText += ' (Direction Reversed!)';
    }
  } else if (card.value === 'skip') {
    const skippedIdx = advanceIndex(pIndex, nextDirection, totalPlayers);
    logText += ` (${nextPlayers[skippedIdx].displayName} Skipped!)`;
    step = nextDirection * 2;
  } else if (card.value === 'draw2') {
    const victimIdx = advanceIndex(pIndex, nextDirection, totalPlayers);
    const drawRes = drawCardsFromState(nextDraw, nextDiscard, 2);
    nextDraw = drawRes.nextDrawPile;
    nextPlayers = nextPlayers.map((p, i) =>
      i === victimIdx ? { ...p, hand: [...p.hand, ...drawRes.drawn], calledUno: false } : p
    );
    logText += ` (${nextPlayers[victimIdx].displayName} draws +2 & loses turn!)`;
    step = nextDirection * 2;
  } else if (card.value === 'wild4') {
    const victimIdx = advanceIndex(pIndex, nextDirection, totalPlayers);
    const drawRes = drawCardsFromState(nextDraw, nextDiscard, 4);
    nextDraw = drawRes.nextDrawPile;
    nextPlayers = nextPlayers.map((p, i) =>
      i === victimIdx ? { ...p, hand: [...p.hand, ...drawRes.drawn], calledUno: false } : p
    );
    logText += ` → ${nextColor.toUpperCase()} (${nextPlayers[victimIdx].displayName} draws +4!)`;
    step = nextDirection * 2;
  } else if (card.value === 'wild') {
    logText += ` → Chose ${nextColor.toUpperCase()}`;
  }

  const nextTurnIndex = advanceIndex(pIndex, step, totalPlayers);

  return {
    ...room,
    players: nextPlayers,
    drawPile: nextDraw,
    discardPile: nextDiscard,
    activeColor: nextColor,
    direction: nextDirection,
    currentTurnIndex: nextTurnIndex,
    turnDeadlineMs: now + UNO_TURN_DURATION_MS,
    lastActionLog: logText,
    updatedAtMs: now,
  };
}

export function applyDrawCardMove(room: UnoRoomState, playerId: string): UnoRoomState {
  if (room.status !== 'playing') return room;
  const pIndex = room.players.findIndex((p) => p.id === playerId);
  if (pIndex === -1 || pIndex !== room.currentTurnIndex) return room;

  const player = room.players[pIndex];
  const drawRes = drawCardsFromState(room.drawPile, room.discardPile, 1);
  const now = Date.now();
  const nextPlayers = room.players.map((p, i) =>
    i === pIndex ? { ...p, hand: [...p.hand, ...drawRes.drawn], calledUno: false } : p
  );
  const nextTurnIndex = advanceIndex(pIndex, room.direction, room.players.length);

  return {
    ...room,
    players: nextPlayers,
    drawPile: drawRes.nextDrawPile,
    discardPile: drawRes.nextDiscardPile,
    currentTurnIndex: nextTurnIndex,
    turnDeadlineMs: now + UNO_TURN_DURATION_MS,
    lastActionLog: `${player.displayName} drew 1 card.`,
    updatedAtMs: now,
  };
}

export function applyShoutUno(room: UnoRoomState, playerId: string): UnoRoomState {
  if (room.status !== 'playing') return room;
  const target = room.players.find((p) => p.id === playerId);
  if (!target || target.hand.length > 2 || target.calledUno) return room;

  const now = Date.now();
  return {
    ...room,
    players: room.players.map((p) => (p.id === playerId ? { ...p, calledUno: true } : p)),
    lastActionLog: `🔥 ${target.displayName} shouted "UNO!"`,
    updatedAtMs: now,
  };
}

export function applyCatchMissedUno(
  room: UnoRoomState,
  catcherId: string,
  targetId: string
): UnoRoomState {
  if (room.status !== 'playing' || catcherId === targetId) return room;
  const catcher = room.players.find((p) => p.id === catcherId);
  const target = room.players.find((p) => p.id === targetId);
  if (!catcher || !target) return room;
  if (target.hand.length !== 1 || target.calledUno) return room;

  const drawRes = drawCardsFromState(room.drawPile, room.discardPile, 2);
  const now = Date.now();
  return {
    ...room,
    players: room.players.map((p) =>
      p.id === targetId
        ? { ...p, hand: [...p.hand, ...drawRes.drawn], calledUno: false }
        : p
    ),
    drawPile: drawRes.nextDrawPile,
    discardPile: drawRes.nextDiscardPile,
    lastActionLog: `🚨 ${catcher.displayName} caught ${target.displayName} forgetting UNO! (+2 penalty cards)`,
    updatedAtMs: now,
  };
}

export function chooseSmartBotMove(room: UnoRoomState, botPlayer: UnoPlayer): {
  action: 'play' | 'draw';
  cardUid?: string;
  chosenColor?: UnoActiveColor;
  shoutUno?: boolean;
} {
  const topCard = room.discardPile[room.discardPile.length - 1];
  const playable = botPlayer.hand.filter((c) => canPlayUnoCard(c, topCard, room.activeColor));

  if (playable.length === 0) {
    return { action: 'draw' };
  }

  // Prefer action/colored cards first, save wilds for when needed
  const sorted = playable.slice().sort((a, b) => {
    const score = (c: UnoCard) => {
      if (c.value === 'draw2') return 5;
      if (c.value === 'skip' || c.value === 'reverse') return 4;
      if (c.color !== 'wild') return 3;
      if (c.value === 'wild') return 2;
      return 1; // wild4 last
    };
    return score(b) - score(a);
  });

  const chosen = sorted[0];
  let chosenColor: UnoActiveColor | undefined;
  if (chosen.color === 'wild') {
    const counts: Record<UnoActiveColor, number> = { red: 0, blue: 0, green: 0, yellow: 0 };
    for (const c of botPlayer.hand) {
      if (c.color !== 'wild') counts[c.color]++;
    }
    chosenColor = (Object.keys(counts) as UnoActiveColor[]).sort(
      (a, b) => counts[b] - counts[a]
    )[0] || 'red';
  }

  return {
    action: 'play',
    cardUid: chosen.uid,
    chosenColor,
    shoutUno: botPlayer.hand.length === 2 ? Math.random() < 0.85 : false,
  };
}

const BOT_NAMES = ['Bot Leo', 'Bot Maya', 'Bot Kai', 'Bot Nova', 'Bot Zoe', 'Bot Max'];

export function createAiBotPlayer(index: number, targetGemId: UnoGemId = 'bronze'): UnoPlayer {
  return {
    id: `bot_${index}_${Math.random().toString(36).slice(2, 6)}`,
    displayName: BOT_NAMES[index % BOT_NAMES.length],
    gemId: targetGemId,
    netWins: 5,
    isBot: true,
    hand: [],
    calledUno: false,
    joinedAt: Date.now() + index,
  };
}

/**
 * Dual-transport Pub/Sub Channel (Supabase Realtime Broadcast + Local BroadcastChannel)
 */
export interface UnoRealtimeBus<T> {
  send: (msg: T) => void;
  close: () => void;
}

export function createUnoChannelBus<T>(
  channelTopic: string,
  onMessage: (msg: T) => void,
  dbUrl?: string,
  supabaseKey?: string
): UnoRealtimeBus<T> {
  let closed = false;
  let bc: BroadcastChannel | null = null;
  let sbChannel: RealtimeChannel | null = null;
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  const seenIds = new Set<string>();
  const senderTabId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const handleEnvelope = (raw: unknown) => {
    if (closed || !raw || typeof raw !== 'object') return;
    const env = raw as { _id?: string; _sender?: string; data?: T };
    if (env._sender === senderTabId) return;
    if (env._id) {
      if (seenIds.has(env._id)) return;
      seenIds.add(env._id);
      if (seenIds.size > 400) {
        const first = seenIds.values().next().value;
        if (first) seenIds.delete(first);
      }
    }
    if (env.data !== undefined) {
      onMessage(env.data);
    }
  };

  try {
    bc = new BroadcastChannel(`local_${channelTopic}`);
    bc.onmessage = (ev) => handleEnvelope(ev.data);
  } catch {
    // ignore if BroadcastChannel unsupported
  }

  if (supabase) {
    try {
      sbChannel = supabase
        .channel(channelTopic, {
          config: {
            broadcast: { self: false },
          },
        })
        .on('broadcast', { event: 'uno_evt' }, (payload) => {
          handleEnvelope(payload?.payload);
        })
        .subscribe();
    } catch {
      // ignore websocket error
    }
  }

  return {
    send: (msg: T) => {
      if (closed) return;
      const envelope = {
        _id: `${senderTabId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        _sender: senderTabId,
        data: msg,
      };
      try {
        bc?.postMessage(envelope);
      } catch {
        // ignore
      }
      if (sbChannel) {
        try {
          sbChannel.send({
            type: 'broadcast',
            event: 'uno_evt',
            payload: envelope,
          });
        } catch {
          // ignore
        }
      }
    },
    close: () => {
      closed = true;
      try {
        bc?.close();
      } catch {
        // ignore
      }
      if (sbChannel && supabase) {
        try {
          supabase.removeChannel(sbChannel);
        } catch {
          // ignore
        }
      }
    },
  };
}
