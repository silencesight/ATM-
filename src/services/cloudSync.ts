import { createClient, SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import {
  Student,
  Loan,
  StoreItem,
  Classroom,
  TeacherSettings,
  PendingStudentRequest,
  ClassroomContract,
  ContractClaim,
  P2PTransferRecord,
  BalanceDisclaimerNotice,
  DrawingCategory,
  CardTier,
  MascotConfig,
  SpecialLuckyDrawPrizeId,
  StreakLuckyDrawPrizeId,
  StudentClassroomPerk,
} from '../types';
import {
  STANDARD_STREAK_REWARDS,
  VIP_STREAK_REWARDS,
  STREAK_LUCKY_DRAW_OPTIONS,
  SPECIAL_LUCKY_DRAW_OPTIONS,
} from '../utils/studentFormatters';

export interface CloudClassroomState {
  version: number;
  updatedAt: string;
  students: Student[];
  loans: Loan[];
  storeCatalog: StoreItem[];
  classrooms: Classroom[];
  settings: TeacherSettings;
  pendingRequests: PendingStudentRequest[];
  contracts?: ClassroomContract[];
}

export type StudentActionPayload =
  | {
      id: string;
      type: 'UPDATE_PROFILE';
      studentId: string;
      avatarUrl?: string;
      customPassword?: string;
      createdAt: string;
    }
  | {
      id: string;
      type: 'ACKNOWLEDGE_DISCLAIMERS';
      studentId: string;
      disclaimerIds: string[];
      createdAt: string;
    }
  | {
      id: string;
      type: 'SUBMIT_REQUEST';
      request: PendingStudentRequest;
      createdAt: string;
    }
  | {
      id: string;
      type: 'CANCEL_REQUEST';
      requestId: string;
      studentId: string;
      createdAt: string;
    }
  | {
      id: string;
      type: 'OPEN_LOAN';
      studentId: string;
      loan: Loan;
      createdAt: string;
    }
  | {
      id: string;
      type: 'SEND_P2P_POSTCARD';
      transferId: string;
      senderId: string;
      senderName: string;
      senderClassName?: string;
      recipientId: string;
      recipientName: string;
      recipientClassName?: string;
      amount: number;
      createdAt: string;
    }
  | {
      id: string;
      type: 'REPLY_P2P_POSTCARD';
      transferId: string;
      recipientId: string;
      recipientName: string;
      senderId: string;
      replyText: string;
      createdAt: string;
    }
  | {
      id: string;
      type: 'RESERVE_CONTRACT';
      contractId: string;
      claim: ContractClaim;
      createdAt: string;
    }
  | {
      id: string;
      type: 'RELEASE_CONTRACT';
      contractId: string;
      claimId: string;
      studentId: string;
      createdAt: string;
    }
  | {
      id: string;
      type: 'LOCK_DRAWING_PROMPT';
      studentId: string;
      eventCycleId: string;
      category: DrawingCategory;
      createdAt: string;
    }
  | {
      id: string;
      type: 'UNO_MATCH_RESULT';
      matchId: string;
      mode: 'ranked' | 'custom';
      studentId: string;
      won: boolean;
      rewardEarned: number;
      createdAt: string;
    }
  | {
      id: string;
      type: 'CHESS_MATCH_RESULT';
      matchId: string;
      mode: 'ranked' | 'custom';
      studentId: string;
      won: boolean;
      draw?: boolean;
      rewardEarned: number;
      createdAt: string;
    }
  | {
      id: string;
      type: 'CARD_SALE_CREDIT';
      saleId: string;
      studentId: string;
      cardWord: string;
      tier: CardTier;
      qty: number;
      amount: number;
      createdAt: string;
    }
  | {
      id: string;
      type: 'UPDATE_MASCOT';
      studentId: string;
      mascot: MascotConfig;
      createdAt: string;
    }
  | {
      id: string;
      type: 'CLAIM_LOGIN_STREAK';
      studentId: string;
      weekId: string;
      dateKey: string;
      prevWeekdayKey: string | null;
      createdAt: string;
    }
  | {
      id: string;
      type: 'SPIN_STREAK_LUCKY_DRAW';
      studentId: string;
      prizeId: StreakLuckyDrawPrizeId;
      createdAt: string;
    }
  | {
      id: string;
      type: 'REDEEM_SPECIAL_LUCKY_DRAW';
      studentId: string;
      prizeId: SpecialLuckyDrawPrizeId;
      createdAt: string;
    };

export const SUPABASE_SETUP_SQL = `-- ============================================================================
-- DIDACTIC ESL ATM 4.0 - SUPABASE CLOUD DATABASE SETUP (RUN ONCE)
-- Paste this into Supabase Dashboard -> SQL Editor -> Click "Run"
-- ============================================================================

create table if not exists public.atm_classroom_state (
  id text primary key default 'main',
  version integer not null default 4,
  updated_at timestamptz not null default now(),
  state jsonb not null
);

create table if not exists public.atm_student_actions (
  id text primary key,
  action_type text not null,
  student_id text not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_atm_student_actions_created_at
  on public.atm_student_actions (created_at asc);

alter table public.atm_classroom_state enable row level security;
alter table public.atm_student_actions enable row level security;

drop policy if exists "Allow public read/write on atm_classroom_state" on public.atm_classroom_state;
create policy "Allow public read/write on atm_classroom_state"
  on public.atm_classroom_state
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow public read/write on atm_student_actions" on public.atm_student_actions;
create policy "Allow public read/write on atm_student_actions"
  on public.atm_student_actions
  for all
  to anon, authenticated
  using (true)
  with check (true);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'atm_classroom_state'
  ) then
    alter publication supabase_realtime add table public.atm_classroom_state;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'atm_student_actions'
  ) then
    alter publication supabase_realtime add table public.atm_student_actions;
  end if;
end $$;`;

const BROADCAST_CHANNEL_NAME = 'esl_atm_v4_realtime_sync';
const CLOUD_URL_STORAGE_KEY = 'esl_classroom_cloud_db_url';
const CLOUD_KEY_STORAGE_KEY = 'esl_classroom_cloud_supabase_key';
const PROCESSED_ACTIONS_KEY = 'esl_classroom_processed_action_ids';

export const DEFAULT_SUPABASE_URL = 'https://fovucovcxlwutweyldai.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_b9Pd24FUbxxAdLb6YwXTsA_PkWFf8XS';

// Singleton Supabase client cache per (url + key)
let cachedClientKey = '';
let cachedSupabaseClient: SupabaseClient | null = null;
let lastPushedContentFingerprint = '';

export function computeStateFingerprint(state: Partial<CloudClassroomState>): string {
  return JSON.stringify({
    s: state.students || [],
    l: state.loans || [],
    c: state.storeCatalog || [],
    cl: state.classrooms || [],
    st: state.settings || {},
    p: state.pendingRequests || [],
    ct: state.contracts || [],
  });
}

export function setLastPushedContentFingerprint(fingerprint: string): void {
  lastPushedContentFingerprint = fingerprint;
}

export function normalizeSupabaseUrl(rawUrl?: string): string {
  if (!rawUrl) return DEFAULT_SUPABASE_URL;
  const cleaned = rawUrl.trim();
  if (!cleaned) return DEFAULT_SUPABASE_URL;
  // Extract strictly https://<project-ref>.supabase.co and strip any accidentally concatenated key or path
  const match = cleaned.match(/([a-z0-9-]+)\.supabase\.co/i);
  if (match && match[1]) {
    return `https://${match[1].toLowerCase()}.supabase.co`;
  }
  return DEFAULT_SUPABASE_URL;
}

// Keep alias for compatibility across components
export const normalizeFirebaseDbUrl = normalizeSupabaseUrl;

export function normalizeSupabaseKey(rawKey?: string): string {
  if (!rawKey) return DEFAULT_SUPABASE_ANON_KEY;
  let cleaned = rawKey.trim().replace(/^["']+|["']+$/g, '');
  // Strip any accidental URL prefix if pasted together
  cleaned = cleaned.replace(/https?:\/\/[a-z0-9-]+\.supabase\.co\/?/gi, '').trim();
  if (!cleaned) return DEFAULT_SUPABASE_ANON_KEY;
  return cleaned;
}

export function getConfiguredCloudDbUrl(settingsUrl?: string): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('db') || params.get('supabaseUrl');
    const keyFromQuery = params.get('key') || params.get('apikey');
    if (keyFromQuery) {
      const cleanKey = normalizeSupabaseKey(keyFromQuery);
      if (cleanKey) {
        localStorage.setItem(CLOUD_KEY_STORAGE_KEY, cleanKey);
      }
    }
    if (fromQuery) {
      const normalized = normalizeSupabaseUrl(fromQuery);
      if (normalized) {
        localStorage.setItem(CLOUD_URL_STORAGE_KEY, normalized);
        return normalized;
      }
    }
  } catch {
    // ignore
  }

  if (settingsUrl && normalizeSupabaseUrl(settingsUrl)) {
    const normalized = normalizeSupabaseUrl(settingsUrl);
    try {
      localStorage.setItem(CLOUD_URL_STORAGE_KEY, normalized);
    } catch {
      // ignore
    }
    return normalized;
  }

  try {
    const saved = localStorage.getItem(CLOUD_URL_STORAGE_KEY);
    if (saved) {
      const normalized = normalizeSupabaseUrl(saved);
      if (normalized !== saved) {
        localStorage.setItem(CLOUD_URL_STORAGE_KEY, normalized);
      }
      return normalized;
    }
  } catch {
    // ignore
  }

  const envObj = (import.meta as unknown as { env?: Record<string, string> }).env;
  const envUrl = envObj?.VITE_SUPABASE_URL || envObj?.VITE_FIREBASE_DB_URL;
  if (envUrl) return normalizeSupabaseUrl(envUrl);

  return DEFAULT_SUPABASE_URL;
}

export function getConfiguredSupabaseKey(settingsKey?: string): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('key') || params.get('apikey');
    if (fromQuery) {
      const cleaned = normalizeSupabaseKey(fromQuery);
      if (cleaned) {
        localStorage.setItem(CLOUD_KEY_STORAGE_KEY, cleaned);
        return cleaned;
      }
    }
  } catch {
    // ignore
  }

  if (settingsKey && normalizeSupabaseKey(settingsKey)) {
    const cleaned = normalizeSupabaseKey(settingsKey);
    try {
      localStorage.setItem(CLOUD_KEY_STORAGE_KEY, cleaned);
    } catch {
      // ignore
    }
    return cleaned;
  }

  try {
    const saved = localStorage.getItem(CLOUD_KEY_STORAGE_KEY);
    if (saved) return normalizeSupabaseKey(saved);
  } catch {
    // ignore
  }

  const envObj = (import.meta as unknown as { env?: Record<string, string> }).env;
  const envKey = envObj?.VITE_SUPABASE_ANON_KEY;
  if (envKey) return normalizeSupabaseKey(envKey);

  return DEFAULT_SUPABASE_ANON_KEY;
}

