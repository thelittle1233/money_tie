/* Money Mind — views, interactions and insight copy */

import {
  CATEGORIES,
  CAT_BY_ID,
  currency,
  money,
  esc,
  fmtDate,
  monthLabel,
  monthShort,
  currentMonth,
  shiftMonthKey,
  todayISO,
  summarize,
  monthlyTotals,
  loadState,
  saveState,
  budgetsFromSurvey,
} from './data.js';
import { donutChart, barChart, lineChart } from './charts.js';

const $ = (s) => document.querySelector(s);

const PAGES = {
  overview: { eyebrow: 'Overview', title: 'Your money at a glance' },
  expenses: { eyebrow: 'Expenses', title: 'Every transaction' },
  budgets: { eyebrow: 'Budgets', title: 'Give every rupee a job' },
  insights: { eyebrow: 'Insights', title: 'What your spending says' },
};

const state = {
  view: 'overview',
  month: currentMonth(),
  filters: { q: '', cat: 'all' },
  data: loadState(),
};

/* ---------- small pieces ---------- */

function kpi(label, value, note, opts = {}) {
  const tone = opts.tone ? ` ${opts.tone}` : '';
  return `<div class="kpi">
    <p class="kpi-label">${esc(label)}</p>
    <p class="kpi-value${opts.small ? ' sm' : ''}">${esc(value)}</p>
    <p class="kpi-note${tone}">${note}</p>
  </div>`;
}

function card(content, opts = {}) {
  const head = opts.title
    ? `<div class="card-head">
        <div>
          <h2 class="card-title">${esc(opts.title)}</h2>
          ${opts.sub ? `<p class="card-sub">${esc(opts.sub)}</p>` : ''}
        </div>
        ${opts.action || ''}
      </div>`
    : '';
  return `<section class="card${opts.className ? ` ${opts.className}` : ''}">${head}${content}</section>`;
}

function emptyState(title, body) {
  return `<div class="card empty">
    <span class="empty-mark">◔</span>
    <h2>${esc(title)}</h2>
    <p>${esc(body)}</p>
    <button class="btn primary" data-add>Add your first expense</button>
  </div>`;
}

function progressRow(cat, spent, limit) {
  const ratio = limit > 0 ? spent / limit : 0;
  const over = spent > limit && limit > 0;
  const width = Math.min(100, Math.round(ratio * 100));
  const color = over ? '#ff7f66' : ratio > 0.85 ? '#eab54f' : cat.color;
  const left = limit - spent;
  const meta = limit > 0
    ? over
      ? `<span class="over">${currency(-left)} over</span>`
      : `<span class="muted">${currency(left)} left</span>`
    : '<span class="muted">No budget set</span>';
  return `<div class="budget-row">
    <div class="budget-top">
      <span class="budget-name"><i class="cat-dot" style="--c:${cat.color}"></i>${esc(cat.name)}</span>
      <span class="budget-nums">${currency(spent)}${limit > 0 ? ` <span class="of">/ ${money(limit)}</span>` : ''}</span>
    </div>
    <div class="track"><span class="fill" style="width:${limit > 0 ? width : 0}%;background:${color}"></span></div>
    <div class="budget-meta"><span class="muted">${limit > 0 ? `${Math.round(ratio * 100)}% used` : '—'}</span>${meta}</div>
  </div>`;
}

function txRows(list) {
  return list
    .map((e) => {
      const cat = CAT_BY_ID[e.category] || CAT_BY_ID.other;
      return `<tr>
        <td class="tx-title">
          <i class="cat-dot" style="--c:${cat.color}"></i>
          <div class="tx-text"><strong>${esc(e.title)}</strong>${e.note ? `<span class="tx-note">${esc(e.note)}</span>` : ''}</div>
        </td>
        <td class="cat-cell"><span class="chip" style="--c:${cat.color}">${esc(cat.name)}</span></td>
        <td class="date muted">${esc(fmtDate(e.date))}</td>
        <td class="num">${currency(e.amount)}</td>
        <td class="row-actions">
          <button class="icon-btn" data-edit="${e.id}" aria-label="Edit ${esc(e.title)}" title="Edit">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16v4zM15 5l4 4" /></svg>
          </button>
          <button class="icon-btn danger" data-del="${e.id}" aria-label="Delete ${esc(e.title)}" title="Delete">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2M7 7l1 12h8l1-12" /></svg>
          </button>
        </td>
      </tr>`;
    })
    .join('');
}

