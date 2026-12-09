export type ChessColor = 'w' | 'b';
export type ChessPieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PromotionPieceType = 'q' | 'r' | 'b' | 'n';

export interface ChessPiece {
  color: ChessColor;
  type: ChessPieceType;
}

export type ChessBoard = (ChessPiece | null)[][]; // 8x8: row 0 = rank 8 (black back rank), row 7 = rank 1 (white back rank)

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface ChessSquare {
  r: number;
  c: number;
}

export interface ChessMove {
  from: ChessSquare;
  to: ChessSquare;
  promotion?: PromotionPieceType;
  isCastle?: 'K' | 'Q';
  isEnPassant?: boolean;
  captured?: ChessPiece | null;
  notation?: string;
}

export interface ChessGameState {
  board: ChessBoard;
  turn: ChessColor;
  castling: CastlingRights;
  enPassantTarget: ChessSquare | null;
  halfmoveClock: number;
  fullmoveNumber: number;
  moveHistory: string[];
  capturedByWhite: ChessPieceType[];
  capturedByBlack: ChessPieceType[];
  status: 'playing' | 'checkmate' | 'stalemate' | 'draw_insufficient' | 'draw_50' | 'resigned' | 'timeout';
  winner: ChessColor | 'draw' | null;
  inCheck: boolean;
  lastMove: { from: ChessSquare; to: ChessSquare } | null;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function squareToAlg(sq: ChessSquare): string {
  return `${FILES[sq.c]}${8 - sq.r}`;
}

export function createInitialChessGame(): ChessGameState {
  const backRank: ChessPieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  const board: ChessBoard = Array.from({ length: 8 }, () => Array(8).fill(null));

  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: backRank[c] };
    board[1][c] = { color: 'b', type: 'p' };
    board[6][c] = { color: 'w', type: 'p' };
    board[7][c] = { color: 'w', type: backRank[c] };
  }

  return {
    board,
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassantTarget: null,
    halfmoveClock: 0,
    fullmoveNumber: 1,
    moveHistory: [],
    capturedByWhite: [],
    capturedByBlack: [],
    status: 'playing',
    winner: null,
    inCheck: false,
    lastMove: null,
  };
}

function cloneBoard(board: ChessBoard): ChessBoard {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function oppositeColor(color: ChessColor): ChessColor {
  return color === 'w' ? 'b' : 'w';
}

export function findKingSquare(board: ChessBoard, color: ChessColor): ChessSquare | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') {
        return { r, c };
      }
    }
  }
  return null;
}

