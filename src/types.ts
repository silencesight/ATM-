export type PaymentFrequency = 'monthly' | 'bimonthly';

export type CardStatus = 'active' | 'delisted';

export type LoanStatus = 'active' | 'pending_review' | 'paid' | 'defaulted';

export type LoanType = 'short' | 'big';

export interface EnglishSentenceItem {
  id: string;
  sentence: string;
}

export interface EnglishWordItem {
  id: string;
  word: string;
  contextOrMeaning: string;
}

export interface EnglishPhrasalVerbItem {
  id: string;
  verb: string;
  exampleInNotebook: string;
}

export interface EnglishSubmission {
  id: string;
  loanId: string;
  studentId: string;
  createdAt: string;
  sentencesCount?: number;
  wordsCount?: number;
  phrasalVerbsCount?: number;
  sentences: EnglishSentenceItem[];
  words: EnglishWordItem[];
  phrasalVerbs: EnglishPhrasalVerbItem[];
  sentencesCredit: number; // e.g. count * 25
  wordsCredit: number; // e.g. count * 5
  phrasalVerbsCredit: number; // e.g. count * 50
  totalCreditValue: number;
  hasDecoratedPresentation: boolean;
  scoreBonusAwarded: number; // e.g. +35 credit score
  status: 'pending' | 'approved' | 'rejected';
  teacherFeedback?: string;
  reviewedAt?: string;
  notebookPhotoDataUrl?: string;
  notebookAdditionalPhotos?: string[];
  studentNotes?: string;
}

export interface BalanceDisclaimerNotice {
  id: string;
  studentId: string;
  previousBalance: number;
  newBalance: number;
  delta: number;
  reason: string;
  category: 'reward' | 'fine' | 'store' | 'loan' | 'transfer' | 'adjustment' | 'salary';
  createdAt: string;
  acknowledgedAt?: string;
}

export interface StoreRedemptionAllocation {
  targetName: string; // Homework or Lesson name
  targetDate: string; // YYYY-MM-DD
  pointsAllocated?: number; // e.g., 1, 2, or 3
}

export interface ContractClaim {
  id: string;
  contractId: string;
  studentId: string;
  studentName: string;
  classId?: string;
  className?: string;
  status: 'reserved' | 'pending_approval' | 'approved' | 'rejected';
  reservedAt: string;
  submittedAt?: string;
  reviewedAt?: string;
  notebookPhotoDataUrl?: string;
  studentNotes?: string;
  teacherFeedback?: string;
}

export interface ClassroomContract {
  id: string;
  title: string;
  instructions: string;
  rewardAmount: number;
  creditScoreBonus: number;
  totalStock: number;
  spotsRemaining: number;
  classroomId?: string; // 'all' or specific classId
  deadline?: string;
  createdAt: string;
  isActive: boolean;
  claims: ContractClaim[];
}

export interface P2PTransferRecord {
  id: string;
  direction: 'sent' | 'received';
  counterpartyId: string;
  counterpartyName: string;
  counterpartyClassName?: string;
  amount: number;
  message: string;
  timestamp: string;
  isPostalCard?: boolean;
  quickReply?: string;
  repliedAt?: string;
}

export type LoanRepaymentMethod = 'sentences' | 'words' | 'phrasal_verbs';

export interface LoanRepaymentRequirement {
  method: LoanRepaymentMethod;
  methodLabel: string; // "Sentences" | "New Words" | "Phrasal Verbs"
  unitValue: number; // e.g. 25, 5, 50
  requiredCount: number; // e.g. Math.ceil(totalDue / unitValue)
  totalCreditValue: number; // requiredCount * unitValue
}

export type CardDesignTheme =
  | 'emerald'
  | 'gold'
  | 'sapphire'
  | 'obsidian'
  | 'ruby'
  | 'amethyst'
  | 'cyber'
  | 'rose_quartz'
  | 'arctic'
  | 'solar'
  | 'aurora'
  | 'platinum_holo';

export type CardTexture =
  | 'none'
  | 'carbon_fiber'
  | 'gold_honeycomb'
  | 'crystal_prism'
  | 'starlight_nebula'
  | 'royal_damask'
  | 'brushed_titanium'
  | 'geometric_circuit';

export type CustomBadgeColor =
  | 'gold'
  | 'emerald'
  | 'cyan'
  | 'purple'
  | 'rose'
  | 'blue'
  | 'orange'
  | 'platinum';

export interface StudentCustomBadge {
  title: string;
  icon: string;
  color: CustomBadgeColor;
  reason?: string;
  grantedAt?: string;
}

export type UnoGemId =
  | 'unranked'
  | 'bronze'
  | 'iron'
  | 'platinum'
  | 'gold'
  | 'silver'
  | 'ruby'
  | 'emerald'
  | 'diamond';

