import { RealtimeChannel } from '@supabase/supabase-js';
import { CardTier } from '../types';
import {
  CardEconomyConfig,
  DEFAULT_CARD_ECONOMY_CONFIG,
} from '../utils/cardRoll';
import { getSupabaseClient } from './cloudSync';

export interface DailyGameAndTradeStatus {
  day: string;
  rankedPlays: number;
  rankedWins: number;
  rankedLimit: number;
  tradesDone: number;
  tradesLimit: number;
  unopenedPacks: number;
  cardsOpen: boolean;
  tradingOpen: boolean;
}

export interface RecordedGameResult {
  counted: boolean;
  packId: string | null;
  playsToday: number;
  limit: number;
  alreadyRecorded: boolean;
}

export interface StudentCardInventoryRow {
  student_id: string;
  card_id: string;
  qty: number;
  first_at: string;
  updated_at: string;
}

export interface RolledPackCardItem {
  cardId: string;
  tier: CardTier;
  isNew: boolean;
  qtyAfter: number;
}

export interface StudentCardPackRow {
  id: string;
  student_id: string;
  source: string;
  source_ref: string;
  reason?: string;
  created_at: string;
  opened_at: string | null;
  cards: RolledPackCardItem[] | null;
}

export interface DuplicateSaleResult {
  saleId: string;
  cardId: string;
  tier: CardTier;
  qtySold: number;
  unitValue: number;
  totalEarned: number;
  qtyRemaining: number;
}

export interface CardSaleLedgerRow {
  id: string;
  student_id: string;
  card_id: string;
  tier: CardTier;
  qty: number;
  unit_value: number;
  total: number;
  wallet_credited: boolean;
  created_at: string;
}

export interface TradeCardItem {
  cardId: string;
  qty: number;
}

export interface CardTradeRow {
  id: string;
  from_id: string;
  from_name?: string;
  to_id: string;
  to_name?: string;
  offer: TradeCardItem[];
  want: TradeCardItem[];
  status: 'pending' | 'done' | 'declined' | 'cancelled' | 'expired' | 'reverted';
  created_at: string;
  expires_at: string;
  resolved_at?: string | null;
}

export interface LibraryInviteRow {
  id: string;
  owner_id: string;
  owner_name?: string;
  guest_id: string;
  guest_name?: string;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  created_at: string;
  accepted_at?: string | null;
  expires_at?: string | null;
}

export async function fetchCardEconomyConfig(
  dbUrl?: string,
  supabaseKey?: string
): Promise<CardEconomyConfig> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return DEFAULT_CARD_ECONOMY_CONFIG;
  try {
    const { data, error } = await supabase
      .from('atm_card_config')
      .select('config')
      .eq('id', 'main')
      .maybeSingle();
    if (error || !data?.config) return DEFAULT_CARD_ECONOMY_CONFIG;
    return {
      ...DEFAULT_CARD_ECONOMY_CONFIG,
      ...(data.config as Partial<CardEconomyConfig>),
      rates: {
        ...DEFAULT_CARD_ECONOMY_CONFIG.rates,
        ...((data.config as Partial<CardEconomyConfig>).rates || {}),
      },
      sell: {
        ...DEFAULT_CARD_ECONOMY_CONFIG.sell,
        ...((data.config as Partial<CardEconomyConfig>).sell || {}),
      },
    };
  } catch {
    return DEFAULT_CARD_ECONOMY_CONFIG;
  }
}

export async function adminUpdateCardEconomyConfig(
  partialConfig: Partial<CardEconomyConfig>,
  dbUrl?: string,
  supabaseKey?: string
): Promise<{ ok: boolean; config?: CardEconomyConfig; error?: string }> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return { ok: false, error: 'Supabase not connected.' };
  const { data, error } = await supabase.rpc('admin_update_card_config', {
    p_config: partialConfig,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, config: data as CardEconomyConfig };
}

export async function fetchDailyGameStatus(
  studentId: string,
  gameId: string = 'uno',
  dbUrl?: string,
  supabaseKey?: string
): Promise<DailyGameAndTradeStatus> {
  const fallback: DailyGameAndTradeStatus = {
    day: new Date().toISOString().slice(0, 10),
    rankedPlays: 0,
    rankedWins: 0,
    rankedLimit: 5,
    tradesDone: 0,
    tradesLimit: 5,
    unopenedPacks: 0,
    cardsOpen: true,
    tradingOpen: true,
  };
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase || !studentId) return fallback;
  try {
    const { data, error } = await supabase.rpc('get_daily_status', {
      p_student_id: studentId,
      p_game_id: gameId,
    });
    if (error || !data) return fallback;
    return { ...fallback, ...(data as Partial<DailyGameAndTradeStatus>) };
  } catch {
    return fallback;
  }
}

export async function recordRankedGameResultRpc(
  params: {
    gameId: string;
    matchId: string;
    studentId: string;
    won: boolean;
  },
  dbUrl?: string,
  supabaseKey?: string
): Promise<{ ok: boolean; result?: RecordedGameResult; error?: string }> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return { ok: false, error: 'Supabase client unavailable.' };
  const { data, error } = await supabase.rpc('record_game_result', {
    p_game_id: params.gameId,
    p_match_id: params.matchId,
    p_student_id: params.studentId,
    p_won: params.won,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, result: data as RecordedGameResult };
}