function txTable(list, limit) {
  const rows = limit ? list.slice(0, limit) : list;
  if (!rows.length) return '<p class="chart-empty">No expenses here yet.</p>';
  return `<div class="table-wrap">
    <table class="tx-table">
      <thead><tr><th>Expense</th><th>Category</th><th>Date</th><th class="num">Amount</th><th></th></tr></thead>
      <tbody>${txRows(rows)}</tbody>
    </table>
  </div>`;
}

function dailyItems(stats) {
  const lastActive = stats.isCurrent ? stats.elapsed : stats.days;
  return stats.daily.map((value, i) => {
    const day = i + 1;
    return {
      label: day === 1 || day % 5 === 0 || day === stats.days ? String(day) : '',
      value,
      future: day > lastActive,
      color: day === lastActive ? '#ff8a70' : '#5fd7ac',
    };
  });
}

/* ---------- views ---------- */

function overviewView(stats) {
  if (!stats.list.length) {
    const body = stats.budgetTotal
      ? `Your ${money(stats.budgetTotal)} monthly budget is ready. Add your first expense and Money Mind starts painting the picture.`
      : 'Add your first expense and Money Mind starts painting the picture.';
    return emptyState('A clean slate', body);
  }

  const { total, budgetTotal, elapsed, days, byCat, list, isCurrent } = stats;
  const top = byCat[0];
  const left = budgetTotal - total;
  const perDay = elapsed ? total / elapsed : 0;
  const budgetPerDay = days ? budgetTotal / days : 0;
  const activeCats = byCat.filter((c) => c.value > 0);
  const daysLeft = isCurrent ? Math.max(0, days - elapsed) : 0;

  const kpis = `<div class="kpi-grid">
    ${kpi('Spent this month', money(total), budgetTotal ? `${Math.round((total / budgetTotal) * 100)}% of ${money(budgetTotal)} budget` : 'No budget set', {
      tone: budgetTotal && total > budgetTotal ? 'bad' : 'good',
    })}
    ${kpi(left >= 0 ? 'Left to spend' : 'Over budget', money(Math.abs(left)), left >= 0 ? (isCurrent ? `${daysLeft} days to go` : 'Month closed') : 'Trim a category to recover', {
      tone: left >= 0 ? 'good' : 'bad',
    })}
    ${kpi('Daily average', currency(perDay), `Budget pace is ${currency(budgetPerDay)}/day`, {
      tone: perDay > budgetPerDay ? 'bad' : 'good',
    })}
    ${kpi('Top category', top.name, `${money(top.value)} · ${Math.round((top.value / total) * 100)}% of spend`, { small: true })}
  </div>`;

  const donut = donutChart(
    activeCats,
    total,
    money(total),
    'total spend',
  );

  const legend = activeCats
    .map(
      (c) => `<li class="legend-row">
        <i class="cat-dot" style="--c:${c.color}"></i>
        <span class="legend-name">${esc(c.name)}</span>
        <span class="legend-val">${currency(c.value)}</span>
        <span class="legend-pct">${Math.round((c.value / total) * 100)}%</span>
      </li>`,
    )
    .join('');

  const trend = barChart(dailyItems(stats), {
    height: 230,
    format: currency,
    aria: 'Daily spending this month',
  });

  const topBudgets = byCat
    .filter((c) => (stats.budget[c.id] || 0) > 0)
    .slice(0, 5)
    .map((c) => progressRow(c, c.value, Number(stats.budget[c.id]) || 0))
    .join('');

  return `${kpis}
  <div class="split">
    ${card(
      `<div class="donut-layout">
        <div class="donut-wrap">${donut}</div>
        <ul class="legend">${legend}</ul>
      </div>`,
      { title: 'Where it went', sub: `${activeCats.length} categories this month` },
    )}
    ${card(trend, { title: 'Daily rhythm', sub: 'Spend by day of month' })}
  </div>
  <div class="split">
    ${card(topBudgets, { title: 'Budget health', sub: 'Top categories against their limits' })}
    ${card(
      `${txTable(list, 6)}
      <button class="link-btn" data-goto="expenses">See all ${list.length} expenses →</button>`,
      { title: 'Recent expenses', sub: 'Latest first' },
    )}
  </div>`;
}