export interface UnoStats {
  rankedNetWins: number;
  totalRankedWins: number;
  totalRankedLosses: number;
  customRoundsWon: number;
  processedMatchIds?: string[];
  lastPlayedAt?: string;
}

export type DrawingCategory = 'Animal' | 'Landscape' | 'Emotion';

export interface FeaturedDrawingWinner {
  id: string;
  studentId: string;
  studentName: string;
  displayShortName?: string;
  className?: string;
  category: DrawingCategory;
  photoDataUrl: string;
  approvedAt: string;
  expiresAt: string;
  teacherNote?: string;
}

export type StreakLuckyDrawPrizeId =
  | 'cash_500'
  | 'cash_1000'
  | 'cash_2000'
  | 'skip_hw_1'
  | 'skip_hw_2'
  | 'cash_10'
  | 'cash_20';

export type SpecialLuckyDrawPrizeId =
  | 'wed_no_hw'
  | 'two_pts_every_lesson'
  | 'thu_no_hw'
  | 'one_pt_every_lesson'
  | 'salary_raise_2000';

export interface StudentClassroomPerk {
  id: string;
  source: 'streak_lucky_draw' | 'special_lucky_draw';
  prizeId: string;
  label: string;
  awardedAt: string;
  consumed?: boolean;
}

export interface StudentLoginStreak {
  weekId: string; // Monday's YYYY-MM-DD for this Mon-Fri week
  consecutiveDays: number; // 0..5
  lastCheckInDate: string; // YYYY-MM-DD
  claimedDates: string[]; // YYYY-MM-DD dates claimed this week
  tier: 'standard' | 'vip'; // standard <= 810 creditScore, vip > 810 creditScore
  pendingStreakLuckySpin?: boolean;
  lastSpinPrize?: string;
}

export const APP_CLIENT_VERSION = '4.2.0';

export type CardTier = 'common' | 'simple' | 'rare' | 'shiny' | 'epic' | 'legendary';
export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export interface WordCard {
  id: string; // e.g. "a1-0001"
  word: string;
  pos: string;
  level: CefrLevel;
  tier: CardTier;
  emoji?: string;
  meaningEn: string;
  meaningEs: string;
  examples: [string, string];
  fact: string;
}

export type CatTypeId =
  | 'orange_tabby'
  | 'midnight_black'
  | 'snow_white'
  | 'silver_grey'
  | 'calico'
  | 'siamese'
  | 'tuxedo'
  | 'cream_persian';

export type AccessoryId =
  | 'xmas_hat'
  | 'emerald_collar'
  | 'heart_collar'
  | 'flat_cap'
  | 'beanie'
  | 'skateboard'
  | 'sunglasses'
  | 'glasses'
  | 'guitar'
  | 'flute'
  | 'money_chain'
  | 'gold_chain'
  | 'silver_chain';

export type SuitId =
  | 'hotdog'
  | 'ninja'
  | 'hoodie'
  | 'tuxedo_suit'
  | 'millionaire_suit'
  | 'xmas_suit'
  | 'crochet_sweater';

export interface MascotConfig {
  catType: CatTypeId;
  accessories: AccessoryId[]; // max 3
  suit: SuitId | null;
  updatedAt?: string;
}

export interface WalletLedgerEntry {
  id: string;
  ts: string;
  kind:
    | 'salary'
    | 'reward'
    | 'game'
    | 'card_sale'
    | 'store'
    | 'loan'
    | 'transfer'
    | 'adjustment'
    | 'fine'
    | 'raise';
  amount: number;
  balanceAfter: number;
  label: string;
}

export type PendingRequestType =
  | 'loan_request'
  | 'loan_payment'
  | 'store_purchase'
  | 'p2p_transfer'
  | 'contract_submission'
  | 'drawing_submission'
  | 'raise_request';

export interface PendingStudentRequest {
  id: string;
  type: PendingRequestType;
  studentId: string;
  studentName: string;
  classId?: string;
  className?: string;
  createdAt: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedAt?: string;
  teacherNote?: string;
  reservedAmount: number;

  loanRequestData?: {
    principal: number;
    durationDays: number;
    loanType: 'short' | 'big';
    notes: string;
  };

  loanPaymentData?: {
    loanId: string;
    repaymentMethod?: LoanRepaymentMethod;
    repaymentMethodLabel?: string;
    requiredCount?: number;
    unitValue?: number;
    sentencesCount: number;
    wordsCount: number;
    phrasalVerbsCount: number;
    totalCreditValue: number;
    hasDecoratedPresentation: boolean;
    notebookPhotoDataUrl: string;
    studentNotes?: string;
  };