export function saveConfiguredCloudDbUrl(
  rawUrl: string,
  rawAnonKey?: string
): string {
  const normalizedUrl = normalizeSupabaseUrl(rawUrl);
  try {
    if (normalizedUrl) {
      localStorage.setItem(CLOUD_URL_STORAGE_KEY, normalizedUrl);
    } else {
      localStorage.removeItem(CLOUD_URL_STORAGE_KEY);
    }

    if (rawAnonKey !== undefined) {
      const cleanedKey = normalizeSupabaseKey(rawAnonKey);
      if (cleanedKey) {
        localStorage.setItem(CLOUD_KEY_STORAGE_KEY, cleanedKey);
      } else {
        localStorage.removeItem(CLOUD_KEY_STORAGE_KEY);
      }
    }
  } catch {
    // ignore
  }
  return normalizedUrl;
}

export function getSupabaseClient(dbUrl?: string, supabaseKey?: string): SupabaseClient | null {
  const url = normalizeSupabaseUrl(dbUrl || getConfiguredCloudDbUrl());
  const key = normalizeSupabaseKey(supabaseKey || getConfiguredSupabaseKey());

  if (!url || !key) return null;

  const cacheId = `${url}::${key}`;
  if (cachedSupabaseClient && cachedClientKey === cacheId) {
    return cachedSupabaseClient;
  }

  try {
    cachedSupabaseClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
    cachedClientKey = cacheId;
    return cachedSupabaseClient;
  } catch {
    return null;
  }
}

export function getProcessedActionIds(): Set<string> {
  try {
    const raw = localStorage.getItem(PROCESSED_ACTIONS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr) : new Set();
  } catch {
    return new Set();
  }
}

export function markActionProcessed(actionId: string): void {
  try {
    const set = getProcessedActionIds();
    set.add(actionId);
    const recent = Array.from(set).slice(-500);
    localStorage.setItem(PROCESSED_ACTIONS_KEY, JSON.stringify(recent));
  } catch {
    // ignore
  }
}

function getActionStudentId(action: StudentActionPayload): string {
  if (action.type === 'SUBMIT_REQUEST') {
    return action.request.studentId;
  }
  if (action.type === 'SEND_P2P_POSTCARD') {
    return action.senderId;
  }
  if (action.type === 'REPLY_P2P_POSTCARD') {
    return action.recipientId;
  }
  if (action.type === 'RESERVE_CONTRACT') {
    return action.claim.studentId;
  }
  return action.studentId;
}

/**
 * Pure helper that applies a StudentActionPayload to a CloudClassroomState
 * idempotently, returning the updated state.
 */