export function isSquareAttacked(
  board: ChessBoard,
  targetR: number,
  targetC: number,
  byColor: ChessColor
): boolean {
  // 1. Pawn attacks
  const pawnDir = byColor === 'w' ? 1 : -1; // If attacker is white, attacker pawn sits at targetR + 1
  for (const dc of [-1, 1]) {
    const pr = targetR + pawnDir;
    const pc = targetC + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === byColor && p.type === 'p') return true;
    }
  }

  // 2. Knight attacks
  const knightOffsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = targetR + dr;
    const nc = targetC + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // 3. King attacks (adjacent)
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = targetR + dr;
      const kc = targetC + dc;
      if (inBounds(kr, kc)) {
        const p = board[kr][kc];
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }

  // 4. Orthogonal rays (Rook / Queen)
  const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of ortho) {
    let r = targetR + dr;
    let c = targetC + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // 5. Diagonal rays (Bishop / Queen)
  const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diag) {
    let r = targetR + dr;
    let c = targetC + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

export function isKingInCheck(board: ChessBoard, color: ChessColor): boolean {
  const kSq = findKingSquare(board, color);
  if (!kSq) return false;
  return isSquareAttacked(board, kSq.r, kSq.c, oppositeColor(color));
}

function generatePseudoMoves(state: ChessGameState, color: ChessColor): ChessMove[] {
  const moves: ChessMove[] = [];
  const { board, castling, enPassantTarget } = state;
  const enemy = oppositeColor(color);

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece || piece.color !== color) continue;

      if (piece.type === 'p') {
        const dir = color === 'w' ? -1 : 1;
        const startRow = color === 'w' ? 6 : 1;
        const promoRow = color === 'w' ? 0 : 7;

        // Forward 1
        const r1 = r + dir;
        if (inBounds(r1, c) && !board[r1][c]) {
          if (r1 === promoRow) {
            for (const promo of ['q', 'r', 'b', 'n'] as PromotionPieceType[]) {
              moves.push({ from: { r, c }, to: { r: r1, c }, promotion: promo });
            }
          } else {
            moves.push({ from: { r, c }, to: { r: r1, c } });
            // Forward 2 from start
            const r2 = r + dir * 2;
            if (r === startRow && inBounds(r2, c) && !board[r2][c]) {
              moves.push({ from: { r, c }, to: { r: r2, c } });
            }
          }
        }

        // Captures & En Passant
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (!inBounds(r1, nc)) continue;
          const target = board[r1][nc];
          if (target && target.color === enemy) {
            if (r1 === promoRow) {
              for (const promo of ['q', 'r', 'b', 'n'] as PromotionPieceType[]) {
                moves.push({
                  from: { r, c },
                  to: { r: r1, c: nc },
                  promotion: promo,
                  captured: target,
                });
              }
            } else {
              moves.push({ from: { r, c }, to: { r: r1, c: nc }, captured: target });
            }
          } else if (enPassantTarget && enPassantTarget.r === r1 && enPassantTarget.c === nc) {
            moves.push({
              from: { r, c },
              to: { r: r1, c: nc },
              isEnPassant: true,
              captured: board[r][nc],
            });
          }
        }
      } else if (piece.type === 'n') {
        const offsets = [
          [-2, -1], [-2, 1], [-1, -2], [-1, 2],
          [1, -2], [1, 2], [2, -1], [2, 1],
        ];
        for (const [dr, dc] of offsets) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const t = board[nr][nc];
          if (!t || t.color === enemy) {
            moves.push({ from: { r, c }, to: { r: nr, c: nc }, captured: t });
          }
        }
      } else if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
        const dirs =
          piece.type === 'b'
            ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
            : piece.type === 'r'
            ? [[-1, 0], [1, 0], [0, -1], [0, 1]]
            : [
                [-1, -1], [-1, 1], [1, -1], [1, 1],
                [-1, 0], [1, 0], [0, -1], [0, 1],
              ];
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (inBounds(nr, nc)) {
            const t = board[nr][nc];
            if (!t) {
              moves.push({ from: { r, c }, to: { r: nr, c: nc } });
            } else {
              if (t.color === enemy) {
                moves.push({ from: { r, c }, to: { r: nr, c: nc }, captured: t });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (piece.type === 'k') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const t = board[nr][nc];
            if (!t || t.color === enemy) {
              moves.push({ from: { r, c }, to: { r: nr, c: nc }, captured: t });
            }
          }
        }

        // Castling
        const homeRow = color === 'w' ? 7 : 0;
        if (r === homeRow && c === 4 && !isSquareAttacked(board, homeRow, 4, enemy)) {
          const canK = color === 'w' ? castling.wK : castling.bK;
          if (
            canK &&
            !board[homeRow][5] &&
            !board[homeRow][6] &&
            board[homeRow][7]?.type === 'r' &&
            board[homeRow][7]?.color === color &&
            !isSquareAttacked(board, homeRow, 5, enemy) &&
            !isSquareAttacked(board, homeRow, 6, enemy)
          ) {
            moves.push({ from: { r, c }, to: { r: homeRow, c: 6 }, isCastle: 'K' });
          }

          const canQ = color === 'w' ? castling.wQ : castling.bQ;
          if (
            canQ &&
            !board[homeRow][3] &&
            !board[homeRow][2] &&
            !board[homeRow][1] &&
            board[homeRow][0]?.type === 'r' &&
            board[homeRow][0]?.color === color &&
            !isSquareAttacked(board, homeRow, 3, enemy) &&
            !isSquareAttacked(board, homeRow, 2, enemy)
          ) {
            moves.push({ from: { r, c }, to: { r: homeRow, c: 2 }, isCastle: 'Q' });
          }
        }
      }
    }
  }

  return moves;
}

function applyRawBoardMove(board: ChessBoard, move: ChessMove): ChessBoard {
  const next = cloneBoard(board);
  const moving = next[move.from.r][move.from.c];
  if (!moving) return next;

  next[move.from.r][move.from.c] = null;

  if (move.isEnPassant) {
    next[move.from.r][move.to.c] = null;
  }

  if (move.isCastle === 'K') {
    const r = move.from.r;
    next[r][5] = next[r][7];
    next[r][7] = null;
  } else if (move.isCastle === 'Q') {
    const r = move.from.r;
    next[r][3] = next[r][0];
    next[r][0] = null;
  }

  next[move.to.r][move.to.c] = move.promotion
    ? { color: moving.color, type: move.promotion }
    : moving;

  return next;
}