  storePurchaseData?: {
    items: {
      itemId: string;
      itemName: string;
      quantity: number;
      unitPrice: number;
      originalPrice: number;
      discountPercent: number;
      allocations?: StoreRedemptionAllocation[];
    }[];
    totalPrice: number;
  };

  transferData?: {
    recipientId: string;
    recipientName: string;
    recipientClassName?: string;
    amount: number;
    message: string;
  };

  contractSubmissionData?: {
    contractId: string;
    claimId: string;
    contractTitle: string;
    rewardAmount: number;
    creditScoreBonus: number;
    notebookPhotoDataUrl: string;
    studentNotes?: string;
  };

  drawingSubmissionData?: {
    eventCycleId: string;
    category: DrawingCategory;
    rewardAmount: number;
    drawingPhotoDataUrl: string;
    studentNotes?: string;
    isFeaturedWinner?: boolean;
  };

  raiseRequestData?: {
    letter: string;
    wordCount: number;
    currentWage: number;
  };
}

export interface Loan {
  id: string;
  studentId: string;
  principal: number;
  baseInterestRate: number; // 10%
  delayPenaltyRate: number; // 2% per delay
  delaysCount: number;
  effectiveInterestRate: number; // base + delays * delayPenalty
  totalDue: number; // principal * (1 + effectiveInterestRate / 100)
  amountRepaid: number;
  loanType: LoanType;
  durationDays: number; // short: <= 5, big: <= 21
  createdAt: string;
  dueDate: string;
  status: LoanStatus;
  submissions: EnglishSubmission[];
  notes?: string;
  paidAt?: string;
  principalDisbursed?: boolean; // false when opened; becomes true when work is approved & principal is paid to student
  repaymentMethod?: LoanRepaymentMethod; // Non-changeable chosen payment method
  repaymentRequirement?: LoanRepaymentRequirement; // Calculated non-changeable requirement details
}

export interface EnglishRewardTransaction {
  id: string;
  studentId: string;
  studentName?: string;
  amount: number;
  reason: string;
  createdAt: string;
}

export interface Student {
  id: string;
  name: string;
  studentIdNumber: string;
  cardNumber: string;
  expiryDate: string;
  cvv: string;
  cardDesignTheme: CardDesignTheme;
  cardTexture?: CardTexture;
  
  // Balances & Limits
  startingBalance: number; // $150
  currentBalance: number;  // account balance / wallet
  creditScore: number;     // e.g. 300 to 850
  maxLoanLimit: number;    // starts at $50, scales up to $1000
  
  // Payment schedule
  paymentFrequency: PaymentFrequency; // monthly ($482) or bimonthly ($241)
  
  // Card standing
  cardStatus: CardStatus; // active or delisted (declined forever)
  delistedReason?: string;
  delistedAt?: string;
  
  // Loans
  activeLoanId: string | null;
  totalLoansCompleted: number;
  
  // Punctuality & Presentation metrics
  punctualPaymentsCount: number;
  delaysCount: number;
  decoratedStatementsCount: number;

  // Daily English Dollars Rewards (manual teacher awards up to $100/day)
  dailyEnglishEarned?: {
    date: string; // YYYY-MM-DD
    amount: number;
  };
  englishRewardsHistory?: EnglishRewardTransaction[];
  storePurchasesHistory?: StorePurchaseTransaction[];
  totalStorePurchasesCount?: number;

  // Classroom grouping
  classId?: string;
  className?: string;

  // Manual balance adjustments history
  balanceAdjustmentsHistory?: BalanceAdjustmentTransaction[];

  // Credit limit raises history (manual teacher raises of choice)
  creditLimitRaisesHistory?: CreditLimitRaiseTransaction[];

  // Student Web App Profile & Security
  customPassword?: string;        // Optional custom password replacing temporary CVV PIN
  avatarUrl?: string;             // Custom compressed profile picture or preset avatar ID
  reservedBalance?: number;       // E$ currently held for pending store/transfer requests
  disclaimers?: BalanceDisclaimerNotice[];
  p2pTransfersHistory?: P2PTransferRecord[];
  lastSalaryPaidAt?: string;

  // Custom Salary & Wage Raises
  customSalaryAmount?: number; // Custom salary amount overriding the default paymentFrequency rate
  salaryRaisesHistory?: SalaryRaiseRecord[];

  // Custom Card Badge, Leaderboard Display & UNO / Chess Ranked Stats
  customCardBadge?: StudentCustomBadge | null;
  leaderboardDisplayName?: string;
  unoStats?: UnoStats;
  chessStats?: UnoStats;
  drawingPromptLocks?: Record<
    string,
    {
      category: DrawingCategory;
      acceptedAt?: string;
      submittedAt?: string;
    }
  >;