export function applyStudentActionToState(
  state: CloudClassroomState,
  action: StudentActionPayload
): CloudClassroomState {
  if (action.type === 'UPDATE_PROFILE') {
    const updatedStudents = state.students.map((s) => {
      if (s.id !== action.studentId) return s;
      return {
        ...s,
        avatarUrl: action.avatarUrl !== undefined ? action.avatarUrl : s.avatarUrl,
        customPassword:
          action.customPassword !== undefined ? action.customPassword : s.customPassword,
      };
    });
    return {
      ...state,
      updatedAt: new Date().toISOString(),
      students: updatedStudents,
    };
  }

  if (action.type === 'ACKNOWLEDGE_DISCLAIMERS') {
    const ackTime = new Date().toISOString();
    const updatedStudents = state.students.map((s) => {
      if (s.id !== action.studentId) return s;
      const updatedDisclaimers = (s.disclaimers || []).map((d) =>
        action.disclaimerIds.includes(d.id) && !d.acknowledgedAt
          ? { ...d, acknowledgedAt: ackTime }
          : d
      );
      return {
        ...s,
        disclaimers: updatedDisclaimers,
      };
    });
    return {
      ...state,
      updatedAt: ackTime,
      students: updatedStudents,
    };
  }

  if (action.type === 'SUBMIT_REQUEST') {
    const req = action.request;
    // Prevent duplicate request insertion
    if (state.pendingRequests.some((r) => r.id === req.id)) {
      return state;
    }

    const updatedRequests = [req, ...state.pendingRequests];
    const updatedStudents = state.students.map((s) => {
      if (s.id !== req.studentId) return s;
      const nextReserved =
        req.reservedAmount > 0
          ? (s.reservedBalance || 0) + req.reservedAmount
          : s.reservedBalance;
      return {
        ...s,
        reservedBalance: nextReserved,
        lastRaiseRequestAt:
          req.type === 'raise_request' ? req.createdAt : s.lastRaiseRequestAt,
      };
    });

    let updatedContracts = state.contracts || [];
    if (req.type === 'contract_submission' && req.contractSubmissionData) {
      const subData = req.contractSubmissionData;
      updatedContracts = updatedContracts.map((contract) => {
        if (contract.id !== subData.contractId) return contract;
        return {
          ...contract,
          claims: contract.claims.map((c) => {
            if (c.id !== subData.claimId && c.studentId !== req.studentId) return c;
            return {
              ...c,
              status: 'pending_approval',
              submittedAt: req.createdAt,
              notebookPhotoDataUrl: subData.notebookPhotoDataUrl,
              studentNotes: subData.studentNotes,
            };
          }),
        };
      });
    }

    return {
      ...state,
      updatedAt: new Date().toISOString(),
      students: updatedStudents,
      pendingRequests: updatedRequests,
      contracts: updatedContracts,
    };
  }

  if (action.type === 'CANCEL_REQUEST') {
    const existing = state.pendingRequests.find(
      (r) => r.id === action.requestId && r.studentId === action.studentId && r.status === 'pending'
    );
    if (!existing) return state;

    const updatedRequests = state.pendingRequests.filter((r) => r.id !== action.requestId);
    const updatedStudents = state.students.map((s) => {
      if (s.id !== existing.studentId) return s;
      if (existing.reservedAmount > 0) {
        return {
          ...s,
          reservedBalance: Math.max(0, (s.reservedBalance || 0) - existing.reservedAmount),
        };
      }
      return s;
    });

    let updatedContracts = state.contracts || [];
    if (existing.type === 'contract_submission' && existing.contractSubmissionData) {
      const subData = existing.contractSubmissionData;
      updatedContracts = updatedContracts.map((contract) => {
        if (contract.id !== subData.contractId) return contract;
        return {
          ...contract,
          claims: contract.claims.map((c) => {
            if (c.id !== subData.claimId && c.studentId !== existing.studentId) return c;
            return {
              ...c,
              status: 'reserved',
            };
          }),
        };
      });
    }

    return {
      ...state,
      updatedAt: new Date().toISOString(),
      students: updatedStudents,
      pendingRequests: updatedRequests,
      contracts: updatedContracts,
    };
  }

  if (action.type === 'OPEN_LOAN') {
    if (state.loans.some((l) => l.id === action.loan.id)) {
      return state;
    }
    const student = state.students.find((s) => s.id === action.studentId);
    if (!student || student.cardStatus === 'delisted' || student.activeLoanId) {
      return state;
    }
    const newLoan: Loan = {
      ...action.loan,
      principalDisbursed: false,
    };
    const updatedStudents = state.students.map((s) =>
      s.id === action.studentId
        ? {
            ...s,
            activeLoanId: newLoan.id,
          }
        : s
    );
    return {
      ...state,
      updatedAt: new Date().toISOString(),
      students: updatedStudents,
      loans: [newLoan, ...state.loans],
    };
  }

  if (action.type === 'SEND_P2P_POSTCARD') {
    const sender = state.students.find((s) => s.id === action.senderId);
    const recipient = state.students.find((s) => s.id === action.recipientId);
    if (!sender || !recipient || action.amount <= 0) return state;

    const baseId = action.transferId.replace(/_(sent|received)$/, '');
    if (
      (sender.p2pTransfersHistory || []).some(
        (t) => t.id === baseId || t.id === `${baseId}_sent` || t.id === action.transferId
      )
    ) {
      return state;
    }

    const available = Math.max(0, sender.currentBalance - (sender.reservedBalance || 0));
    if (action.amount > available) return state;

    const nowIso = action.createdAt || new Date().toISOString();
    const sentRecord: P2PTransferRecord = {
      id: baseId,
      direction: 'sent',
      counterpartyId: recipient.id,
      counterpartyName: recipient.name,
      counterpartyClassName: recipient.className,
      amount: action.amount,
      message: 'To you - from me',
      timestamp: nowIso,
      isPostalCard: true,
    };
    const receivedRecord: P2PTransferRecord = {
      id: baseId,
      direction: 'received',
      counterpartyId: sender.id,
      counterpartyName: sender.name,
      counterpartyClassName: sender.className,
      amount: action.amount,
      message: 'To you - from me',
      timestamp: nowIso,
      isPostalCard: true,
    };

    const updatedStudents = state.students.map((s) => {
      if (s.id === sender.id) {
        const nextBal = Math.max(0, s.currentBalance - action.amount);
        const senderDisclaimer: BalanceDisclaimerNotice = {
          id: `disc-p2p-sent-${baseId}`,
          studentId: s.id,
          previousBalance: s.currentBalance,
          newBalance: nextBal,
          delta: -action.amount,
          reason: `🎁 Gift Postal Card sent to ${recipient.name}: "To you - from me"`,
          category: 'transfer',
          createdAt: nowIso,
        };
        return {
          ...s,
          currentBalance: nextBal,
          p2pTransfersHistory: [sentRecord, ...(s.p2pTransfersHistory || [])],
          disclaimers: [
            senderDisclaimer,
            ...(s.disclaimers || []).filter((d) => d.id !== `disc-p2p-sent-${baseId}`),
          ],
        };
      }
      if (s.id === recipient.id) {
        const nextBal = s.currentBalance + action.amount;
        const recipientDisclaimer: BalanceDisclaimerNotice = {
          id: `disc-p2p-recv-${baseId}`,
          studentId: s.id,
          previousBalance: s.currentBalance,
          newBalance: nextBal,
          delta: action.amount,
          reason: `🎁 Gift Postal Card received from ${sender.name}: "To you - from me"`,
          category: 'transfer',
          createdAt: nowIso,
        };
        return {
          ...s,
          currentBalance: nextBal,
          p2pTransfersHistory: [receivedRecord, ...(s.p2pTransfersHistory || [])],
          disclaimers: [
            recipientDisclaimer,
            ...(s.disclaimers || []).filter((d) => d.id !== `disc-p2p-recv-${baseId}`),
          ],
        };
      }
      return s;
    });

    return {
      ...state,
      updatedAt: new Date().toISOString(),
      students: updatedStudents,
    };
  }

  if (action.type === 'REPLY_P2P_POSTCARD') {
    const sender = state.students.find((s) => s.id === action.senderId);
    if (!sender) return state;

    const baseId = action.transferId.replace(/_(sent|received)$/, '');
    const matchesTransfer = (id: string) =>
      id === baseId || id === `${baseId}_sent` || id === `${baseId}_received` || id === action.transferId;

    const existingTransfer = (sender.p2pTransfersHistory || []).find((t) => matchesTransfer(t.id));
    if (existingTransfer?.quickReply === action.replyText) {
      return state;
    }

    const nowIso = action.createdAt || new Date().toISOString();
    const updatedStudents = state.students.map((s) => {
      if (s.id === action.recipientId) {
        return {
          ...s,
          p2pTransfersHistory: (s.p2pTransfersHistory || []).map((t) =>
            matchesTransfer(t.id)
              ? { ...t, quickReply: action.replyText, repliedAt: nowIso }
              : t
          ),
        };
      }
      if (s.id === action.senderId) {
        const replyDisclaimer: BalanceDisclaimerNotice = {
          id: `disc-p2p-reply-${baseId}`,
          studentId: s.id,
          previousBalance: s.currentBalance,
          newBalance: s.currentBalance,
          delta: 0,
          reason: `💌 ${action.recipientName} replied to your Gift Postal Card: "${action.replyText}"`,
          category: 'transfer',
          createdAt: nowIso,
        };
        return {
          ...s,
          p2pTransfersHistory: (s.p2pTransfersHistory || []).map((t) =>
            matchesTransfer(t.id)
              ? { ...t, quickReply: action.replyText, repliedAt: nowIso }
              : t
          ),
          disclaimers: [
            replyDisclaimer,
            ...(s.disclaimers || []).filter(
              (d) => d.id !== `disc-p2p-reply-${baseId}` && d.id !== `disc-p2p-reply-${action.transferId}`
            ),
          ],
        };
      }
      return s;
    });

    return {
      ...state,
      updatedAt: new Date().toISOString(),
      students: updatedStudents,
    };
  }

  if (action.type === 'RESERVE_CONTRACT') {
    const contracts = state.contracts || [];
    const target = contracts.find((c) => c.id === action.contractId);
    if (!target || !target.isActive) return state;

    // Prevent duplicate reservation by same student
    if (
      target.claims.some(
        (cl) => cl.id === action.claim.id || cl.studentId === action.claim.studentId
      )
    ) {
      return state;
    }

    if (target.spotsRemaining <= 0 || target.claims.length >= target.totalStock) return state;

    const updatedContracts = contracts.map((c) => {
      if (c.id !== action.contractId) return c;
      const nextClaims = [action.claim, ...c.claims];
      return {
        ...c,
        spotsRemaining: Math.max(0, c.totalStock - nextClaims.length),
        claims: nextClaims,
      };
    });

    return {
      ...state,
      updatedAt: new Date().toISOString(),
      contracts: updatedContracts,
    };
  }

  if (action.type === 'RELEASE_CONTRACT') {
    const contracts = state.contracts || [];
    const target = contracts.find((c) => c.id === action.contractId);
    if (!target) return state;

    const existingClaim = target.claims.find(
      (cl) =>
        (action.claimId ? cl.id === action.claimId : cl.studentId === action.studentId) &&
        cl.status !== 'approved'
    );
    if (!existingClaim) return state;

    const updatedContracts = contracts.map((c) => {
      if (c.id !== action.contractId) return c;
      const nextClaims = c.claims.filter((cl) => cl.id !== existingClaim.id);
      return {
        ...c,
        spotsRemaining: Math.min(c.totalStock, Math.max(0, c.totalStock - nextClaims.length)),
        claims: nextClaims,
      };
    });

    const updatedRequests = state.pendingRequests.filter(
      (r) =>
        !(
          r.type === 'contract_submission' &&
          r.status === 'pending' &&
          (r.contractSubmissionData?.claimId === existingClaim.id ||
            (r.studentId === action.studentId &&
              r.contractSubmissionData?.contractId === action.contractId))
        )
    );

    return {
      ...state,
      updatedAt: new Date().toISOString(),
      contracts: updatedContracts,
      pendingRequests: updatedRequests,
    };
  }

  if (action.type === 'LOCK_DRAWING_PROMPT') {
    const updatedStudents = state.students.map((s) => {
      if (s.id !== action.studentId) return s;
      const existingLock = s.drawingPromptLocks?.[action.eventCycleId];
      if (existingLock?.acceptedAt) return s;
      return {
        ...s,
        drawingPromptLocks: {
          ...(s.drawingPromptLocks || {}),
          [action.eventCycleId]: {
            category: action.category,
            acceptedAt: action.createdAt || new Date().toISOString(),
            submittedAt: existingLock?.submittedAt,
          },
        },
      };
    });
    return {
      ...state,
      updatedAt: new Date().toISOString(),
      students: updatedStudents,
    };
  }

  if (action.type === 'UNO_MATCH_RESULT') {
    const targetStudent = state.students.find((s) => s.id === action.studentId);
    if (!targetStudent) return state;

    const prevStats = targetStudent.unoStats || {
      rankedNetWins: 0,
      totalRankedWins: 0,
      totalRankedLosses: 0,
      customRoundsWon: 0,
      processedMatchIds: [],
    };

    const dedupeKey = `${action.matchId}::${action.studentId}`;
    if ((prevStats.processedMatchIds || []).includes(dedupeKey)) {
      return state; // Already processed this match/round for this student
    }

    const rewardDelta = action.won ? Math.max(0, Math.floor(action.rewardEarned || 0)) : 0;
    const nextRankedNetWins =
      action.mode === 'ranked'
        ? action.won
          ? prevStats.rankedNetWins + 1
          : Math.max(0, prevStats.rankedNetWins - 1)
        : prevStats.rankedNetWins;

    const nextProcessed = [dedupeKey, ...(prevStats.processedMatchIds || [])].slice(0, 120);
    const nowIso = action.createdAt || new Date().toISOString();

    const updatedStudents = state.students.map((s) => {
      if (s.id !== action.studentId) return s;
      const newBalance = s.currentBalance + rewardDelta;
      const nextRewards =
        rewardDelta > 0
          ? [
              {
                id: `uno-rew-${action.matchId}-${s.id}`,
                studentId: s.id,
                studentName: s.name,
                amount: rewardDelta,
                reason:
                  action.mode === 'ranked'
                    ? `UNO Ranked Match Victory (+E$${rewardDelta})`
                    : `UNO Custom Room Round Won (+E$${rewardDelta})`,
                createdAt: nowIso,
              },
              ...(s.englishRewardsHistory || []),
            ]
          : s.englishRewardsHistory;

      return {
        ...s,
        currentBalance: newBalance,
        englishRewardsHistory: nextRewards,
        unoStats: {
          rankedNetWins: nextRankedNetWins,
          totalRankedWins:
            action.mode === 'ranked' && action.won
              ? prevStats.totalRankedWins + 1
              : prevStats.totalRankedWins,
          totalRankedLosses:
            action.mode === 'ranked' && !action.won
              ? prevStats.totalRankedLosses + 1
              : prevStats.totalRankedLosses,
          customRoundsWon:
            action.mode === 'custom' && action.won
              ? prevStats.customRoundsWon + 1
              : prevStats.customRoundsWon,
          processedMatchIds: nextProcessed,
          lastPlayedAt: nowIso,
        },
      };
    });

    return {
      ...state,
      updatedAt: new Date().toISOString(),
      students: updatedStudents,
    };
  }

  if (action.type === 'CHESS_MATCH_RESULT') {
    const targetStudent = state.students.find((s) => s.id === action.studentId);
    if (!targetStudent) return state;

    const prevStats = targetStudent.chessStats || {
      rankedNetWins: 0,
      totalRankedWins: 0,
      totalRankedLosses: 0,
      customRoundsWon: 0,
      processedMatchIds: [],
    };

    const dedupeKey = `${action.matchId}::${action.studentId}`;
    if ((prevStats.processedMatchIds || []).includes(dedupeKey)) {
      return state;
    }

    const isDraw = Boolean(action.draw);
    const rewardDelta = !isDraw && action.won ? Math.max(0, Math.floor(action.rewardEarned || 0)) : 0;
    const nextRankedNetWins =
      action.mode === 'ranked' && !isDraw
        ? action.won
          ? prevStats.rankedNetWins + 1
          : Math.max(0, prevStats.rankedNetWins - 1)
        : prevStats.rankedNetWins;

    const nextProcessed = [dedupeKey, ...(prevStats.processedMatchIds || [])].slice(0, 120);
    const nowIso = action.createdAt || new Date().toISOString();

    const updatedStudents = state.students.map((s) => {
      if (s.id !== action.studentId) return s;
      const newBalance = s.currentBalance + rewardDelta;
      const nextRewards =
        rewardDelta > 0
          ? [
              {
                id: `chess-rew-${action.matchId}-${s.id}`,
                studentId: s.id,
                studentName: s.name,
                amount: rewardDelta,
                reason:
                  action.mode === 'ranked'
                    ? `Chess Ranked Match Victory (+E$${rewardDelta})`
                    : `Chess Custom Room Round Won (+E$${rewardDelta})`,
                createdAt: nowIso,
              },
              ...(s.englishRewardsHistory || []),
            ]
          : s.englishRewardsHistory;

      return {
        ...s,
        currentBalance: newBalance,
        englishRewardsHistory: nextRewards,
        chessStats: {
          rankedNetWins: nextRankedNetWins,
          totalRankedWins:
            action.mode === 'ranked' && !isDraw && action.won
              ? prevStats.totalRankedWins + 1
              : prevStats.totalRankedWins,
          totalRankedLosses:
            action.mode === 'ranked' && !isDraw && !action.won
              ? prevStats.totalRankedLosses + 1
              : prevStats.totalRankedLosses,
          customRoundsWon:
            action.mode === 'custom' && !isDraw && action.won
              ? prevStats.customRoundsWon + 1
              : prevStats.customRoundsWon,
          processedMatchIds: nextProcessed,
          lastPlayedAt: nowIso,
        },
      };
    });

    return {
      ...state,
      updatedAt: new Date().toISOString(),
      students: updatedStudents,
    };
  }

  if (action.type === 'CARD_SALE_CREDIT') {
    const target = state.students.find((s) => s.id === action.studentId);
    if (!target) return state;
    if ((target.processedSaleIds || []).includes(action.saleId)) {
      return state;
    }
    const credit = Math.max(0, Math.floor(action.amount || 0));
    const nowIso = action.createdAt || new Date().toISOString();
    const updatedStudents = state.students.map((s) => {
      if (s.id !== action.studentId) return s;
      const nextBalance = s.currentBalance + credit;
      return {
        ...s,
        currentBalance: nextBalance,
        processedSaleIds: [action.saleId, ...(s.processedSaleIds || [])].slice(0, 150),
        englishRewardsHistory: [
          {
            id: `sale-${action.saleId}`,
            studentId: s.id,
            studentName: s.name,
            amount: credit,
            reason: `Duplicate Card Sold: "${action.cardWord}" (${action.tier.toUpperCase()} ×${action.qty})`,
            createdAt: nowIso,
          },
          ...(s.englishRewardsHistory || []),
        ],
        walletLedger: [
          {
            id: `led-sale-${action.saleId}`,
            ts: nowIso,
            kind: 'card_sale' as const,
            amount: credit,
            balanceAfter: nextBalance,
            label: `Duplicate Card Sold: "${action.cardWord}" (+E$${credit})`,
          },
          ...(s.walletLedger || []),
        ].slice(0, 250),
      };
    });
    return {
      ...state,
      updatedAt: new Date().toISOString(),
      students: updatedStudents,
    };
  }

  if (action.type === 'UPDATE_MASCOT') {
    const updatedStudents = state.students.map((s) => {
      if (s.id !== action.studentId) return s;
      return {
        ...s,
        mascot: {
          ...action.mascot,
          updatedAt: action.createdAt || new Date().toISOString(),
        },
      };
    });
    return {
      ...state,
      updatedAt: new Date().toISOString(),
      students: updatedStudents,
    };
  }

  if (action.type === 'CLAIM_LOGIN_STREAK') {
    const nowIso = action.createdAt || new Date().toISOString();
    const updatedStudents = state.students.map((s) => {
      if (s.id !== action.studentId) return s;
      const existing = s.loginStreak;
      if (
        existing &&
        (existing.lastCheckInDate === action.dateKey ||
          existing.claimedDates?.includes(action.dateKey))
      ) {
        return s;
      }

      const isContinuingWeek =
        Boolean(existing) &&
        existing!.weekId === action.weekId &&
        Boolean(action.prevWeekdayKey) &&
        existing!.lastCheckInDate === action.prevWeekdayKey;

      const nextDay = isContinuingWeek
        ? Math.min(5, (existing?.consecutiveDays || 0) + 1)
        : 1;
      const tier: 'standard' | 'vip' =
        isContinuingWeek && existing?.tier
          ? existing.tier
          : s.creditScore > 810
          ? 'vip'
          : 'standard';

      let cashEarned = 0;
      let pendingSpin = false;
      if (tier === 'vip') {
        if (nextDay <= 4) {
          cashEarned = VIP_STREAK_REWARDS[nextDay - 1] || 0;
        } else {
          pendingSpin = true;
        }
      } else {
        cashEarned = STANDARD_STREAK_REWARDS[nextDay - 1] || 0;
      }

      const nextBalance = s.currentBalance + cashEarned;
      const disclaimer: BalanceDisclaimerNotice = {
        id: `disc-streak-${action.dateKey}-${s.id}`,
        studentId: s.id,
        previousBalance: s.currentBalance,
        newBalance: nextBalance,
        delta: cashEarned,
        reason: pendingSpin
          ? `🔥 Day 5 VIP Streak Complete (>810 FICO)! Unlocked 1 Streak Lucky Draw Spin!`
          : `🔥 Mon–Fri Login Streak Day ${nextDay}/5 (${tier === 'vip' ? 'VIP >810' : 'Standard'}): +E$${cashEarned}`,
        category: 'reward',
        createdAt: nowIso,
      };

      const ledgerEntry =
        cashEarned > 0
          ? [
              {
                id: `led-streak-${action.dateKey}-${s.id}`,
                ts: nowIso,
                kind: 'reward' as const,
                amount: cashEarned,
                balanceAfter: nextBalance,
                label: `Mon–Fri Streak Day ${nextDay}/5`,
              },
            ]
          : [];

      return {
        ...s,
        currentBalance: nextBalance,
        loginStreak: {
          weekId: action.weekId,
          consecutiveDays: nextDay,
          lastCheckInDate: action.dateKey,
          claimedDates: isContinuingWeek
            ? [...(existing?.claimedDates || []), action.dateKey]
            : [action.dateKey],
          tier,
          pendingStreakLuckySpin: pendingSpin || existing?.pendingStreakLuckySpin || false,
          lastSpinPrize: isContinuingWeek ? existing?.lastSpinPrize : undefined,
        },
        disclaimers: [
          disclaimer,
          ...(s.disclaimers || []).filter((d) => d.id !== disclaimer.id),
        ],
        walletLedger: [...ledgerEntry, ...(s.walletLedger || [])].slice(0, 120),
      };
    });

    return {
      ...state,
      updatedAt: new Date().toISOString(),
      students: updatedStudents,
    };
  }

  if (action.type === 'SPIN_STREAK_LUCKY_DRAW') {
    const nowIso = action.createdAt || new Date().toISOString();
    const prize = STREAK_LUCKY_DRAW_OPTIONS.find((p) => p.id === action.prizeId);
    if (!prize) return state;

    const updatedStudents = state.students.map((s) => {
      if (s.id !== action.studentId) return s;
      if (!s.loginStreak?.pendingStreakLuckySpin) return s;

      const nextBalance = s.currentBalance + prize.cashAmount;
      const newPerk: StudentClassroomPerk[] = prize.isPerk
        ? [
            {
              id: `perk-${Date.now()}-${s.id}`,
              source: 'streak_lucky_draw',
              prizeId: prize.id,
              label: prize.label,
              awardedAt: nowIso,
            },
          ]
        : [];

      const disclaimer: BalanceDisclaimerNotice = {
        id: `disc-streak-spin-${action.id}`,
        studentId: s.id,
        previousBalance: s.currentBalance,
        newBalance: nextBalance,
        delta: prize.cashAmount,
        reason: `🎡 Day-5 VIP Streak Lucky Draw Won: ${prize.emoji} ${prize.label}!`,
        category: 'reward',
        createdAt: nowIso,
      };

      const ledgerEntry =
        prize.cashAmount > 0
          ? [
              {
                id: `led-streak-spin-${action.id}`,
                ts: nowIso,
                kind: 'reward' as const,
                amount: prize.cashAmount,
                balanceAfter: nextBalance,
                label: `Streak Lucky Draw: ${prize.label}`,
              },
            ]
          : [];

      return {
        ...s,
        currentBalance: nextBalance,
        loginStreak: {
          ...s.loginStreak,
          pendingStreakLuckySpin: false,
          lastSpinPrize: `${prize.emoji} ${prize.label}`,
        },
        classroomPerks: [...newPerk, ...(s.classroomPerks || [])],
        disclaimers: [
          disclaimer,
          ...(s.disclaimers || []).filter((d) => d.id !== disclaimer.id),
        ],
        walletLedger: [...ledgerEntry, ...(s.walletLedger || [])].slice(0, 120),
      };
    });

    return {
      ...state,
      updatedAt: new Date().toISOString(),
      students: updatedStudents,
    };
  }

  if (action.type === 'REDEEM_SPECIAL_LUCKY_DRAW') {
    const nowIso = action.createdAt || new Date().toISOString();
    const prize = SPECIAL_LUCKY_DRAW_OPTIONS.find((p) => p.id === action.prizeId);
    if (!prize) return state;

    const updatedStudents = state.students.map((s) => {
      if (s.id !== action.studentId) return s;
      if (!s.specialLuckyDrawUnlocked || s.specialLuckyDrawClaimed) return s;

      const standardBase =
        s.paymentFrequency === 'monthly'
          ? state.settings.monthlyPayment || 482
          : state.settings.bimonthlyPayment || 241;
      const currentSalary =
        typeof s.customSalaryAmount === 'number' && s.customSalaryAmount > 0
          ? s.customSalaryAmount
          : standardBase;

      const isRaise = prize.salaryRaiseAmount > 0;
      const nextSalary = isRaise ? currentSalary + prize.salaryRaiseAmount : s.customSalaryAmount;

      const newRaiseHistory = isRaise
        ? [
            {
              id: `raise-lucky-${action.id}`,
              studentId: s.id,
              studentName: s.name,
              previousSalary: currentSalary,
              newSalary: currentSalary + prize.salaryRaiseAmount,
              raiseAmount: prize.salaryRaiseAmount,
              reason: '1-Time Special Lucky Draw Prize',
              grantedBy: 'Special Lucky Draw',
              timestamp: nowIso,
            },
            ...(s.salaryRaisesHistory || []),
          ]
        : s.salaryRaisesHistory;

      const newPerk: StudentClassroomPerk[] = !isRaise
        ? [
            {
              id: `perk-special-${action.id}`,
              source: 'special_lucky_draw',
              prizeId: prize.id,
              label: prize.label,
              awardedAt: nowIso,
            },
          ]
        : [];

      const disclaimer: BalanceDisclaimerNotice = {
        id: `disc-special-draw-${action.id}`,
        studentId: s.id,
        previousBalance: s.currentBalance,
        newBalance: s.currentBalance,
        delta: 0,
        reason: isRaise
          ? `💎 1-Time Special Lucky Draw: +E$${prize.salaryRaiseAmount} Salary Raise! New salary: E$${nextSalary}`
          : `🎁 1-Time Special Lucky Draw: Won "${prize.label}" pass!`,
        category: 'reward',
        createdAt: nowIso,
      };

      return {
        ...s,
        customSalaryAmount: nextSalary,
        salaryRaisesHistory: newRaiseHistory,
        specialLuckyDrawUnlocked: false,
        specialLuckyDrawClaimed: {
          prizeId: prize.id,
          label: prize.label,
          claimedAt: nowIso,
        },
        classroomPerks: [...newPerk, ...(s.classroomPerks || [])],
        disclaimers: [
          disclaimer,
          ...(s.disclaimers || []).filter((d) => d.id !== disclaimer.id),
        ],
      };
    });

    return {
      ...state,
      updatedAt: new Date().toISOString(),
      students: updatedStudents,
    };
  }

  return state;
}