function expensesView(stats) {
  const q = state.filters.q.trim().toLowerCase();
  const cat = state.filters.cat;
  const filtered = stats.list.filter((e) => {
    const matchQ = !q || e.title.toLowerCase().includes(q) || (e.note || '').toLowerCase().includes(q);
    const matchCat = cat === 'all' || e.category === cat;
    return matchQ && matchCat;
  });
  const filteredTotal = filtered.reduce((s, e) => s + e.amount, 0);

  const options = CATEGORIES.map(
    (c) => `<option value="${c.id}"${cat === c.id ? ' selected' : ''}>${esc(c.name)}</option>`,
  ).join('');

  const filters = `<div class="filters">
    <label class="search">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>
      <input id="search" type="search" placeholder="Search expenses or notes" value="${esc(state.filters.q)}" />
    </label>
    <select id="catFilter" aria-label="Filter by category">
      <option value="all">All categories</option>${options}
    </select>
    ${filtered.length !== stats.list.length ? `<button class="btn ghost small" data-clear-filters>Clear</button>` : ''}
  </div>
  <p class="summary-line">${filtered.length} ${filtered.length === 1 ? 'expense' : 'expenses'} · <strong>${currency(filteredTotal)}</strong> total</p>`;

  return card(`${filters}${txTable(filtered)}`, {
    title: `Expenses in ${monthLabel(state.month)}`,
    sub: `${stats.list.length} recorded`,
  });
}

function budgetsView(stats) {
  const b = stats.budget;
  const catBudgetSum = CATEGORIES.reduce((s, c) => s + (Number(b[c.id]) || 0), 0);
  const unallocated = (Number(b.total) || 0) - catBudgetSum;

  const allocNote =
    unallocated >= 0
      ? `<span class="good">${currency(unallocated)} of your budget is unassigned</span>`
      : `<span class="bad">Categories are ${currency(-unallocated)} over your total budget</span>`;

  const header = `<div class="budget-summary">
    <label class="field compact">
      <span>Monthly income</span>
      <div class="money-input"><span>₹</span><input type="number" min="0" step="1000" data-income value="${Number(b.income) || 0}" /></div>
    </label>
    <label class="field compact">
      <span>Total budget</span>
      <div class="money-input"><span>₹</span><input type="number" min="0" step="1000" data-budget="total" value="${Number(b.total) || 0}" /></div>
    </label>
    <p class="alloc-note">${allocNote}</p>
  </div>`;

  const rows = stats.byCat
    .map((c) => {
      const limit = Number(b[c.id]) || 0;
      const ratio = limit > 0 ? Math.min(1, c.value / limit) : 0;
      const over = limit > 0 && c.value > limit;
      const color = over ? '#ff7f66' : ratio > 0.85 ? '#eab54f' : c.color;
      return `<div class="budget-item">
        <div class="budget-item-head">
          <span class="budget-name"><i class="cat-dot" style="--c:${c.color}"></i>${esc(c.name)}</span>
          <div class="money-input small"><span>₹</span><input type="number" min="0" step="500" data-budget="${c.id}" value="${limit}" aria-label="${esc(c.name)} budget" /></div>
        </div>
        <div class="track"><span class="fill" style="width:${ratio * 100}%;background:${color}"></span></div>
        <div class="budget-meta">
          <span>${currency(c.value)} spent${limit > 0 ? ` of ${money(limit)}` : ''}</span>
          <span class="${over ? 'over' : 'muted'}">${limit > 0 ? (over ? `${currency(c.value - limit)} over` : `${currency(limit - c.value)} left`) : 'No budget'}</span>
        </div>
      </div>`;
    })
    .join('');

  return `${card(header, { title: 'This month’s plan', sub: `Budgets apply to ${monthLabel(state.month)}` })}
  ${card(`<div class="budget-grid">${rows}</div>`, { title: 'Category budgets', sub: 'Type a new limit — it saves as you go' })}`;
}