  // Collector Update: Cat Mascot (Top 4), Wallet Progress Ledger & Raise Cooldown
  mascot?: MascotConfig;
  walletLedger?: WalletLedgerEntry[];
  lastRaiseRequestAt?: string;
  processedSaleIds?: string[];

  // Weekly Mon-Fri Login Streak & Lucky Draws
  loginStreak?: StudentLoginStreak;
  specialLuckyDrawUnlocked?: boolean;
  specialLuckyDrawClaimed?: {
    prizeId: SpecialLuckyDrawPrizeId;
    label: string;
    claimedAt: string;
  };
  classroomPerks?: StudentClassroomPerk[];
}

export interface SalaryRaiseRecord {
  id: string;
  studentId: string;
  studentName: string;
  previousSalary: number;
  newSalary: number;
  raiseAmount: number;
  reason: string;
  grantedBy: string;
  creditScoreBonus?: number;
  timestamp: string;
}

export interface CreditLimitRaiseTransaction {
  id: string;
  studentId: string;
  studentName: string;
  previousLimit: number;
  newLimit: number;
  increaseAmount: number;
  reason: string;
  grantedBy: string;
  creditScoreBonus?: number;
  timestamp: string;
}

export interface Classroom {
  id: string;
  name: string;
  gradeLevel?: string;
  section?: string;
  description?: string;
  color: string; // e.g. emerald, cyan, amber, purple, blue, rose
  createdAt: string;
}

export interface BalanceAdjustmentTransaction {
  id: string;
  studentId: string;
  studentName: string;
  type: 'increase' | 'decrease';
  amount: number;
  previousBalance: number;
  newBalance: number;
  reason: string;
  category?: 'reward' | 'correction' | 'fine' | 'contest' | 'activity' | 'store' | 'salary' | 'other';
  creditScoreChange?: number;
  timestamp: string;
}

export interface StoreItem {
  id: string;
  name: string;
  subtitle?: string;
  category: 'privilege' | 'academic' | 'prize' | 'game';
  basePrice: number;
  discountPercent: number; // 0 to 90
  stock: number;
  unlimitedStock?: boolean;
  classroomId?: string; // Course ID (e.g. 'class-1st-a') or undefined / 'all' for shared catalog
  iconType:
    | 'skip-hw'
    | 'skip-lesson'
    | 'extra-points-hw'
    | 'half-lesson'
    | 'lucky-draw'
    | 'super-mini-prize'
    | 'extra-points-lss'
    | 'mini-prize'
    | 'big-prize'
    | 'custom';
  description?: string;
  emoji?: string;
  isHidden?: boolean;
  isCustom?: boolean;
}

export interface StorePurchaseTransaction {
  id: string;
  studentId: string;
  studentName: string;
  itemId?: string;
  itemName: string;
  pricePaid: number;
  originalPrice: number;
  discountPercent: number;
  quantity?: number;
  creditScoreBonusAwarded: number; // e.g. +5 pts
  timestamp: string;
  allocations?: StoreRedemptionAllocation[];
}

export interface TeacherSettings {
  startingBalance: number; // $150
  monthlyPayment: number; // $482
  bimonthlyPayment: number; // $241 (per 2 weeks)
  baseInterestRate: number; // 10%
  delayPenaltyIncrement: number; // 2% per delay
  sentenceValue: number; // $25
  wordValue: number; // $5
  phrasalVerbValue: number; // $50
  startingLoanLimit: number; // $50
  maxLoanCap: number; // $1000
  punctualityScoreBoost: number; // +15
  decoratedPresentationScoreBoost: number; // +35
  lateDelayScorePenalty: number; // -25
  maxDailyEnglishDollars: number; // $100
  schoolName: string;
  classroomTitle: string;
  allowCrossClassTransfers?: boolean;
  cloudDatabaseUrl?: string;
  cloudSupabaseKey?: string;
  unoArenaOpen?: boolean;
  chessArenaOpen?: boolean;
  drawingEventManualOpen?: boolean;
  drawingEventManualCycleId?: string;
  featuredDrawings?: FeaturedDrawingWinner[];
  cardsOpen?: boolean;
  tradingOpen?: boolean;
  minClientVersion?: string;
  luckyDrawResetV2Done?: boolean;
  rateChangeNotification?: {
    id: string;
    updatedAt: string;
    sentenceValue: number;
    wordValue: number;
    phrasalVerbValue: number;
    prevSentenceValue: number;
    prevWordValue: number;
    prevPhrasalVerbValue: number;
  };
}

export interface CreditTier {
  name: string;
  minScore: number;
  maxLoanLimit: number;
  badgeColor: string;
  badgeBg: string;
  cardLabel: string;
}