function formatSupabaseError(error: { code?: string; message?: string; details?: string }): string {
  const code = error.code || '';
  const msg = error.message || 'Unknown Supabase error';
  if (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('atm_classroom_state') ||
    msg.includes('relation') ||
    msg.includes('schema cache')
  ) {
    return 'Supabase tables are not created yet. Click "Copy SQL Setup Script" below, paste it into your Supabase SQL Editor, and click Run!';
  }
  if (code === '42501' || msg.toLowerCase().includes('row-level security')) {
    return 'Row-Level Security blocked access. Please run the SQL Setup Script in your Supabase SQL Editor to enable classroom policies.';
  }
  return `Supabase error: ${msg}`;
}

/**
 * Push full authoritative state from ATM 4.0 Teacher App to Supabase & Local BroadcastChannel.
 */
export function sanitizeClassroomStateForStorage(state: CloudClassroomState): CloudClassroomState {
  const nowMs = Date.now();
  const activeFeaturedDrawings = Array.isArray(state.settings?.featuredDrawings)
    ? state.settings.featuredDrawings.filter((fd) => {
        if (!fd || !fd.photoDataUrl || !fd.expiresAt) return false;
        const expMs = new Date(fd.expiresAt).getTime();
        return !Number.isNaN(expMs) && expMs > nowMs;
      })
    : undefined;

  return {
    ...state,
    settings: state.settings
      ? {
          ...state.settings,
          featuredDrawings: activeFeaturedDrawings,
        }
      : state.settings,
    loans: (state.loans || []).map((l) => ({
      ...l,
      submissions: (l.submissions || []).map((s) =>
        s.status === 'approved' && s.notebookPhotoDataUrl
          ? { ...s, notebookPhotoDataUrl: '' }
          : s
      ),
    })),
    contracts: (state.contracts || []).map((c) => ({
      ...c,
      claims: (c.claims || []).map((cl) =>
        (cl.status === 'approved' || cl.status === 'rejected') && cl.notebookPhotoDataUrl
          ? { ...cl, notebookPhotoDataUrl: '' }
          : cl
      ),
    })),
    pendingRequests: (state.pendingRequests || []).map((r) => {
      if (r.status !== 'pending') {
        return {
          ...r,
          loanPaymentData: r.loanPaymentData
            ? { ...r.loanPaymentData, notebookPhotoDataUrl: '' }
            : undefined,
          contractSubmissionData: r.contractSubmissionData
            ? { ...r.contractSubmissionData, notebookPhotoDataUrl: '' }
            : undefined,
          drawingSubmissionData: r.drawingSubmissionData
            ? { ...r.drawingSubmissionData, drawingPhotoDataUrl: '' }
            : undefined,
        };
      }
      return r;
    }),
  };
}