export async function fetchStudentInventory(
  studentId: string,
  dbUrl?: string,
  supabaseKey?: string
): Promise<Record<string, number>> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase || !studentId) return {};
  const { data, error } = await supabase
    .from('atm_card_inventory')
    .select('card_id, qty')
    .eq('student_id', studentId)
    .gt('qty', 0);
  if (error || !Array.isArray(data)) return {};
  const map: Record<string, number> = {};
  for (const row of data) {
    if (row.card_id && row.qty > 0) {
      map[row.card_id] = row.qty;
    }
  }
  return map;
}

export async function fetchAllInventoriesAdmin(
  dbUrl?: string,
  supabaseKey?: string
): Promise<StudentCardInventoryRow[]> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('atm_card_inventory')
    .select('student_id, card_id, qty, first_at, updated_at')
    .gt('qty', 0);
  if (error || !Array.isArray(data)) return [];
  return data as StudentCardInventoryRow[];
}

export async function fetchStudentPacks(
  studentId: string,
  onlyUnopened: boolean = true,
  dbUrl?: string,
  supabaseKey?: string
): Promise<StudentCardPackRow[]> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase || !studentId) return [];
  let q = supabase
    .from('atm_card_packs')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });
  if (onlyUnopened) {
    q = q.is('opened_at', null);
  }
  const { data, error } = await q.limit(100);
  if (error || !Array.isArray(data)) return [];
  return data as StudentCardPackRow[];
}

export async function fetchAllUnopenedPacksCountsAdmin(
  dbUrl?: string,
  supabaseKey?: string
): Promise<Record<string, number>> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return {};
  const { data, error } = await supabase
    .from('atm_card_packs')
    .select('student_id')
    .is('opened_at', null);
  if (error || !Array.isArray(data)) return {};
  const counts: Record<string, number> = {};
  for (const row of data) {
    if (row.student_id) {
      counts[row.student_id] = (counts[row.student_id] || 0) + 1;
    }
  }
  return counts;
}

export async function openCardPackRpc(
  packId: string,
  studentId: string,
  dbUrl?: string,
  supabaseKey?: string
): Promise<{
  ok: boolean;
  cards?: RolledPackCardItem[];
  alreadyOpened?: boolean;
  error?: string;
}> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return { ok: false, error: 'Supabase client unavailable.' };
  const { data, error } = await supabase.rpc('open_pack', {
    p_pack_id: packId,
    p_student_id: studentId,
  });
  if (error) return { ok: false, error: error.message };
  const parsed = data as { cards: RolledPackCardItem[]; alreadyOpened: boolean };
  return {
    ok: true,
    cards: parsed.cards || [],
    alreadyOpened: Boolean(parsed.alreadyOpened),
  };
}

export async function sellDuplicateCardRpc(
  studentId: string,
  cardId: string,
  qty: number = 1,
  dbUrl?: string,
  supabaseKey?: string
): Promise<{ ok: boolean; sale?: DuplicateSaleResult; error?: string }> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return { ok: false, error: 'Supabase client unavailable.' };
  const { data, error } = await supabase.rpc('sell_duplicate', {
    p_student_id: studentId,
    p_card_id: cardId,
    p_qty: qty,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, sale: data as DuplicateSaleResult };
}

export async function markCardSaleCreditedRpc(
  saleId: string,
  dbUrl?: string,
  supabaseKey?: string
): Promise<void> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return;
  await supabase.rpc('mark_card_sale_credited', { p_sale_id: saleId });
}

export async function fetchUncreditedCardSales(
  studentId: string,
  dbUrl?: string,
  supabaseKey?: string
): Promise<CardSaleLedgerRow[]> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase || !studentId) return [];
  const { data, error } = await supabase
    .from('atm_card_sales')
    .select('*')
    .eq('student_id', studentId)
    .eq('wallet_credited', false);
  if (error || !Array.isArray(data)) return [];
  return data as CardSaleLedgerRow[];
}

export async function fetchAllCardSalesAdmin(
  limit: number = 150,
  dbUrl?: string,
  supabaseKey?: string
): Promise<CardSaleLedgerRow[]> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('atm_card_sales')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error || !Array.isArray(data)) return [];
  return data as CardSaleLedgerRow[];
}

export async function fetchStudentTrades(
  studentId: string,
  dbUrl?: string,
  supabaseKey?: string
): Promise<CardTradeRow[]> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase || !studentId) return [];
  const { data, error } = await supabase
    .from('atm_card_trades')
    .select('*')
    .or(`from_id.eq.${studentId},to_id.eq.${studentId}`)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error || !Array.isArray(data)) return [];
  return data as CardTradeRow[];
}

export async function fetchAllTradesAdmin(
  limit: number = 200,
  dbUrl?: string,
  supabaseKey?: string
): Promise<CardTradeRow[]> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('atm_card_trades')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error || !Array.isArray(data)) return [];
  return data as CardTradeRow[];
}

