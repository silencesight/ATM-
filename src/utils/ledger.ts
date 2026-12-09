import { Loan, Student, WalletLedgerEntry } from '../types';

export interface DerivedProgressSummary {
  firstRecordedAt: string | null;
  totalEarned: number;
  totalSpentOrLost: number;
  netChange: number;
  entries: WalletLedgerEntry[];
  monthlyBuckets: {
    monthKey: string;
    monthLabel: string;
    earned: number;
    spent: number;
  }[];
}

/**
 * Builds a unified chronological financial progress history for a student
 * from explicit walletLedger entries + existing historical arrays.
 * Per teacher decision: NO "member since" field is stored or fabricated;
 * tracking starts naturally at the student's earliest recorded transaction.
 */
export function buildStudentProgressSummary(
  student: Student,
  loans: Loan[] = []
): DerivedProgressSummary {
  const rawEvents: Omit<WalletLedgerEntry, 'balanceAfter'>[] = [];
  const seenIds = new Set<string>();

  const pushUnique = (ev: Omit<WalletLedgerEntry, 'balanceAfter'>) => {
    if (!ev.ts || seenIds.has(ev.id)) return;
    const ms = new Date(ev.ts).getTime();
    if (Number.isNaN(ms)) return;
    seenIds.add(ev.id);
    rawEvents.push(ev);
  };

  // 1. Explicit walletLedger entries (if recorded)
  for (const le of student.walletLedger || []) {
    pushUnique({
      id: le.id,
      ts: le.ts,
      kind: le.kind,
      amount: le.amount,
      label: le.label,
    });
  }

  // 2. English Rewards, UNO Prizes, Drawing Time, Card Sales
  for (const rw of student.englishRewardsHistory || []) {
    const lower = (rw.reason || '').toLowerCase();
    const kind: WalletLedgerEntry['kind'] = lower.includes('uno ')
      ? 'game'
      : lower.includes('duplicate card') || lower.includes('card sale')
      ? 'card_sale'
      : 'reward';
    pushUnique({
      id: `rw_${rw.id}`,
      ts: rw.createdAt,
      kind,
      amount: Math.abs(rw.amount),
      label: rw.reason || 'English Reward',
    });
  }

  // 3. Teacher Balance Adjustments, Salaries & Fines
  for (const adj of student.balanceAdjustmentsHistory || []) {
    const signed = adj.type === 'increase' ? Math.abs(adj.amount) : -Math.abs(adj.amount);
    const kind: WalletLedgerEntry['kind'] =
      adj.category === 'salary'
        ? 'salary'
        : adj.category === 'fine' || signed < 0
        ? 'fine'
        : 'adjustment';
    pushUnique({
      id: `adj_${adj.id}`,
      ts: adj.timestamp,
      kind,
      amount: signed,
      label: adj.reason || 'Balance Adjustment',
    });
  }

  // 4. School Store Purchases
  for (const sp of student.storePurchasesHistory || []) {
    if (sp.pricePaid > 0) {
      pushUnique({
        id: `sp_${sp.id}`,
        ts: sp.timestamp,
        kind: 'store',
        amount: -Math.abs(sp.pricePaid),
        label: `Store Purchase: ${sp.itemName}`,
      });
    }
  }

  // 5. P2P Gift Postal Cards
  for (const p2p of student.p2pTransfersHistory || []) {
    const signed = p2p.direction === 'received' ? Math.abs(p2p.amount) : -Math.abs(p2p.amount);
    pushUnique({
      id: `p2p_${p2p.id}_${p2p.direction}`,
      ts: p2p.timestamp,
      kind: 'transfer',
      amount: signed,
      label:
        p2p.direction === 'received'
          ? `Gift Received from ${p2p.counterpartyName}`
          : `Gift Sent to ${p2p.counterpartyName}`,
    });
  }

  // 6. Disbursed Loans
  for (const loan of loans) {
    if (loan.studentId === student.id && loan.principalDisbursed) {
      pushUnique({
        id: `loan_${loan.id}`,
        ts: loan.paidAt || loan.createdAt,
        kind: 'loan',
        amount: Math.abs(loan.principal),
        label: `Loan Principal Disbursed (E$${loan.principal})`,
      });
    }
  }

  // Sort oldest -> newest to compute running balance trajectory accurately
  rawEvents.sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime());

  const sumDeltas = rawEvents.reduce((acc, ev) => acc + ev.amount, 0);
  let runningBalance = student.currentBalance - sumDeltas;

  let totalEarned = 0;
  let totalSpentOrLost = 0;
  const bucketMap = new Map<
    string,
    { monthKey: string; monthLabel: string; earned: number; spent: number }
  >();

  const chronologicalEntries: WalletLedgerEntry[] = rawEvents.map((ev) => {
    runningBalance = Math.round((runningBalance + ev.amount) * 100) / 100;
    if (ev.amount >= 0) {
      totalEarned += ev.amount;
    } else {
      totalSpentOrLost += Math.abs(ev.amount);
    }

    const d = new Date(ev.ts);
    const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const mLabel = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    if (!bucketMap.has(mKey)) {
      bucketMap.set(mKey, { monthKey: mKey, monthLabel: mLabel, earned: 0, spent: 0 });
    }
    const b = bucketMap.get(mKey)!;
    if (ev.amount >= 0) b.earned += ev.amount;
    else b.spent += Math.abs(ev.amount);

    return {
      ...ev,
      balanceAfter: runningBalance,
    };
  });

  const firstRecordedAt = chronologicalEntries.length > 0 ? chronologicalEntries[0].ts : null;

  return {
    firstRecordedAt,
    totalEarned: Math.round(totalEarned * 100) / 100,
    totalSpentOrLost: Math.round(totalSpentOrLost * 100) / 100,
    netChange: Math.round((totalEarned - totalSpentOrLost) * 100) / 100,
    entries: chronologicalEntries.slice().reverse(), // newest first for display
    monthlyBuckets: Array.from(bucketMap.values()).sort((a, b) =>
      a.monthKey.localeCompare(b.monthKey)
    ),
  };
}