export function getLegalMoves(state: ChessGameState, fromSquare?: ChessSquare): ChessMove[] {
  if (state.status !== 'playing') return [];
  const pseudo = generatePseudoMoves(state, state.turn);
  return pseudo.filter((mv) => {
    if (fromSquare && (mv.from.r !== fromSquare.r || mv.from.c !== fromSquare.c)) {
      return false;
    }
    const nextBoard = applyRawBoardMove(state.board, mv);
    return !isKingInCheck(nextBoard, state.turn);
  });
}

function isInsufficientMaterial(board: ChessBoard): boolean {
  const nonKings: { color: ChessColor; type: ChessPieceType; sqColor: number }[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.type === 'k') continue;
      if (p.type === 'p' || p.type === 'r' || p.type === 'q') return false;
      nonKings.push({ color: p.color, type: p.type, sqColor: (r + c) % 2 });
    }
  }
  if (nonKings.length <= 1) return true; // K vs K, K+B vs K, K+N vs K
  if (
    nonKings.length === 2 &&
    nonKings[0].type === 'b' &&
    nonKings[1].type === 'b' &&
    nonKings[0].sqColor === nonKings[1].sqColor
  ) {
    return true;
  }
  return false;
}

export function applyChessMove(state: ChessGameState, move: ChessMove): ChessGameState {
  if (state.status !== 'playing') return state;
  const moving = state.board[move.from.r][move.from.c];
  if (!moving || moving.color !== state.turn) return state;

  const legal = getLegalMoves(state, move.from).find(
    (m) =>
      m.to.r === move.to.r &&
      m.to.c === move.to.c &&
      (m.promotion || undefined) === (move.promotion || undefined)
  );
  if (!legal) return state;

  const nextBoard = applyRawBoardMove(state.board, legal);
  const nextTurn = oppositeColor(state.turn);

  // Update castling rights
  const nextCastling = { ...state.castling };
  if (moving.type === 'k') {
    if (moving.color === 'w') {
      nextCastling.wK = false;
      nextCastling.wQ = false;
    } else {
      nextCastling.bK = false;
      nextCastling.bQ = false;
    }
  }
  if (moving.type === 'r') {
    if (move.from.r === 7 && move.from.c === 0) nextCastling.wQ = false;
    if (move.from.r === 7 && move.from.c === 7) nextCastling.wK = false;
    if (move.from.r === 0 && move.from.c === 0) nextCastling.bQ = false;
    if (move.from.r === 0 && move.from.c === 7) nextCastling.bK = false;
  }
  if (legal.captured?.type === 'r') {
    if (legal.to.r === 0 && legal.to.c === 0) nextCastling.bQ = false;
    if (legal.to.r === 0 && legal.to.c === 7) nextCastling.bK = false;
    if (legal.to.r === 7 && legal.to.c === 0) nextCastling.wQ = false;
    if (legal.to.r === 7 && legal.to.c === 7) nextCastling.wK = false;
  }

  // En passant target if pawn jumped 2 squares
  let nextEnPassant: ChessSquare | null = null;
  if (moving.type === 'p' && Math.abs(legal.to.r - legal.from.r) === 2) {
    nextEnPassant = { r: (legal.from.r + legal.to.r) / 2, c: legal.from.c };
  }

  const nextCapturedWhite = legal.captured && state.turn === 'w'
    ? [...state.capturedByWhite, legal.captured.type]
    : state.capturedByWhite;
  const nextCapturedBlack = legal.captured && state.turn === 'b'
    ? [...state.capturedByBlack, legal.captured.type]
    : state.capturedByBlack;

  const nextHalfmove =
    moving.type === 'p' || legal.captured ? 0 : state.halfmoveClock + 1;
  const nextFullmove = state.turn === 'b' ? state.fullmoveNumber + 1 : state.fullmoveNumber;

  const inCheck = isKingInCheck(nextBoard, nextTurn);

  const probeState: ChessGameState = {
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassantTarget: nextEnPassant,
    halfmoveClock: nextHalfmove,
    fullmoveNumber: nextFullmove,
    moveHistory: state.moveHistory,
    capturedByWhite: nextCapturedWhite,
    capturedByBlack: nextCapturedBlack,
    status: 'playing',
    winner: null,
    inCheck,
    lastMove: { from: legal.from, to: legal.to },
  };

  const oppLegalMoves = getLegalMoves(probeState);
  let nextStatus: ChessGameState['status'] = 'playing';
  let nextWinner: ChessGameState['winner'] = null;

  if (oppLegalMoves.length === 0) {
    if (inCheck) {
      nextStatus = 'checkmate';
      nextWinner = state.turn;
    } else {
      nextStatus = 'stalemate';
      nextWinner = 'draw';
    }
  } else if (isInsufficientMaterial(nextBoard)) {
    nextStatus = 'draw_insufficient';
    nextWinner = 'draw';
  } else if (nextHalfmove >= 100) {
    nextStatus = 'draw_50';
    nextWinner = 'draw';
  }

  // Build clean move notation
  let notation = '';
  if (legal.isCastle === 'K') {
    notation = 'O-O';
  } else if (legal.isCastle === 'Q') {
    notation = 'O-O-O';
  } else {
    const pieceLetter = moving.type === 'p' ? '' : moving.type.toUpperCase();
    const captureMark = legal.captured ? 'x' : '';
    const pawnFile = moving.type === 'p' && legal.captured ? FILES[legal.from.c] : '';
    const promoPart = legal.promotion ? `=${legal.promotion.toUpperCase()}` : '';
    notation = `${pieceLetter}${pawnFile}${captureMark}${squareToAlg(legal.to)}${promoPart}`;
  }
  if (nextStatus === 'checkmate') notation += '#';
  else if (inCheck) notation += '+';

  return {
    ...probeState,
    moveHistory: [...state.moveHistory, notation],
    status: nextStatus,
    winner: nextWinner,
  };
}