export async function pushClassroomStateToCloud(
  rawState: CloudClassroomState,
  dbUrl?: string,
  supabaseKey?: string,
  options?: { force?: boolean }
): Promise<{ ok: boolean; error?: string }> {
  const state = sanitizeClassroomStateForStorage(rawState);
  // 1. Broadcast locally across browser windows/tabs (0ms on same PC)
  try {
    const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    bc.postMessage({ kind: 'STATE_SYNC', state });
    bc.close();
  } catch {
    // BroadcastChannel not supported in environment
  }

  // Also cache snapshot in localStorage for instant local Student Web App preview
  try {
    localStorage.setItem('esl_classroom_live_state_cache', JSON.stringify(state));
  } catch {
    // ignore quota errors
  }

  const targetUrl = normalizeSupabaseUrl(
    dbUrl || getConfiguredCloudDbUrl(state.settings?.cloudDatabaseUrl)
  );
  const targetKey = normalizeSupabaseKey(
    supabaseKey || getConfiguredSupabaseKey(state.settings?.cloudSupabaseKey)
  );

  if (!targetUrl) {
    return { ok: true };
  }

  if (!targetKey) {
    return {
      ok: false,
      error: 'Please enter your Supabase Anon / Publishable API Key alongside the Project URL.',
    };
  }

  // Avoid duplicate network uploads when state content hasn't changed
  const contentFingerprint = computeStateFingerprint(state);

  if (!options?.force && contentFingerprint === lastPushedContentFingerprint) {
    return { ok: true };
  }

  const supabase = getSupabaseClient(targetUrl, targetKey);
  if (!supabase) {
    return {
      ok: false,
      error: 'Invalid Supabase URL or Anon Key format.',
    };
  }

  try {
    const nowIso = state.updatedAt || new Date().toISOString();
    const stateToStore: CloudClassroomState = {
      ...state,
      updatedAt: nowIso,
    };

    const { error } = await supabase.from('atm_classroom_state').upsert(
      {
        id: 'main',
        version: state.version || 4,
        updated_at: nowIso,
        state: stateToStore,
      },
      { onConflict: 'id' }
    );

    if (error) {
      return {
        ok: false,
        error: formatSupabaseError(error),
      };
    }

    lastPushedContentFingerprint = contentFingerprint;
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error connecting to Supabase.',
    };
  }
}

