export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export interface Card {
  id: string;
  issuer: 'cal' | 'isracard';
  last4: string;
  name: string;
  owner: string | null;
  nickname: string | null;
  color: string;
}

export interface MonthSummary {
  month: string;
  total: number;
  count: number;
}

export interface Bootstrap {
  categories: Category[];
  cards: Card[];
  months: MonthSummary[];
  rulesCount: number;
}

export interface StatementInfo {
  id: string;
  cardId: string;
  cardLabel: string;
  cardColor?: string;
  billingDate: string | null;
  declaredTotal: number | null;
  computedTotal: number;
  count: number;
  sourceFile: string | null;
  warnings: string[];
  totalsMatch: boolean;
}

export interface Charge {
  id: string;
  statementId: string;
  cardId: string;
  month: string;
  section: 'main' | 'off_cycle' | 'immediate';
  txnDate: string | null;
  bankChargeDate: string | null;
  merchantRaw: string;
  merchantClean: string | null;
  amountOriginal: number | null;
  currencyOriginal: string;
  amountCharged: number | null;
  currencyCharged: string;
  type: string;
  typeRaw: string | null;
  issuerCategory: string | null;
  notesRaw: string | null;
  instNo: number | null;
  instTotal: number | null;
  voucherNo: string | null;
  foreign: boolean;
  categoryId: string;
  categorySource: 'manual' | 'rule' | 'seed' | 'issuer' | 'type' | 'default';
  note: string | null;
  excluded: boolean;
  cardLabel: string;
  cardColor?: string;
}

export interface CategoryAgg {
  categoryId: string;
  total: number;
  count: number;
  prevTotal: number | null;
  avg3: number | null;
}

export interface Insight {
  type: string;
  severity: 'warn' | 'good' | 'info';
  title: string;
  body: string;
  categoryId?: string;
}

export interface Subscription {
  merchant: string;
  categoryId: string;
  amount: number;
  monthsCount: number;
  standing: boolean;
  yearly: number;
}

export interface Installment {
  merchant: string;
  categoryId: string;
  instNo: number;
  instTotal: number;
  perPayment: number | null;
  totalAmount: number | null;
  remaining: number;
  remainingAmount: number;
}

export interface MonthData {
  month: string;
  months: MonthSummary[];
  statements: StatementInfo[];
  charges: Charge[];
  totals: {
    net: number;
    spend: number;
    credits: number;
    fees: number;
    foreign: number;
    deferredCount: number;
    count: number;
  };
  prevMonth: string | null;
  prevNet: number | null;
  byCategory: CategoryAgg[];
  topMerchants: { merchant: string; total: number; count: number; categoryId: string }[];
  insights: Insight[];
  subscriptions: Subscription[];
  installments: Installment[];
}

export interface ImportResult {
  file: string;
  status: 'imported' | 'updated' | 'error';
  card?: string;
  month?: string;
  count?: number;
  total?: number;
  declaredTotal?: number | null;
  editsKept?: number;
  warnings?: string[];
  error?: string;
}

export interface TrendsData {
  months: { month: string; total: number; byCategory: Record<string, number> }[];
  categories: Category[];
}