const PIECE_VALUES: Record<ChessPieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

function evaluateBoardFor(state: ChessGameState, perspective: ChessColor): number {
  if (state.status === 'checkmate') {
    return state.winner === perspective ? 100000 : -100000;
  }
  if (state.status !== 'playing') return 0;

  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p) continue;
      // Central control bonus
      const centerDist = Math.abs(3.5 - r) + Math.abs(3.5 - c);
      const posBonus = p.type === 'p' || p.type === 'n' || p.type === 'b' ? (7 - centerDist) * 4 : 0;
      const val = PIECE_VALUES[p.type] + posBonus;
      score += p.color === perspective ? val : -val;
    }
  }
  if (state.inCheck) {
    score += state.turn === perspective ? -35 : 35;
  }
  return score;
}

/**
 * Fast depth-2 alpha-beta Chess AI for Practice / Bot matches (<35ms).
 */
export function chooseSmartChessBotMove(state: ChessGameState): ChessMove | null {
  const moves = getLegalMoves(state);
  if (moves.length === 0) return null;
  const botColor = state.turn;

  // Order captures & promotions first for strong pruning
  const ordered = moves.slice().sort((a, b) => {
    const sa = (a.captured ? PIECE_VALUES[a.captured.type] : 0) + (a.promotion ? 800 : 0);
    const sb = (b.captured ? PIECE_VALUES[b.captured.type] : 0) + (b.promotion ? 800 : 0);
    return sb - sa;
  });

  let bestScore = -Infinity;
  let bestMoves: ChessMove[] = [];

  for (const mv of ordered) {
    const afterMyMove = applyChessMove(state, mv);
    let score: number;
    if (afterMyMove.status !== 'playing') {
      score = evaluateBoardFor(afterMyMove, botColor);
    } else {
      const oppMoves = getLegalMoves(afterMyMove);
      if (oppMoves.length === 0) {
        score = evaluateBoardFor(afterMyMove, botColor);
      } else {
        let worstReply = Infinity;
        for (const oppMv of oppMoves) {
          const afterOpp = applyChessMove(afterMyMove, oppMv);
          const evalScore = evaluateBoardFor(afterOpp, botColor);
          if (evalScore < worstReply) worstReply = evalScore;
          if (worstReply <= bestScore) break; // alpha-beta cutoff
        }
        score = worstReply;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [mv];
    } else if (score === bestScore) {
      bestMoves.push(mv);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)] || ordered[0];
}