function buildInsights(stats) {
  const out = [];
  const { total, budgetTotal, elapsed, days, isCurrent, byCat, list } = stats;
  if (!list.length) return out;

  const catsWithSpend = byCat.filter((c) => c.value > 0);
  const top = catsWithSpend[0];

  if (isCurrent && elapsed > 0 && budgetTotal > 0) {
    const paceTarget = budgetTotal * (elapsed / days);
    const diff = paceTarget - total;
    out.push({
      tone: diff >= 0 ? 'good' : 'bad',
      kicker: diff >= 0 ? 'Under pace' : 'Over pace',
      title:
        diff >= 0
          ? `You’re ${currency(diff)} below pace`
          : `You’re ${currency(-diff)} above pace`,
      body: `By day ${elapsed} of ${days}, an even spend would be ${currency(paceTarget)}. You’ve spent ${currency(total)}.`,
    });
  }

  if (budgetTotal > 0 && elapsed > 0) {
    const projection = (total / elapsed) * days;
    const over = projection - budgetTotal;
    out.push({
      tone: over <= 0 ? 'good' : 'warn',
      kicker: 'Month-end forecast',
      title:
        over <= 0
          ? `On track to finish ${currency(-over)} under budget`
          : `On track to finish ${currency(over)} over budget`,
      body: `At ${currency(total / elapsed)} a day, ${monthLabel(state.month)} lands near ${currency(projection)} against a ${currency(budgetTotal)} budget.`,
    });
  }

  if (top) {
    const share = Math.round((top.value / total) * 100);
    const limit = Number(stats.budget[top.id]) || 0;
    const detail =
      limit > 0
        ? top.value > limit
          ? `That’s ${currency(top.value - limit)} past its ${money(limit)} limit.`
          : `${currency(limit - top.value)} remains in its ${money(limit)} limit.`
        : 'It has no budget limit yet.';
    out.push({
      tone: 'neutral',
      kicker: 'Biggest category',
      title: `${top.name} takes ${share}% of your spending`,
      body: `${money(top.value)} across ${top.count} ${top.count === 1 ? 'purchase' : 'purchases'} this month. ${detail}`,
    });
  }

  const biggest = [...list].sort((a, b) => b.amount - a.amount)[0];
  if (biggest) {
    out.push({
      tone: 'neutral',
      kicker: 'Largest single expense',
      title: `${esc(biggest.title)} — ${currency(biggest.amount)}`,
      body: `${fmtDate(biggest.date)} · ${CAT_BY_ID[biggest.category]?.name || 'Other'}. It alone is ${Math.round((biggest.amount / total) * 100)}% of the month.`,
    });
  }

  const weekdayTotals = Array(7).fill(0);
  const weekdayDays = Array(7).fill(0);
  const seen = new Set();
  list.forEach((e) => {
    const [y, m, d] = e.date.split('-').map(Number);
    const wd = new Date(y, m - 1, d).getDay();
    weekdayTotals[wd] += e.amount;
    if (!seen.has(e.date + wd)) {
      seen.add(e.date + wd);
      weekdayDays[wd] += 1;
    }
  });
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  let peak = -1;
  for (let i = 0; i < 7; i += 1) {
    if (weekdayDays[i] > 0 && (peak === -1 || weekdayTotals[i] / weekdayDays[i] > weekdayTotals[peak] / weekdayDays[peak])) peak = i;
  }
  if (peak > -1 && weekdayDays[peak] >= 2) {
    const avg = weekdayTotals[peak] / weekdayDays[peak];
    out.push({
      tone: 'neutral',
      kicker: 'Weekly habit',
      title: `${names[peak]}s are your priciest day`,
      body: `You average ${currency(avg)} on ${names[peak]}s — ${Math.round((avg / (total / Math.max(elapsed, 1))) * 100 - 100)}% above your daily average.`,
    });
  }

  const small = list.filter((e) => e.amount < 500);
  if (small.length >= 3) {
    const smallTotal = small.reduce((s, e) => s + e.amount, 0);
    out.push({
      tone: 'warn',
      kicker: 'Small spends',
      title: `${small.length} purchases under ${money(500)} add up to ${currency(smallTotal)}`,
      body: `That’s ${Math.round((smallTotal / total) * 100)}% of the month in coffee-sized amounts most budgets ignore.`,
    });
  }

  const income = Number(stats.budget.income) || 0;
  if (income > 0) {
    const kept = income - total;
    const rate = Math.round((kept / income) * 100);
    out.push({
      tone: rate >= 0 ? 'good' : 'bad',
      kicker: isCurrent ? 'Savings so far' : 'Savings rate',
      title: rate >= 0 ? `You kept ${currency(kept)} of ${money(income)}` : `Spending is ${currency(-kept)} above income`,
      body: rate >= 0 ? `A ${rate}% savings rate this month.` : `You’re spending more than you earn — the first thing to bend is your top category.`,
    });
  }

  return out;
}

