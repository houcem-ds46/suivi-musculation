/* Graphiques SVG faits main : barres, barres horizontales, courbes, barres empilées.
 * Toutes les barres ont la même couleur (accent) ; seul l'empilement des tags utilise
 * une couleur par catégorie. Infobulles : attribut data-tip, géré par app.js. */
(function (root) {
  'use strict';
  const DAY = 864e5;
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EMPTY = '<div class="empty">Aucune donnée sur cette période.</div>';

  function niceTicks(max, n) {
    if (!(max > 0)) return [0];
    const raw = max / n, p = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw);
    const out = []; for (let v = 0; v <= max + 1e-9; v += st) out.push(+v.toFixed(2)); return out;
  }

  /** Barres verticales. items: [{label, v, tip}] */
  function bar(items, o = {}) {
    if (!items.length) return EMPTY;
    const W = o.w || 720, H = o.h || 220, L = 34, B = 24, T = 14;
    const max = o.yMax || Math.max(1, ...items.map(i => i.v), o.ref || 0) * 1.12;
    const n = items.length, bw = (W - L) / n, gap = Math.max(1.5, Math.min(bw * 0.28, 10));
    const y = v => T + (H - T - B) * (1 - v / max);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img">`;
    niceTicks(max, 4).forEach(v => s += `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`);
    const every = o.labelEvery || Math.max(1, Math.ceil(n / (W / 55)));
    items.forEach((it, i) => {
      const x = L + i * bw + gap / 2, w = Math.max(1, bw - gap), h = Math.max(0, y(0) - y(it.v)), r = Math.min(4, w / 2, h);
      if (it.v > 0) s += `<path d="M${x},${y(0)} v${-(h - r)} q0,${-r} ${r},${-r} h${w - 2 * r} q${r},0 ${r},${r} v${h - r} z" fill="var(--accent)"/>`;
      if (o.valueLabels && n <= 16) s += `<text x="${x + w / 2}" y="${y(it.v) - 5}" text-anchor="middle" class="strong">${it.v}</text>`;
      if (i % every === 0) s += `<text x="${x + w / 2}" y="${H - 6}" text-anchor="middle">${esc(it.label)}</text>`;
      s += `<rect class="hit" x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}" data-tip="${esc(it.tip || it.label + ' : ' + it.v)}"/>`;
    });
    s += `<line x1="${L}" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="var(--text-secondary)" stroke-opacity=".5"/>`;
    if (o.ref != null) s += `<line x1="${L}" x2="${W}" y1="${y(o.ref)}" y2="${y(o.ref)}" stroke="var(--text-primary)" stroke-dasharray="5 4" stroke-width="1.5"/><text x="${W}" y="${y(o.ref) - 5}" text-anchor="end" class="strong">${esc(o.refLabel || '')}</text>`;
    return s + '</svg>';
  }

  /** Courbe : points + tendance (moyenne glissante). pts: [{x (timestamp), v, tip}] */
  function line(pts, o = {}) {
    if (!pts.length) return EMPTY;
    const W = o.w || 720, H = o.h || 240, L = 46, B = 24, T = 12, Rr = 10;
    const xs = pts.map(p => p.x); let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x1 - x0 < 14 * DAY) { x0 -= 7 * DAY; x1 += 7 * DAY; }
    const vs = pts.map(p => p.v); let vmin = o.yMin != null ? o.yMin : Math.min(...vs), vmax = Math.max(...vs);
    if (o.yMin == null) { const pad = (vmax - vmin) * 0.08 || vmax * 0.1 || 1; vmin -= pad; vmax += pad; } else vmax = vmax + ((vmax - vmin) * 0.06 || 0.5);
    const x = t => L + (W - L - Rr) * (t - x0) / (x1 - x0), y = v => T + (H - T - B) * (1 - (v - vmin) / ((vmax - vmin) || 1));
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img">`;
    const step = niceTicks(vmax - vmin, 4)[1] || 1;
    for (let v = Math.ceil(vmin / step) * step; v <= vmax; v += step) s += `<line x1="${L}" x2="${W - Rr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${o.fmt ? o.fmt(v) : Math.round(v)}</text>`;
    const span = (x1 - x0) / DAY, months = span < 130 ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : span < 800 ? [0, 3, 6, 9] : [0, 6];
    const pxPerLabel = (W - L - Rr) / ((span / 30.4) / (12 / months.length)); const every = pxPerLabel < 50 ? 2 : 1; let k = 0;
    for (let yy = new Date(x0).getUTCFullYear(); yy <= new Date(x1).getUTCFullYear(); yy++) for (const mm of months) {
      const t = Date.UTC(yy, mm, 1);
      if (t >= x0 && t <= x1) { if (k++ % every === 0) s += `<text x="${x(t)}" y="${H - 6}" text-anchor="middle">${MOIS[mm]} ${String(yy).slice(2)}</text>`; s += `<line x1="${x(t)}" x2="${x(t)}" y1="${H - B}" y2="${H - B + 4}" stroke="var(--text-secondary)"/>`; }
    }
    s += `<line x1="${L}" x2="${W - Rr}" y1="${H - B}" y2="${H - B}" stroke="var(--text-secondary)" stroke-opacity=".5"/>`;
    if (o.trend && pts.length > 2) s += `<path d="${o.trend.map((p, i) => (i ? 'L' : 'M') + x(p.x) + ',' + y(p.v)).join('')}" fill="none" stroke="var(--accent)" stroke-width="2"/>`;
    pts.forEach(p => s += `<circle cx="${x(p.x)}" cy="${y(p.v)}" r="${o.trend ? 2.8 : 3.5}" fill="${o.trend ? 'var(--accent-soft)' : 'var(--accent)'}" stroke="var(--surface-1)" stroke-width="1"/><circle class="hit" cx="${x(p.x)}" cy="${y(p.v)}" r="8" data-tip="${esc(p.tip)}"/>`);
    return s + '</svg>';
  }

  /** Barres horizontales. rows: [{label, v, tip}] */
  function hbar(rows, o = {}) {
    if (!rows.length) return EMPTY;
    const W = o.w || 720, rowH = 30, H = rows.length * rowH + 22, L = 112, Rr = 48;
    const max = o.max || Math.max(1, ...rows.map(r => r.v || 0));
    const x = v => L + (W - L - Rr) * v / max;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img">`;
    rows.forEach((r, i) => {
      const yy = i * rowH + 6, w = Math.max(0, x(r.v || 0) - L);
      s += `<text x="${L - 8}" y="${yy + 14}" text-anchor="end" class="ink">${esc(r.label)}</text>`;
      if (r.v) s += `<path d="M${L},${yy} h${Math.max(0, w - 4)} q4,0 4,4 v10 q0,4 -4,4 h${-Math.max(0, w - 4)} z" fill="var(--accent)"/>`;
      s += `<text x="${x(r.v || 0) + 6}" y="${yy + 14}" class="strong">${r.v == null ? '—' : (o.fmt ? o.fmt(r.v) : r.v)}</text>`;
      s += `<rect class="hit" x="0" y="${yy - 4}" width="${W}" height="${rowH}" data-tip="${esc(r.tip || r.label)}"/>`;
    });
    if (o.ref != null) s += `<line x1="${x(o.ref)}" x2="${x(o.ref)}" y1="0" y2="${H - 18}" stroke="var(--text-primary)" stroke-dasharray="4 3"/><text x="${x(o.ref)}" y="${H - 4}" text-anchor="middle" class="ink">${esc(o.refLabel || '')}</text>`;
    return s + '</svg>';
  }

  /** Barres empilées. rows: [[label, {cat: n}]], cats: [{key, color}] */
  function stack(rows, cats, o = {}) {
    if (!rows.length) return EMPTY;
    const W = o.w || 720, H = o.h || 240, L = 34, B = 24, T = 10;
    const tot = r => cats.reduce((a, c) => a + (r[c.key] || 0), 0);
    const max = Math.max(1, ...rows.map(([, r]) => tot(r))) * 1.1;
    const bw = (W - L) / rows.length, gap = Math.min(bw * 0.3, 14), y = v => T + (H - T - B) * (1 - v / max);
    const every = Math.max(1, Math.ceil(rows.length / (W / 55)));
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img">`;
    niceTicks(max, 4).forEach(v => s += `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`);
    rows.forEach(([k, r], i) => {
      let acc = 0; const x = L + i * bw + gap / 2, w = bw - gap, t = tot(r);
      cats.forEach(c => { const v = r[c.key] || 0; if (!v) return; const y1 = y(acc + v), h = y(acc) - y1; s += `<rect x="${x}" y="${y1}" width="${w}" height="${Math.max(0, h - 2)}" fill="${c.color}" ${acc + v === t ? 'rx="3"' : ''}/>`; acc += v; });
      if (i % every === 0) s += `<text x="${x + w / 2}" y="${H - 6}" text-anchor="middle">${esc(k)}</text>`;
      s += `<rect class="hit" x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}" data-tip="${esc(k + '\n' + cats.filter(c => r[c.key]).map(c => c.key + ' : ' + r[c.key]).join('\n'))}"/>`;
    });
    return s + `<line x1="${L}" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="var(--text-secondary)" stroke-opacity=".5"/></svg>`;
  }

  root.Charts = { bar, line, hbar, stack, niceTicks, esc, EMPTY, MOIS };
})(typeof window !== 'undefined' ? window : globalThis);
