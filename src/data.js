/* Money Mind — data model, budgets and month maths */

export const CATEGORIES = [
  { id: 'food', name: 'Food & Drink', color: '#ff8a70' },
  { id: 'groceries', name: 'Groceries', color: '#f2bb63' },
  { id: 'transport', name: 'Transport', color: '#71a8e6' },
  { id: 'housing', name: 'Housing', color: '#a894f7' },
  { id: 'shopping', name: 'Shopping', color: '#e893c6' },
  { id: 'health', name: 'Health', color: '#5fdcc0' },
  { id: 'fun', name: 'Fun & Leisure', color: '#f5a95f' },
  { id: 'bills', name: 'Bills & Utilities', color: '#86cf9b' },
  { id: 'other', name: 'Other', color: '#9dabb5' },
];

export const CAT_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export const DEFAULT_BUDGETS = {
  income: 120000,
  total: 78000,
  food: 9000,
  groceries: 8000,
  transport: 4500,
  housing: 30000,
  shopping: 6000,
  health: 3500,
  fun: 4000,
  bills: 5000,
  other: 3000,
};

/* v3 starts empty (no sample expenses) and carries the first-run survey. */
const KEY = 'moneymind.v3';

/* ---------- dates ---------- */

const pad2 = (n) => String(n).padStart(2, '0');

export const isoOf = (d) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

export const todayISO = () => isoOf(new Date());

export const currentMonth = () => todayISO().slice(0, 7);

export const monthKeyOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;

export function shiftMonthKey(key, delta) {
  const [y, m] = key.split('-').map(Number);
  return monthKeyOf(new Date(y, m - 1 + delta, 1));
}

export function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function monthShort(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short' });
}

export function fmtDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
  });
}

export function daysInMonth(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

/* ---------- formatting ---------- */

/* Indian digit grouping (₹1,20,000) comes from the en-IN locale. */
const moneyFmt = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const wholeFmt = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export const currency = (n) => moneyFmt.format(Number(n) || 0);
export const money = (n) => wholeFmt.format(Number(n) || 0);

export function pct(part, whole) {
  if (!whole) return 0;
  return Math.round((part / whole) * 100);
}

export const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

const uid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/* ---------- first-run survey budgets ---------- */

/* Rough monthly take-home for each answer band. */
const INCOME_BY_BAND = {
  'under-15k': 12000,
  '15k-30k': 22000,
  '30k-60k': 45000,
  '60k-1l': 80000,
  'above-1l': 140000,
};

/* Share of income a persona usually spends, and how it splits by category. */
const SPEND_RATIO = { student: 0.75, salaried: 0.65, self: 0.65, home: 0.7 };
const ALLOCATION = {
  student: { housing: 30, food: 18, groceries: 10, transport: 10, shopping: 8, fun: 9, health: 4, bills: 7, other: 4 },
  salaried: { housing: 34, food: 13, groceries: 10, transport: 8, shopping: 8, fun: 6, health: 5, bills: 11, other: 5 },
  self: { housing: 30, food: 12, groceries: 9, transport: 9, shopping: 7, fun: 6, health: 6, bills: 13, other: 8 },
  home: { housing: 28, food: 14, groceries: 19, transport: 6, shopping: 6, fun: 5, health: 8, bills: 10, other: 4 },
};

export function budgetsFromSurvey(answers = {}) {
  const income = INCOME_BY_BAND[answers.income] || 45000;
  const persona = ALLOCATION[answers.persona] ? answers.persona : 'salaried';
  const total = Math.round((income * (SPEND_RATIO[persona] || 0.65)) / 500) * 500;

  const weights = { ...ALLOCATION[persona] };
  if (CAT_BY_ID[answers.worry]) weights[answers.worry] *= 1.15;
  const sum = Object.values(weights).reduce((s, w) => s + w, 0);

  const budgets = { income, total };
  CATEGORIES.forEach((c) => {
    budgets[c.id] = Math.max(200, Math.round((total * (weights[c.id] / sum)) / 100) * 100);
  });
  return budgets;
}

/* ---------- storage ---------- */

function emptyState() {
  return { expenses: [], budgets: { ...DEFAULT_BUDGETS }, onboarded: false, profile: null };
}

function normalize(raw) {
  if (!raw || typeof raw !== 'object') return emptyState();
  const expenses = Array.isArray(raw.expenses)
    ? raw.expenses
        .filter((e) => e && e.title && e.date && Number.isFinite(Number(e.amount)))
        .map((e) => ({
          id: e.id || uid(),
          title: String(e.title).slice(0, 60),
          category: CAT_BY_ID[e.category] ? e.category : 'other',
          amount: Math.max(0, Number(e.amount)),
          date: String(e.date).slice(0, 10),
          note: e.note ? String(e.note).slice(0, 80) : '',
        }))
    : [];
  return {
    expenses,
    budgets: { ...DEFAULT_BUDGETS, ...(raw.budgets || {}) },
    onboarded: raw.onboarded === true,
    profile: raw.profile && typeof raw.profile === 'object' ? raw.profile : null,
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch {
    /* start fresh if storage is unreadable */
  }
  const fresh = emptyState();
  try {
    localStorage.setItem(KEY, JSON.stringify(fresh));
  } catch {
    /* ignore private-mode quota errors */
  }
  return fresh;
}

export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

export { emptyState };

/* ---------- aggregation ---------- */

export function summarize(data, month) {
  const all = data.expenses;
  const list = all
    .filter((e) => e.date.startsWith(month))
    .sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));

  const total = list.reduce((s, e) => s + e.amount, 0);
  const days = daysInMonth(month);
  const thisMonth = currentMonth();
  const isCurrent = month === thisMonth;
  const elapsed = isCurrent ? Number(todayISO().slice(8)) : month < thisMonth ? days : 0;

  const byCat = CATEGORIES.map((c) => ({
    ...c,
    value: list.reduce((s, e) => (e.category === c.id ? s + e.amount : s), 0),
    count: list.filter((e) => e.category === c.id).length,
  })).sort((a, b) => b.value - a.value);

  const daily = Array(days).fill(0);
  list.forEach((e) => {
    const d = Number(e.date.slice(8, 10));
    if (d >= 1 && d <= days) daily[d - 1] += e.amount;
  });

  const budget = data.budgets;
  const prevTotal = all
    .filter((e) => e.date.startsWith(shiftMonthKey(month, -1)))
    .reduce((s, e) => s + e.amount, 0);

  return {
    list,
    total,
    days,
    elapsed,
    isCurrent,
    byCat,
    daily,
    budget,
    budgetTotal: Number(budget.total) || 0,
    prevTotal,
  };
}

export function monthlyTotals(data, month, count) {
  const out = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const key = shiftMonthKey(month, -i);
    const total = data.expenses
      .filter((e) => e.date.startsWith(key))
      .reduce((s, e) => s + e.amount, 0);
    out.push({ key, total });
  }
  return out;
}