function insightsView(stats) {
  if (!stats.list.length) {
    return emptyState('No patterns yet', 'Insights appear once there is spending to read.');
  }

  const insights = buildInsights(stats);

  const insightMarkup = insights
    .map(
      (i) => `<article class="insight ${i.tone}">
        <p class="insight-kicker">${esc(i.kicker)}</p>
        <h3>${i.title}</h3>
        <p>${i.body}</p>
      </article>`,
    )
    .join('');

  const points = [];
  let run = 0;
  for (let d = 1; d <= Math.max(stats.elapsed, 1); d += 1) {
    run += stats.daily[d - 1] || 0;
    points.push({ x: d, y: run });
  }

  const line = lineChart(points, {
    days: stats.days,
    budget: stats.budgetTotal,
    budgetLabel: money(stats.budgetTotal),
  });

  const months = monthlyTotals(state.data, state.month, 6);
  const monthBars = barChart(
    months.map((m) => ({ label: monthShort(m.key), value: m.total, color: m.key === state.month ? '#ff8a70' : '#5fd7ac' })),
    { height: 200, format: currency, aria: 'Spending over the last six months' },
  );

  const overCats = stats.byCat.filter((c) => (Number(stats.budget[c.id]) || 0) > 0 && c.value > Number(stats.budget[c.id]));
  const focus = overCats.length
    ? `<div class="focus">
        <p class="insight-kicker">Where to look first</p>
        <p>${overCats
          .map((c) => `<strong>${esc(c.name)}</strong> is ${currency(c.value - Number(stats.budget[c.id]))} over its limit`)
          .join(' · ')}</p>
      </div>`
    : `<div class="focus">
        <p class="insight-kicker">Where to look first</p>
        <p>Nothing is over budget. Keep the pace and consider moving the leftover into savings.</p>
      </div>`;

  return `<div class="insight-grid">${insightMarkup}</div>
  ${card(
    `${line}
    <div class="legend-inline">
      <span><i class="swatch solid"></i>Spent so far</span>
      <span><i class="swatch dashed"></i>Monthly budget</span>
    </div>`,
    { title: 'Cumulative spend vs budget', sub: `Day by day through ${monthLabel(state.month)}` },
  )}
  <div class="split">
    ${card(monthBars, { title: 'Six-month trend', sub: 'Total spend per month' })}
    ${card(focus, { title: 'Take action', sub: 'A nudge, not a lecture' })}
  </div>`;
}

