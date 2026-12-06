/* Small hand-rolled SVG charts — no chart library needed */

import { esc, money } from './data.js';

export function donutChart(segments, total, centerLabel, caption) {
  const size = 220;
  const c = size / 2;
  const r = 84;
  const width = 24;
  const circ = 2 * Math.PI * r;

  if (!total) {
    return `<svg viewBox="0 0 ${size} ${size}" class="donut" role="img" aria-label="No spending yet">
      <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="#1f2d27" stroke-width="${width}" />
      <text x="${c}" y="${c - 2}" text-anchor="middle" class="donut-total">${money(0)}</text>
      <text x="${c}" y="${c + 20}" text-anchor="middle" class="donut-cap">${esc(caption)}</text>
    </svg>`;
  }

  let offset = 0;
  const arcs = segments
    .map((s) => {
      const len = (s.value / total) * circ;
      const arc = `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${s.color}"
        stroke-width="${width}" stroke-dasharray="${Math.max(len - 2.5, 0.5)} ${circ}"
        stroke-dashoffset="${-offset}" transform="rotate(-90 ${c} ${c})" />`;
      offset += len;
      return arc;
    })
    .join('');

  return `<svg viewBox="0 0 ${size} ${size}" class="donut" role="img" aria-label="Spending by category">
    <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="#1f2d27" stroke-width="${width}" />
    ${arcs}
    <text x="${c}" y="${c - 2}" text-anchor="middle" class="donut-total">${esc(centerLabel)}</text>
    <text x="${c}" y="${c + 20}" text-anchor="middle" class="donut-cap">${esc(caption)}</text>
  </svg>`;
}

export function barChart(items, opts = {}) {
  const W = 720;
  const H = opts.height || 230;
  const padX = 8;
  const padT = 16;
  const padB = opts.showLabels === false ? 10 : 28;
  const values = items.map((i) => i.value || 0);
  const max = Math.max(...values, 1) * 1.12;

  if (!items.length) return '<p class="chart-empty">Nothing to show yet.</p>';

  const slot = (W - padX * 2) / items.length;
  const bw = Math.max(5, Math.min(30, slot * 0.58));

  const grid = [0.25, 0.5, 0.75]
    .map((f) => {
      const y = padT + (H - padT - padB) * f;
      return `<line x1="${padX}" y1="${y}" x2="${W - padX}" y2="${y}" class="axis-line" />`;
    })
    .join('');

  const bars = items
    .map((it, i) => {
      const x = padX + slot * i + (slot - bw) / 2;
      const innerH = H - padT - padB;
      const h = it.future ? 0 : Math.max(it.value > 0 ? 3 : 0, (it.value / max) * innerH);
      const y = H - padB - h;
      const title = `${it.label}: ${opts.format ? opts.format(it.value) : it.value}`;
      const bar = it.future
        ? `<rect x="${x}" y="${padT}" width="${bw}" height="${innerH}" rx="4" class="bar-track" />`
        : `<rect x="${x}" y="${y}" width="${bw}" height="${h}" rx="4" fill="${it.color || '#5fd7ac'}" class="bar">
             <title>${esc(title)}</title>
           </rect>`;
      const label =
        it.label && opts.showLabels !== false
          ? `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" class="axis-label">${esc(it.label)}</text>`
          : '';
      return bar + label;
    })
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(opts.aria || 'Bar chart')}">
    ${grid}<g>${bars}</g>
  </svg>`;
}

export function lineChart(points, opts = {}) {
  const W = 720;
  const H = 250;
  const pad = { l: 12, r: 12, t: 20, b: 28 };
  const days = opts.days || 30;
  const budget = opts.budget || 0;

  if (!points.length) return '<p class="chart-empty">No spending recorded for this month.</p>';

  const maxY = Math.max(budget, ...points.map((p) => p.y), 1) * 1.1;
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const X = (day) => pad.l + (Math.min(day, days) / days) * innerW;
  const Y = (v) => pad.t + innerH - (v / maxY) * innerH;

  let path = '';
  points.forEach((p, i) => {
    path += `${i === 0 ? 'M' : 'L'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)} `;
  });

  const lastX = X(points[points.length - 1].x);
  const area = `${path}L${lastX.toFixed(1)},${H - pad.b} L${X(points[0].x).toFixed(1)},${H - pad.b} Z`;

  const budgetLine = budget
    ? `<line x1="${pad.l}" y1="${Y(budget)}" x2="${W - pad.r}" y2="${Y(budget)}" class="budget-line" />
       <text x="${W - pad.r}" y="${Y(budget) - 8}" text-anchor="end" class="budget-label">Budget ${esc(opts.budgetLabel || '')}</text>`
    : '';

  const ticks = [];
  for (let d = 1; d <= days; d += 1) {
    if (d === 1 || d === days || d % 7 === 0) {
      ticks.push(
        `<text x="${X(d)}" y="${H - 8}" text-anchor="${d === days ? 'end' : 'middle'}" class="axis-label">${d}</text>`,
      );
    }
  }

  const dots = points
    .filter((p) => p.x === points[points.length - 1].x)
    .map((p) => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="4.5" fill="#5fd7ac" />`)
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="chart line" role="img" aria-label="Cumulative spending against budget">
    <defs>
      <linearGradient id="lineFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#5fd7ac" stop-opacity="0.3" />
        <stop offset="100%" stop-color="#5fd7ac" stop-opacity="0.02" />
      </linearGradient>
    </defs>
    ${[0.25, 0.5, 0.75].map((f) => `<line x1="${pad.l}" y1="${pad.t + innerH * f}" x2="${W - pad.r}" y2="${pad.t + innerH * f}" class="axis-line" />`).join('')}
    <path d="${area}" fill="url(#lineFill)" />
    <path d="${path}" fill="none" stroke="#5fd7ac" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
    ${budgetLine}
    ${dots}
    ${ticks.join('')}
  </svg>`;
}