/**
 * Fetch latest classroom state from Supabase (or local cache fallback).
 * Automatically merges any queued atomic rows from `atm_student_actions`.
 */
export async function fetchClassroomStateFromCloud(
  dbUrl?: string,
  supabaseKey?: string
): Promise<{ state: CloudClassroomState | null; source: 'cloud' | 'local' | 'none'; error?: string }> {
  const targetUrl = normalizeSupabaseUrl(dbUrl || getConfiguredCloudDbUrl());
  const targetKey = normalizeSupabaseKey(supabaseKey || getConfiguredSupabaseKey());

  if (targetUrl && targetKey) {
    const supabase = getSupabaseClient(targetUrl, targetKey);
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('atm_classroom_state')
          .select('version, updated_at, state')
          .eq('id', 'main')
          .maybeSingle();

        if (error) {
          const localFallback = loadLocalClassroomStateFallback();
          if (localFallback) {
            return { state: localFallback, source: 'local', error: formatSupabaseError(error) };
          }
          return {
            state: null,
            source: 'none',
            error: formatSupabaseError(error),
          };
        }

        if (data && data.state && typeof data.state === 'object') {
          const rawState = data.state as Partial<CloudClassroomState>;
          let mergedState: CloudClassroomState = {
            version: data.version || rawState.version || 4,
            updatedAt: rawState.updatedAt || data.updated_at || new Date().toISOString(),
            students: Array.isArray(rawState.students) ? rawState.students : [],
            loans: Array.isArray(rawState.loans) ? rawState.loans : [],
            storeCatalog: Array.isArray(rawState.storeCatalog) ? rawState.storeCatalog : [],
            classrooms: Array.isArray(rawState.classrooms) ? rawState.classrooms : [],
            settings: (rawState.settings || {}) as TeacherSettings,
            pendingRequests: Array.isArray(rawState.pendingRequests) ? rawState.pendingRequests : [],
            contracts: Array.isArray(rawState.contracts) ? rawState.contracts : [],
          };

          // Also fetch and merge any unmerged atomic student_actions rows
          try {
            const { data: actionRows } = await supabase
              .from('atm_student_actions')
              .select('payload, created_at')
              .order('created_at', { ascending: true });

            if (Array.isArray(actionRows) && actionRows.length > 0) {
              for (const row of actionRows) {
                if (row?.payload) {
                  mergedState = applyStudentActionToState(
                    mergedState,
                    row.payload as StudentActionPayload
                  );
                }
              }
            }
          } catch {
            // ignore action queue fetch error
          }

          // Rescue any unsynced local pending requests from this device before updating local cache
          try {
            const previousLocal = loadLocalClassroomStateFallback();
            if (previousLocal && Array.isArray(previousLocal.pendingRequests)) {
              const remoteIds = new Set(mergedState.pendingRequests.map((r) => r.id));
              for (const localReq of previousLocal.pendingRequests) {
                if (localReq && localReq.status === 'pending' && !remoteIds.has(localReq.id)) {
                  const rescueAction: StudentActionPayload = {
                    id: `act_${localReq.id}`,
                    type: 'SUBMIT_REQUEST',
                    request: localReq,
                    createdAt: localReq.createdAt || new Date().toISOString(),
                  };
                  mergedState = applyStudentActionToState(mergedState, rescueAction);
                  remoteIds.add(localReq.id);
                  await supabase.from('atm_student_actions').upsert(
                    {
                      id: rescueAction.id,
                      action_type: rescueAction.type,
                      student_id: localReq.studentId,
                      payload: rescueAction,
                      created_at: rescueAction.createdAt,
                    },
                    { onConflict: 'id' }
                  );
                }
              }
            }
          } catch {
            // ignore rescue error
          }

          try {
            localStorage.setItem('esl_classroom_live_state_cache', JSON.stringify(mergedState));
          } catch {
            // ignore
          }

          return { state: mergedState, source: 'cloud' };
        }
      } catch (err) {
        const localFallback = loadLocalClassroomStateFallback();
        if (localFallback) {
          return { state: localFallback, source: 'local' };
        }
        return {
          state: null,
          source: 'none',
          error: err instanceof Error ? err.message : 'Unable to reach Supabase server.',
        };
      }
    }
  }

  const localFallback = loadLocalClassroomStateFallback();
  if (localFallback) {
    return { state: localFallback, source: 'local' };
  }

  return { state: null, source: 'none' };
}