const VIEWS = {
  overview: overviewView,
  expenses: expensesView,
  budgets: budgetsView,
  insights: insightsView,
};

/* ---------- render ---------- */

function render() {
  const stats = summarize(state.data, state.month);
  const meta = PAGES[state.view];

  $('#monthLabel').textContent = monthLabel(state.month);
  $('#pageEyebrow').textContent = meta.eyebrow;
  $('#pageTitle').textContent = meta.title;
  document.querySelectorAll('#nav .nav-item').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === state.view);
  });

  const view = $('#view');
  view.innerHTML = VIEWS[state.view](stats);
  view.classList.remove('fade');
  void view.offsetWidth;
  view.classList.add('fade');
}

/* ---------- toast ---------- */

let toastTimer;
function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

/* ---------- modal ---------- */

const modal = $('#modal');
const form = $('#expenseForm');
let editingId = null;

$('#catSelect').innerHTML = CATEGORIES.map(
  (c) => `<option value="${c.id}">${esc(c.name)}</option>`,
).join('');

function defaultDate() {
  const today = todayISO();
  if (state.month === today.slice(0, 7)) return today;
  return `${state.month}-01`;
}

function openModal(expense) {
  editingId = expense ? expense.id : null;
  $('#modalTitle').textContent = expense ? 'Edit expense' : 'Add expense';
  $('#saveBtn').textContent = expense ? 'Save changes' : 'Add expense';
  form.reset();
  const fields = form.elements;
  fields.title.value = expense ? expense.title : '';
  fields.amount.value = expense ? expense.amount : '';
  fields.date.value = expense ? expense.date : defaultDate();
  fields.category.value = expense ? expense.category : 'food';
  fields.note.value = expense ? expense.note : '';
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  setTimeout(() => fields.title.focus(), 40);
}

function closeModal() {
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  editingId = null;
}

/* ---------- actions ---------- */

function deleteExpense(id) {
  state.data.expenses = state.data.expenses.filter((e) => e.id !== id);
  saveState(state.data);
  render();
  toast('Expense deleted');
}

function persist() {
  saveState(state.data);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const amount = Number(data.get('amount'));
  const title = String(data.get('title') || '').trim();
  if (!title || !Number.isFinite(amount) || amount <= 0) return;

  const wasEditing = Boolean(editingId);

  const payload = {
    title,
    amount: Math.round(amount * 100) / 100,
    category: CAT_BY_ID[data.get('category')] ? data.get('category') : 'other',
    date: String(data.get('date') || defaultDate()).slice(0, 10),
    note: String(data.get('note') || '').trim().slice(0, 80),
  };

  if (editingId) {
    const idx = state.data.expenses.findIndex((e) => e.id === editingId);
    if (idx > -1) state.data.expenses[idx] = { ...state.data.expenses[idx], ...payload };
  } else {
    state.data.expenses.push({
      id: crypto.randomUUID ? crypto.randomUUID() : `e${Date.now()}`,
      ...payload,
    });
  }
  persist();
  state.month = payload.date.slice(0, 7);
  closeModal();
  render();
  toast(wasEditing ? 'Expense updated' : 'Expense added');
});

$('#addBtn').addEventListener('click', () => openModal(null));

$('#nav').addEventListener('click', (event) => {
  const btn = event.target.closest('.nav-item');
  if (!btn) return;
  state.view = btn.dataset.view;
  render();
});

$('#prevMonth').addEventListener('click', () => {
  state.month = shiftMonthKey(state.month, -1);
  render();
});

$('#nextMonth').addEventListener('click', () => {
  state.month = shiftMonthKey(state.month, 1);
  render();
});

modal.addEventListener('click', (event) => {
  if (event.target.closest('[data-close]')) closeModal();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && modal.classList.contains('open')) closeModal();
});

const view = $('#view');