export async function proposeTradeRpc(
  params: {
    fromId: string;
    fromName: string;
    toId: string;
    toName: string;
    offer: TradeCardItem[];
    want: TradeCardItem[];
  },
  dbUrl?: string,
  supabaseKey?: string
): Promise<{ ok: boolean; tradeId?: string; error?: string }> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return { ok: false, error: 'Supabase client unavailable.' };
  const { data, error } = await supabase.rpc('propose_trade', {
    p_from_id: params.fromId,
    p_from_name: params.fromName,
    p_to_id: params.toId,
    p_to_name: params.toName,
    p_offer: params.offer,
    p_want: params.want,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, tradeId: (data as { tradeId?: string })?.tradeId };
}

export async function acceptTradeRpc(
  tradeId: string,
  accepterId: string,
  dbUrl?: string,
  supabaseKey?: string
): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return { ok: false, error: 'Supabase client unavailable.' };
  const { error } = await supabase.rpc('accept_trade', {
    p_trade_id: tradeId,
    p_accepter_id: accepterId,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function respondTradeRpc(
  tradeId: string,
  actorId: string,
  action: 'decline' | 'cancel',
  dbUrl?: string,
  supabaseKey?: string
): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return { ok: false, error: 'Supabase client unavailable.' };
  const { error } = await supabase.rpc('respond_trade', {
    p_trade_id: tradeId,
    p_actor_id: actorId,
    p_action: action,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function adminRevertTradeRpc(
  tradeId: string,
  dbUrl?: string,
  supabaseKey?: string
): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return { ok: false, error: 'Supabase client unavailable.' };
  const { error } = await supabase.rpc('admin_revert_trade', {
    p_trade_id: tradeId,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function fetchStudentLibraryInvites(
  studentId: string,
  dbUrl?: string,
  supabaseKey?: string
): Promise<LibraryInviteRow[]> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase || !studentId) return [];
  const { data, error } = await supabase
    .from('atm_library_invites')
    .select('*')
    .or(`owner_id.eq.${studentId},guest_id.eq.${studentId}`)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error || !Array.isArray(data)) return [];
  return data as LibraryInviteRow[];
}

export async function createLibraryInviteRpc(
  params: {
    ownerId: string;
    ownerName: string;
    guestId: string;
    guestName: string;
  },
  dbUrl?: string,
  supabaseKey?: string
): Promise<{ ok: boolean; inviteId?: string; error?: string }> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return { ok: false, error: 'Supabase client unavailable.' };
  const { data, error } = await supabase.rpc('create_library_invite', {
    p_owner_id: params.ownerId,
    p_owner_name: params.ownerName,
    p_guest_id: params.guestId,
    p_guest_name: params.guestName,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, inviteId: (data as { inviteId?: string })?.inviteId };
}

export async function acceptLibraryInviteRpc(
  inviteId: string,
  guestId: string,
  dbUrl?: string,
  supabaseKey?: string
): Promise<{ ok: boolean; expiresAt?: string; error?: string }> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return { ok: false, error: 'Supabase client unavailable.' };
  const { data, error } = await supabase.rpc('accept_library_invite', {
    p_invite_id: inviteId,
    p_guest_id: guestId,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, expiresAt: (data as { expiresAt?: string })?.expiresAt };
}

export async function revokeLibraryInviteRpc(
  inviteId: string,
  actorId: string,
  dbUrl?: string,
  supabaseKey?: string
): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return { ok: false, error: 'Supabase client unavailable.' };
  const { error } = await supabase.rpc('revoke_library_invite', {
    p_invite_id: inviteId,
    p_actor_id: actorId,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function adminGiftPacksRpc(
  studentIds: string[],
  count: number,
  reason: string,
  dbUrl?: string,
  supabaseKey?: string
): Promise<{ ok: boolean; created?: number; error?: string }> {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase) return { ok: false, error: 'Supabase client unavailable.' };
  const { data, error } = await supabase.rpc('admin_gift_packs', {
    p_student_ids: studentIds,
    p_count: count,
    p_reason: reason,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, created: (data as { created?: number })?.created || 0 };
}

export function subscribeToStudentCardsRealtime(
  studentId: string,
  onRefresh: () => void,
  dbUrl?: string,
  supabaseKey?: string
): () => void {
  const supabase = getSupabaseClient(dbUrl, supabaseKey);
  if (!supabase || !studentId) return () => {};
  let channel: RealtimeChannel | null = null;
  try {
    channel = supabase
      .channel(`esl_cards_${studentId}_${Math.random().toString(36).slice(2, 7)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'atm_card_packs' },
        () => onRefresh()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'atm_card_trades' },
        () => onRefresh()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'atm_library_invites' },
        () => onRefresh()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'atm_card_config' },
        () => onRefresh()
      )
      .subscribe();
  } catch {
    // ignore
  }
  return () => {
    if (channel) {
      try {
        supabase.removeChannel(channel);
      } catch {
        // ignore
      }
    }
  };
}