export function loadLocalClassroomStateFallback(): CloudClassroomState | null {
  try {
    const cached = localStorage.getItem('esl_classroom_live_state_cache');
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && Array.isArray(parsed.students)) {
        return parsed;
      }
    }

    const studentsRaw = localStorage.getItem('esl_classroom_students');
    const loansRaw = localStorage.getItem('esl_classroom_loans');
    const settingsRaw = localStorage.getItem('esl_classroom_settings');
    const storeRaw = localStorage.getItem('esl_classroom_store_catalog_v1');
    const classesRaw = localStorage.getItem('esl_classroom_classes_v1');
    const pendingRaw = localStorage.getItem('esl_classroom_pending_requests');
    const contractsRaw = localStorage.getItem('esl_classroom_contracts_v1');

    if (studentsRaw) {
      return {
        version: 4,
        updatedAt: new Date().toISOString(),
        students: JSON.parse(studentsRaw),
        loans: loansRaw ? JSON.parse(loansRaw) : [],
        storeCatalog: storeRaw ? JSON.parse(storeRaw) : [],
        classrooms: classesRaw ? JSON.parse(classesRaw) : [],
        settings: settingsRaw ? JSON.parse(settingsRaw) : undefined,
        pendingRequests: pendingRaw ? JSON.parse(pendingRaw) : [],
        contracts: contractsRaw ? JSON.parse(contractsRaw) : [],
      };
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Dispatch an atomic student action from the Student Web App to ATM 4.0
 * via Supabase `atm_student_actions` table (~300 bytes instead of full state upload!) + BroadcastChannel.
 */
export async function dispatchStudentAction(
  action: StudentActionPayload,
  currentState: CloudClassroomState | null,
  dbUrl?: string,
  supabaseKey?: string
): Promise<{ ok: boolean; updatedState: CloudClassroomState | null; error?: string }> {
  const nextState = currentState ? applyStudentActionToState(currentState, action) : null;

  // 1. Broadcast locally immediately so ATM 4.0 on the same PC sees it in 0ms
  try {
    const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    bc.postMessage({ kind: 'STUDENT_ACTION', action, state: nextState });
    bc.close();
  } catch {
    // ignore
  }

  if (nextState) {
    try {
      localStorage.setItem('esl_classroom_live_state_cache', JSON.stringify(nextState));
    } catch {
      // ignore
    }
  }

  // 2. Push atomic row to Supabase if configured
  const targetUrl = normalizeSupabaseUrl(
    dbUrl || getConfiguredCloudDbUrl(currentState?.settings?.cloudDatabaseUrl)
  );
  const targetKey = normalizeSupabaseKey(
    supabaseKey || getConfiguredSupabaseKey(currentState?.settings?.cloudSupabaseKey)
  );

  if (!targetUrl || !targetKey) {
    return { ok: true, updatedState: nextState };
  }

  const supabase = getSupabaseClient(targetUrl, targetKey);
  if (!supabase) {
    return { ok: true, updatedState: nextState };
  }

  try {
    const { error } = await supabase.from('atm_student_actions').upsert(
      {
        id: action.id,
        action_type: action.type,
        student_id: getActionStudentId(action),
        payload: action,
        created_at: action.createdAt || new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

    if (error) {
      return {
        ok: false,
        updatedState: nextState,
        error: formatSupabaseError(error),
      };
    }

    // If the student cancelled a pending request, also remove the original request action from the queue
    if (action.type === 'CANCEL_REQUEST') {
      await supabase.from('atm_student_actions').delete().eq('id', `act_${action.requestId}`);
      await supabase.from('atm_student_actions').delete().eq('id', action.id);
    }

    // If the student released a contract spot, also remove the original reservation and any pending photo submission from the queue
    if (action.type === 'RELEASE_CONTRACT') {
      await supabase.from('atm_student_actions').delete().eq('id', `act_res_${action.claimId}`);
      if (currentState?.pendingRequests) {
        const matchingReqs = currentState.pendingRequests.filter(
          (r) =>
            r.type === 'contract_submission' &&
            r.status === 'pending' &&
            (r.contractSubmissionData?.claimId === action.claimId ||
              (r.studentId === action.studentId &&
                r.contractSubmissionData?.contractId === action.contractId))
        );
        for (const req of matchingReqs) {
          await supabase.from('atm_student_actions').delete().eq('id', `act_${req.id}`);
        }
      }
      await supabase.from('atm_student_actions').delete().eq('id', action.id);
    }

    // Also merge and persist into atm_classroom_state so both tables are always in sync
    try {
      const latestFromCloud = await fetchClassroomStateFromCloud(targetUrl, targetKey);
      const mergedServerState = latestFromCloud.state
        ? applyStudentActionToState(latestFromCloud.state, action)
        : nextState;

      if (mergedServerState) {
        const nowIso = new Date().toISOString();
        const stateWithStamp: CloudClassroomState = {
          ...mergedServerState,
          updatedAt: nowIso,
        };
        await supabase.from('atm_classroom_state').upsert(
          {
            id: 'main',
            version: stateWithStamp.version || 4,
            updated_at: nowIso,
            state: stateWithStamp,
          },
          { onConflict: 'id' }
        );

        // Two students often finish the same UNO match at the same instant, and each one
        // does read-merge-write on the shared state row, so one write can silently erase the
        // other (the winner's E$ prize vanished this way). Verify against the RAW stored row
        // and re-apply until this result is really persisted.
        if (
          action.type === 'UNO_MATCH_RESULT' ||
          action.type === 'CHESS_MATCH_RESULT' ||
          action.type === 'CARD_SALE_CREDIT'
        ) {
          let finalState = stateWithStamp;
          for (let attempt = 0; attempt < 5; attempt++) {
            await new Promise((r) => setTimeout(r, 450 + Math.floor(Math.random() * 550)));
            const { data: rawRow } = await supabase
              .from('atm_classroom_state')
              .select('state')
              .eq('id', 'main')
              .maybeSingle();
            const rawState = rawRow?.state as CloudClassroomState | undefined;
            if (!rawState || !Array.isArray(rawState.students)) break;
            const me = rawState.students.find((s) => s.id === action.studentId);
            const isPersisted =
              action.type === 'UNO_MATCH_RESULT'
                ? (me?.unoStats?.processedMatchIds || []).includes(
                    `${action.matchId}::${action.studentId}`
                  )
                : action.type === 'CHESS_MATCH_RESULT'
                ? (me?.chessStats?.processedMatchIds || []).includes(
                    `${action.matchId}::${action.studentId}`
                  )
                : (me?.processedSaleIds || []).includes(action.saleId);
            if (isPersisted) {
              finalState = rawState;
              break;
            }
            const reapplied = applyStudentActionToState(rawState, action);
            const retryIso = new Date().toISOString();
            finalState = { ...reapplied, updatedAt: retryIso };
            await supabase.from('atm_classroom_state').upsert(
              {
                id: 'main',
                version: finalState.version || 4,
                updated_at: retryIso,
                state: finalState,
              },
              { onConflict: 'id' }
            );
          }
          return { ok: true, updatedState: finalState };
        }
        return { ok: true, updatedState: stateWithStamp };
      }
    } catch {
      // ignore secondary state sync error if atomic action row succeeded
    }

    return { ok: true, updatedState: nextState };
  } catch (err) {
    return {
      ok: false,
      updatedState: nextState,
      error: err instanceof Error ? err.message : 'Failed to send transaction to Supabase.',
    };
  }
}

/**
 * Clear a processed student action from the Supabase queue after ATM 4.0 has merged it.
 */
export async function removeCloudStudentAction(
  actionId: string,
  dbUrl?: string,
  supabaseKey?: string
): Promise<void> {
  const targetUrl = normalizeSupabaseUrl(dbUrl || getConfiguredCloudDbUrl());
  const targetKey = normalizeSupabaseKey(supabaseKey || getConfiguredSupabaseKey());
  if (!targetUrl || !targetKey) return;

  const supabase = getSupabaseClient(targetUrl, targetKey);
  if (!supabase) return;

  try {
    await supabase.from('atm_student_actions').delete().eq('id', actionId);
  } catch {
    // ignore
  }
}

/**
 * Subscribe to real-time updates:
 * 1. Local BroadcastChannel (0ms on same PC)
 * 2. Supabase Realtime WebSockets (`postgres_changes` on `atm_classroom_state` & `atm_student_actions`)
 * 3. Ultra-lightweight 38-byte timestamp fallback check when tab is visible
 */
export function subscribeToClassroomRealtime(options: {
  role: 'teacher' | 'student';
  dbUrl?: string;
  supabaseKey?: string;
  onStateSync?: (state: CloudClassroomState) => void;
  onStudentAction?: (action: StudentActionPayload) => void;
}): () => void {
  const { role, dbUrl, supabaseKey, onStateSync, onStudentAction } = options;
  let isClosed = false;
  let lastSeenUpdatedAt = '';
  let lastSeenActionCount = -1;

  // 1. Local BroadcastChannel listener (0ms on same PC)
  let bc: BroadcastChannel | null = null;
  try {
    bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    bc.onmessage = (ev) => {
      if (isClosed || !ev.data) return;
      if (ev.data.kind === 'STATE_SYNC' && ev.data.state && onStateSync) {
        lastSeenUpdatedAt = ev.data.state.updatedAt || '';
        onStateSync(ev.data.state);
      } else if (ev.data.kind === 'STUDENT_ACTION' && ev.data.action) {
        if (role === 'teacher' && onStudentAction) {
          const act = ev.data.action as StudentActionPayload;
          const processed = getProcessedActionIds();
          if (act.id && (act.type === 'SUBMIT_REQUEST' || !processed.has(act.id))) {
            markActionProcessed(act.id);
            onStudentAction(act);
            if (act.type !== 'SUBMIT_REQUEST') {
              removeCloudStudentAction(act.id, dbUrl, supabaseKey);
            }
          }
        } else if (role === 'student' && ev.data.state && onStateSync) {
          lastSeenUpdatedAt = ev.data.state.updatedAt || '';
          onStateSync(ev.data.state);
        }
      }
    };
  } catch {
    // ignore
  }

  // 2. Supabase Realtime WebSocket + lightweight metadata check fallback
  const targetUrl = normalizeSupabaseUrl(dbUrl || getConfiguredCloudDbUrl());
  const targetKey = normalizeSupabaseKey(supabaseKey || getConfiguredSupabaseKey());
  const supabase = getSupabaseClient(targetUrl, targetKey);

  let pollTimer: number | null = null;
  let realtimeChannel: RealtimeChannel | null = null;

  if (supabase && targetUrl && targetKey) {
    const checkTeacherActions = async () => {
      if (isClosed || !onStudentAction) return;
      try {
        const { data: rows, error } = await supabase
          .from('atm_student_actions')
          .select('id, payload, created_at')
          .order('created_at', { ascending: true });

        if (!error && Array.isArray(rows) && rows.length > 0) {
          const processed = getProcessedActionIds();
          for (const row of rows) {
            const act = row.payload as StudentActionPayload;
            if (!act || !act.id) continue;

            if (act.type === 'SUBMIT_REQUEST') {
              // Keep SUBMIT_REQUEST in atm_student_actions until Teacher approves/declines it
              // so no request is ever lost if multiple windows/tabs are open!
              onStudentAction(act);
              markActionProcessed(act.id);
            } else if (!processed.has(act.id)) {
              markActionProcessed(act.id);
              onStudentAction(act);
              removeCloudStudentAction(act.id, targetUrl, targetKey);
            } else if (row.id && processed.has(row.id)) {
              removeCloudStudentAction(row.id, targetUrl, targetKey);
            }
          }
        }

        // Also check atm_classroom_state for any pendingRequests that aren't in teacher state yet
        const { data: stateRow } = await supabase
          .from('atm_classroom_state')
          .select('updated_at, state')
          .eq('id', 'main')
          .maybeSingle();

        if (stateRow?.state && typeof stateRow.state === 'object') {
          const remoteState = stateRow.state as Partial<CloudClassroomState>;
          if (Array.isArray(remoteState.pendingRequests)) {
            for (const req of remoteState.pendingRequests) {
              if (req && req.id && req.status === 'pending') {
                onStudentAction({
                  id: `act_${req.id}`,
                  type: 'SUBMIT_REQUEST',
                  request: req,
                  createdAt: req.createdAt || new Date().toISOString(),
                });
              }
            }
          }
        }
      } catch {
        // ignore transient network errors
      }
    };

    const checkStudentState = async (forceFullFetch = false) => {
      if (isClosed || !onStateSync) return;
      if (!forceFullFetch && typeof document !== 'undefined' && document.hidden) return;
      try {
        if (!forceFullFetch && lastSeenUpdatedAt) {
          // Ultra-lightweight 38-byte metadata check (selects ONLY `updated_at`, not the JSONB blob!)
          const [{ data: metaRow }, { count: actionCount }] = await Promise.all([
            supabase
              .from('atm_classroom_state')
              .select('updated_at')
              .eq('id', 'main')
              .maybeSingle(),
            supabase
              .from('atm_student_actions')
              .select('id', { count: 'exact', head: true }),
          ]);

          const remoteStamp = metaRow?.updated_at || '';
          const currentActionCount = typeof actionCount === 'number' ? actionCount : 0;

          if (
            remoteStamp &&
            remoteStamp === lastSeenUpdatedAt &&
            currentActionCount === lastSeenActionCount
          ) {
            return; // 0 KB state download needed!
          }
          lastSeenActionCount = currentActionCount;
        }

        const res = await fetchClassroomStateFromCloud(targetUrl, targetKey);
        if (res.state) {
          lastSeenUpdatedAt = res.state.updatedAt || '';
          onStateSync(res.state);
        }
      } catch {
        // ignore transient network errors
      }
    };

    // Subscribe to Supabase Realtime Postgres Changes over a single WebSocket
    try {
      const channelName = `esl_atm_v4_${role}_${Math.random().toString(36).slice(2, 8)}`;
      realtimeChannel = supabase
        .channel(channelName)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'atm_student_actions',
          },
          (payload) => {
            if (isClosed) return;
            if (role === 'teacher' && onStudentAction) {
              const newRow = payload.new as { id?: string; payload?: StudentActionPayload };
              const act = newRow?.payload;
              if (act && act.id) {
                if (act.type === 'SUBMIT_REQUEST') {
                  markActionProcessed(act.id);
                  onStudentAction(act);
                } else {
                  const processed = getProcessedActionIds();
                  if (!processed.has(act.id)) {
                    markActionProcessed(act.id);
                    onStudentAction(act);
                    removeCloudStudentAction(act.id, targetUrl, targetKey);
                  }
                }
              } else {
                checkTeacherActions();
              }
            } else if (role === 'student') {
              checkStudentState(true);
            }
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'atm_classroom_state',
          },
          (payload) => {
            if (isClosed) return;
            if (onStateSync) {
              const newRow = payload?.new as
                | { updated_at?: string; state?: CloudClassroomState }
                | undefined;
              if (newRow?.state && newRow.updated_at) {
                lastSeenUpdatedAt = newRow.updated_at;
                onStateSync(newRow.state);
              } else {
                checkStudentState(true);
              }
            }
          }
        )
        .subscribe();
    } catch {
      // Fallback to lightweight metadata check if WebSocket is blocked
    }

    const onVisibilityChange = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        if (role === 'teacher' && onStudentAction) checkTeacherActions();
        if (onStateSync) checkStudentState(false);
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    // Initial check + continuous synchronization check
    if (role === 'teacher') {
      if (onStudentAction) checkTeacherActions();
      if (onStateSync) checkStudentState(false);
      pollTimer = window.setInterval(() => {
        if (isClosed) return;
        if (onStudentAction) checkTeacherActions();
        if (onStateSync) checkStudentState(false);
      }, 3500);
    } else {
      checkStudentState(true);
      pollTimer = window.setInterval(() => {
        if (isClosed) return;
        checkStudentState(false);
      }, 5000);
    }

    return () => {
      isClosed = true;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      if (realtimeChannel) {
        try {
          supabase.removeChannel(realtimeChannel);
        } catch {
          // ignore
        }
      }
      if (bc) {
        try {
          bc.close();
        } catch {
          // ignore
        }
      }
      if (pollTimer !== null) {
        clearInterval(pollTimer);
      }
    };
  }

  return () => {
    isClosed = true;
    if (bc) {
      try {
        bc.close();
      } catch {
        // ignore
      }
    }
    if (pollTimer !== null) {
      clearInterval(pollTimer);
    }
  };
}