view.addEventListener('click', (event) => {
  const del = event.target.closest('[data-del]');
  if (del) {
    deleteExpense(del.dataset.del);
    return;
  }
  const edit = event.target.closest('[data-edit]');
  if (edit) {
    const expense = state.data.expenses.find((e) => e.id === edit.dataset.edit);
    if (expense) openModal(expense);
    return;
  }
  if (event.target.closest('[data-add]')) {
    openModal(null);
    return;
  }
  if (event.target.closest('[data-clear-filters]')) {
    state.filters = { q: '', cat: 'all' };
    render();
    return;
  }
  const goto = event.target.closest('[data-goto]');
  if (goto) {
    state.view = goto.dataset.goto;
    render();
  }
});

view.addEventListener('input', (event) => {
  if (event.target.id === 'search') {
    state.filters.q = event.target.value;
    render();
    const search = $('#search');
    if (search) {
      search.focus();
      const end = search.value.length;
      search.setSelectionRange(end, end);
    }
  }
});

view.addEventListener('change', (event) => {
  const t = event.target;
  if (t.id === 'catFilter') {
    state.filters.cat = t.value;
    render();
    return;
  }
  if (t.dataset && t.dataset.budget) {
    const key = t.dataset.budget;
    state.data.budgets[key] = Math.max(0, Number(t.value) || 0);
    persist();
    render();
    toast('Budget updated');
  }
  if (t.dataset && t.dataset.income) {
    state.data.budgets.income = Math.max(0, Number(t.value) || 0);
    persist();
    render();
    toast('Income updated');
  }
});

/* ---------- first-run survey ---------- */

const survey = $('#survey');
const surveySteps = [...document.querySelectorAll('.survey-step')];
const surveyAnswers = {};
let surveyIndex = 0;

function surveySync() {
  const step = surveySteps[surveyIndex];
  surveySteps.forEach((s, i) => s.classList.toggle('active', i === surveyIndex));
  $('#surveyProgress').textContent = `Question ${surveyIndex + 1} of ${surveySteps.length}`;
  $('#surveyFill').style.width = `${((surveyIndex + 1) / surveySteps.length) * 100}%`;
  $('#surveyBack').disabled = surveyIndex === 0;
  $('#surveyNext').disabled = !surveyAnswers[step.dataset.key];
  $('#surveyNext').textContent =
    surveyIndex === surveySteps.length - 1 ? 'Start tracking' : 'Continue';
}

function surveyFinish(useAnswers) {
  const profile = useAnswers ? { ...surveyAnswers } : null;
  if (profile) state.data.budgets = budgetsFromSurvey(profile);
  state.data.profile = profile;
  state.data.onboarded = true;
  saveState(state.data);

  survey.classList.remove('open');
  survey.hidden = true;
  survey.setAttribute('aria-hidden', 'true');
  render();
  toast(
    profile
      ? `Budget set to ${money(state.data.budgets.total)} a month`
      : 'Setup skipped — budgets stay at the defaults',
  );
}

survey.addEventListener('click', (event) => {
  const option = event.target.closest('.survey-option');
  if (!option) return;
  surveyAnswers[option.dataset.q] = option.dataset.value;
  surveySteps[surveyIndex].querySelectorAll('.survey-option').forEach((btn) => {
    const on = btn === option;
    btn.classList.toggle('selected', on);
    btn.setAttribute('aria-checked', String(on));
  });
  surveySync();
});

$('#surveyNext').addEventListener('click', () => {
  if (surveyIndex < surveySteps.length - 1) {
    surveyIndex += 1;
    surveySync();
    return;
  }
  surveyFinish(true);
});

$('#surveyBack').addEventListener('click', () => {
  if (surveyIndex > 0) {
    surveyIndex -= 1;
    surveySync();
  }
});

$('#surveySkip').addEventListener('click', () => surveyFinish(false));

render();

if (!state.data.onboarded) {
  survey.hidden = false;
  survey.classList.add('open');
  survey.setAttribute('aria-hidden', 'false');
  surveySync();
}
