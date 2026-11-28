/* SMART COLLEGE — PAEC Model College For Boys Chashma — front-end (save as public/app.js) */
'use strict';

/* ───────────── state & tiny helpers ───────────── */
const COLLEGE = 'PAEC Model College For Boys Chashma';
const S = { me: null, csrf: '', lk: { classes: [], sections: [], subjects: [], teachers: [] }, key: null, tok: 0, ff: null, alerted: 0 };
const AFTER = { fn: null };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Date().toISOString().slice(0, 10);
const fmtD = s => { if (!s) return ''; const d = new Date(s + 'T00:00:00'); return isNaN(d) ? esc(s) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
const rs = n => 'Rs ' + Number(n || 0).toLocaleString('en-US');
const day10 = s => String(s || '').slice(0, 10);
const pairs = a => a.map(x => [x, x]);
const nm = (t, id) => { const x = (S.lk[t] || []).find(r => String(r.id) === String(id)); return x ? x.name : ''; };
const opts = t => (S.lk[t] || []).map(r => [r.id, r.name]);
const BS = 'text-decoration:none;padding:8px 14px;border-radius:11px;color:#fff;font-weight:600;background:linear-gradient(120deg,var(--btn1),var(--btn2))';

let _tt;
function toast(m, bad) {
  const t = $('#toast');
  t.textContent = m;
  t.style.borderLeftColor = bad ? '#ff6b5e' : '';
  t.classList.add('show');
  clearTimeout(_tt);
  _tt = setTimeout(() => t.classList.remove('show'), bad ? 5000 : 3200);
}
const go = async fn => { try { return await fn(); } catch (e) { toast(e.message || 'Something went wrong', 1); } };

/* ───────────── API ───────────── */
async function api(p, m = 'GET', b) {
  const o = { method: m, headers: { Accept: 'application/json' }, credentials: 'same-origin' };
  if (m !== 'GET') {
    o.headers['Content-Type'] = 'application/json';
    o.headers['x-csrf-token'] = S.csrf || '';
    o.body = JSON.stringify(b || {});
  }
  let r;
  try { r = await fetch('/api' + p, o); }
  catch { throw new Error('Cannot reach the server. Check your connection.'); }
  let d = null;
  try { d = await r.json(); } catch { /* empty body */ }
  if (!r.ok) {
    const csrfBad = r.status === 403 && d && d.error === 'Invalid CSRF token';
    if ((r.status === 401 && !['/login', '/me', '/csrf'].includes(p)) || csrfBad) {
      S.me = null;
      showLogin('Session expired. Please sign in again.');
    }
    const e = new Error((d && d.error) || ('Request failed (' + r.status + ')'));
    e.status = r.status;
    throw e;
  }
  return d;
}
async function loadLookups() {
  const l = await api('/lookups');
  S.lk = { classes: l.classes || [], sections: l.sections || [], subjects: l.subjects || [], teachers: l.teachers || [] };
}

/* ───────────── sortable tables ───────────── */
const TB = {};
let _tb = 0;
function table(rows, cols, o = {}) {
  const id = 't' + (++_tb);
  TB[id] = { rows: rows.slice(), cols, o, sort: null };
  return `<div class="tw" data-tb="${id}">${tableInner(id)}</div>`;
}
function tableInner(id) {
  const T = TB[id], { cols, o } = T;
  let rows = T.rows;
  if (T.sort) {
    const c = cols[T.sort.i];
    const key = r => String(c.v(r) ?? '').replace(/<[^>]*>/g, '').trim();
    const num = /^-?[\d.]+$/;
    rows = [...rows].sort((a, b) => {
      const x = key(a), y = key(b);
      const d = num.test(x) && num.test(y) ? parseFloat(x) - parseFloat(y) : x.localeCompare(y, undefined, { numeric: true, sensitivity: 'base' });
      return d * T.sort.dir;
    });
  }
  const head = cols.map((c, i) => `<th data-i="${i}">${esc(c.h)}${T.sort && T.sort.i === i ? (T.sort.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('') + (o.actions ? '<th></th>' : '');
  const span = cols.length + (o.actions ? 1 : 0);
  const body = rows.length
    ? rows.map(r => '<tr>' + cols.map(c => {
        const v = c.v(r);
        return `<td data-label="${esc(c.h)}"${c.wrap ? ' class="wrap"' : ''}>${c.html ? v : esc(v)}</td>`;
      }).join('') + (o.actions ? `<td class="act" data-label="">${o.actions(r)}</td>` : '') + '</tr>').join('')
    : `<tr><td class="empty" colspan="${span}">No records yet.</td></tr>`;
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

/* ───────────── dialog forms ───────────── */
function showDlg(html, cls) {
  const d = $('#dlg');
  if (d.open) d.close();
  d.className = cls || '';
  d.innerHTML = html;
  d.showModal();
  return d;
}
function form(title, fields, vals, submit) {
  const d = $('#dlg');
  vals = vals || {};
  if (d.open) d.close();
  d.className = '';
  const fld = ([n, l, t = 'text', x = {}]) => {
    const v = vals[n] ?? x.def ?? '';
    let inp;
    if (t === 'select') {
      inp = `<select name="${n}" id="f_${n}">${x.noblank ? '' : '<option value="">— Select —</option>'}${(x.opts || []).map(([k, lab]) => `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(lab)}</option>`).join('')}</select>`;
    } else if (t === 'textarea') {
      inp = `<textarea name="${n}" id="f_${n}" rows="4">${esc(v)}</textarea>`;
    } else {
      inp = `<input name="${n}" id="f_${n}" type="${t}" value="${esc(t === 'password' ? '' : v)}"${t === 'password' ? ' autocomplete="new-password"' : ''}${t === 'number' ? ' min="0" step="1" inputmode="numeric"' : ''}>`;
    }
    return `<div data-f="${n}"><label for="f_${n}">${esc(l)}</label>${inp}</div>`;
  };
  d.innerHTML = `<form novalidate><h3>${esc(title)}</h3>${fields.map(fld).join('')}<div class="err" role="alert"></div>
    <div class="row" style="margin:16px 0 0;justify-content:flex-end"><button type="button" class="cancel">Cancel</button><button type="submit" class="pri">Save</button></div></form>`;
  const f = $('form', d);
  f._vals = vals;
  $('.cancel', f).onclick = () => d.close();
  f.onsubmit = async e => {
    e.preventDefault();
    const btn = $('button.pri', f), err = $('.err', f);
    err.textContent = '';
    btn.disabled = true;
    try {
      await submit(Object.fromEntries(new FormData(f)));
      d.close();
      toast('Saved');
      route();
    } catch (x) { err.textContent = x.message; }
    finally { btn.disabled = false; }
  };
  d.showModal();
  const first = $('input:not([type=hidden]),select,textarea', f);
  if (first) first.focus();
  return f;
}
// keeps the Section dropdown in sync with the chosen Class (works in dialogs and filter bars)
function linkClassSection(f) {
  const c = $('[name=class_id]', f), s = $('[name=section_id]', f);
  if (!c || !s) return;
  const blank = s.options[0] ? s.options[0].outerHTML : '<option value="">— Select —</option>';
  const fill = want => {
    const list = (S.lk.sections || []).filter(x => String(x.class_id) === c.value);
    s.innerHTML = blank + list.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
    if (want != null && list.some(x => String(x.id) === String(want))) s.value = String(want);
  };
  c.addEventListener('change', () => fill(null));
  fill(f._vals && f._vals.section_id);
}

/* ───────────── export / print helpers ───────────── */
function exportXlsx(file, sheet, aoa) {
  if (typeof XLSX === 'undefined') throw new Error('Excel library not loaded. Check your internet connection.');
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const w = Math.max(...aoa.map(r => r.length));
  ws['!cols'] = Array.from({ length: w }, () => ({ wch: 18 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, String(sheet).slice(0, 31));
  XLSX.writeFile(wb, file);
}
function printTable(title, lines, head, body) {
  printDoc(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    @page{size:A4 landscape;margin:10mm}
    body{font-family:Arial,Helvetica,sans-serif;color:#000;margin:0}
    h1{text-align:center;font-size:19px;margin:0 0 2px}
    h2{text-align:center;font-size:14px;margin:0 0 8px;letter-spacing:1px}
    .meta{display:flex;justify-content:space-between;font-size:12px;font-weight:bold;margin:3px 0}
    table{width:100%;border-collapse:collapse;font-size:10.5px;margin-top:8px}
    th,td{border:1px solid #000;text-align:left;padding:3px 5px;vertical-align:top;word-break:break-word}
    th{background:#e6e6e6}
    thead{display:table-header-group}
    tr{page-break-inside:avoid}
    .foot{display:flex;justify-content:space-between;font-size:11px;margin-top:10px}
  </style></head><body>
    <h1>${esc(COLLEGE)}</h1><h2>${esc(title)}</h2>
    ${lines.map(l => `<div class="meta"><span>${esc(l)}</span></div>`).join('')}
    <table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${body.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <div class="foot"><span>Printed: ${esc(fmtD(today()))}</span><span>Signature: ____________________</span></div>
  </body></html>`);
}

/* ───────────── shared view pieces ───────────── */
const annCards = l => l.length ? l.map(a => `<div class="card ${esc(a.priority)}"><h3>${esc(a.title)}</h3>
  <p><span class="pill">${esc(a.category)}</span> <span class="pill ${esc(a.priority)}">${esc(a.priority)}</span> <small style="color:var(--mut)">${fmtD(a.publish_at)}${a.author ? ' · ' + esc(a.author) : ''}</small></p>
  <p style="white-space:pre-wrap">${esc(a.body)}</p>${a.attachment ? `<p><a href="${esc(a.attachment)}" target="_blank" rel="noopener">Open attachment</a></p>` : ''}</div>`).join('')
  : '<div class="card empty">No announcements right now.</div>';
const blk = (t, l, fn) => `<div class="card"><h3>${t}</h3>${l.length ? l.map(x => `<p>${fn(x)}</p>`).join('') : '<p style="color:var(--mut)">Nothing upcoming.</p>'}</div>`;
const upcoming = d => `<div class="grid">
  ${blk('Upcoming exams', d.exams, e => `<b>${esc(e.name)}</b><br>${fmtD(e.date)}${e.time ? ' · ' + esc(e.time) : ''}${e.subject_id ? ' · ' + esc(nm('subjects', e.subject_id)) : ''}`)}</div>`;
const statusOpts = ['Present', 'Absent', 'Leave'];
const statCards = l => l.map(([label, v]) => `<div class="card stat"><b>${v}</b><span>${label}</span></div>`).join('');

/* ───────────── charts (pure SVG / CSS — no external library) ───────────── */
const PAL = ['var(--btn2)', 'var(--gold)', '#3a86d4', '#9457cf', '#e5564a', '#27a46c'];
const nfmt = n => Number(n || 0).toLocaleString('en-US');
const short = n => {
  n = Number(n || 0);
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (a >= 1e4) return Math.round(n / 1e3) + 'K';
  if (a >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(Math.round(n * 10) / 10);
};
const niceMax = v => { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
const lastMonths = n => {
  let y = +today().slice(0, 4), m = +today().slice(5, 7);
  const out = [];
  for (let i = 0; i < n; i++) { out.unshift(y + '-' + String(m).padStart(2, '0')); m--; if (m < 1) { m = 12; y--; } }
  return out;
};
const monLabel = k => new Date(k + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'short' });
const chartCard = (title, body, sub) => `<div class="card ch"><div class="chh"><h3>${title}</h3>${sub ? `<small>${sub}</small>` : ''}</div>${body}</div>`;
const noData = t => `<div class="empty" style="padding:26px 10px">${t || 'No data yet.'}</div>`;
const legend = (series, row) => `<ul class="lg${row ? ' lgrow' : ''}">${series.map((s, i) => `<li><i style="background:${s.c || PAL[i % PAL.length]}"></i>${esc(s.name || s.label)}</li>`).join('')}</ul>`;

function donut(items, o = {}) {
  const r = 56, C = 2 * Math.PI * r, sw = 22, tot = items.reduce((a, x) => a + x.value, 0);
  let off = 0, segs = '';
  if (!tot) segs = `<circle cx="75" cy="75" r="${r}" fill="none" style="stroke:var(--line)" stroke-width="${sw}"/>`;
  else items.forEach((x, i) => {
    if (!x.value) return;
    const len = x.value / tot * C;
    segs += `<circle class="dn" cx="75" cy="75" r="${r}" fill="none" style="stroke:${x.c || PAL[i % PAL.length]}" stroke-width="${sw}" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 75 75)"><title>${esc(x.label)}: ${nfmt(x.value)}</title></circle>`;
    off += len;
  });
  const lg = items.map((x, i) => `<li><i style="background:${x.c || PAL[i % PAL.length]}"></i>${esc(x.label)} <b>${o.money ? esc(rs(x.value)) : nfmt(x.value)}</b></li>`).join('');
  return `<div class="dn-wrap"><svg viewBox="0 0 150 150" class="dn-svg" role="img" aria-label="${esc(o.title || 'chart')}">${segs}
    <text x="75" y="${o.sub ? 74 : 81}" text-anchor="middle" class="dn-c">${esc(o.center ?? '')}</text>${o.sub ? `<text x="75" y="92" text-anchor="middle" class="dn-s">${esc(o.sub)}</text>` : ''}</svg><ul class="lg">${lg}</ul></div>`;
}

function ring(pct, label, th) {
  const r = 48, C = 2 * Math.PI * r, p = pct == null ? 0 : Math.max(0, Math.min(100, pct));
  const c = pct == null ? 'var(--mut)' : (th != null && pct < th ? 'var(--bad)' : 'var(--ok)');
  return `<div class="ringw"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${r}" fill="none" style="stroke:var(--line)" stroke-width="12"/>
    <circle class="dn" cx="60" cy="60" r="${r}" fill="none" style="stroke:${c}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(p / 100 * C).toFixed(2)} ${C.toFixed(2)}" transform="rotate(-90 60 60)"/>
    <text x="60" y="68" text-anchor="middle" class="dn-c">${pct == null ? '—' : pct + '%'}</text></svg><span>${esc(label)}</span></div>`;
}

function hbars(items, o = {}) {
  if (!items.length) return noData(o.empty);
  const mx = o.max != null ? o.max : Math.max(1, ...items.map(x => x.value));
  const col = x => x.c || (o.warn != null ? (x.value < o.warn ? 'var(--bad)' : 'var(--ok)') : PAL[0]);
  return `<div class="hb">${items.map(x => `<div class="hbr"><span class="hbl" title="${esc(x.label)}">${esc(x.label)}</span>
    <div class="hbt"><i style="width:${Math.max(2, Math.min(100, x.value / mx * 100))}%;background:${col(x)}"></i>${o.line != null ? `<u style="left:${Math.min(100, o.line / mx * 100)}%"></u>` : ''}</div>
    <b>${esc(x.txt ?? (o.fmt ? o.fmt(x.value) : x.value))}</b></div>`).join('')}</div>`;
}

function lineChart(labels, series, o = {}) {
  const W = 560, H = 220, L = 38, R = 14, T = 14, B = 28, iw = W - L - R, ih = H - T - B;
  const vals = series.flatMap(s => s.data).filter(v => v != null);
  if (!labels.length || !vals.length) return noData(o.empty || 'No data yet.');
  const mx = o.max != null ? o.max : niceMax(Math.max(...vals));
  const x = i => L + (labels.length > 1 ? i * iw / (labels.length - 1) : iw / 2);
  const y = v => T + ih - Math.min(v, mx) / mx * ih;
  const fm = o.fmt || (v => short(v));
  let g = '';
  for (let k = 0; k <= 4; k++) {
    const v = mx * k / 4, yy = y(v);
    g += `<line class="gl" x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/><text x="${L - 6}" y="${yy + 3.5}" text-anchor="end">${esc(fm(Math.round(v * 10) / 10))}</text>`;
  }
  const step = Math.ceil(labels.length / 7);
  labels.forEach((l, i) => { if (i % step === 0) g += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(l)}</text>`; });
  if (o.line != null) g += `<line class="th" x1="${L}" x2="${W - R}" y1="${y(o.line)}" y2="${y(o.line)}"/><text x="${W - R}" y="${y(o.line) - 4}" text-anchor="end" style="fill:var(--bad)">${esc(o.lineLabel || 'Required')}</text>`;
  series.forEach((s, si) => {
    const c = s.c || PAL[si % PAL.length];
    let d = '', area = '', run = [];
    const flush = () => {
      if (run.length) {
        d += run.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ') + ' ';
        if (o.area && run.length > 1) area += 'M' + run[0][0].toFixed(1) + ' ' + (T + ih) + ' ' + run.map(p => 'L' + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ') + ' L' + run[run.length - 1][0].toFixed(1) + ' ' + (T + ih) + ' Z ';
        run = [];
      }
    };
    s.data.forEach((v, i) => { if (v == null) flush(); else run.push([x(i), y(v)]); });
    flush();
    if (area) g += `<path class="ar" d="${area}" style="fill:${c}"/>`;
    if (d) g += `<path class="ln" d="${d}" style="stroke:${c}"/>`;
    s.data.forEach((v, i) => { if (v != null) g += `<circle cx="${x(i)}" cy="${y(v)}" r="3.4" style="fill:var(--card);stroke:${c};stroke-width:2"><title>${esc(labels[i])}: ${esc(fm(v))}${s.name ? ' · ' + esc(s.name) : ''}</title></circle>`; });
  });
  return `<svg class="cs" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>${series.length > 1 ? legend(series, 1) : ''}`;
}

function stackBars(labels, series, o = {}) {
  const W = 560, H = 220, L = 38, R = 10, T = 20, B = 28, iw = W - L - R, ih = H - T - B;
  const tot = labels.map((_, i) => series.reduce((a, s) => a + (s.data[i] || 0), 0));
  if (!labels.length || !Math.max(0, ...tot)) return noData(o.empty || 'No data yet.');
  const mx = niceMax(Math.max(...tot)), y = v => T + ih - v / mx * ih, slot = iw / labels.length, bw = Math.min(34, slot * 0.62), step = Math.ceil(labels.length / 8);
  const fm = o.fmt || (v => short(v));
  let g = '';
  for (let k = 0; k <= 4; k++) {
    const v = mx * k / 4, yy = y(v);
    g += `<line class="gl" x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/><text x="${L - 6}" y="${yy + 3.5}" text-anchor="end">${esc(fm(Math.round(v * 10) / 10))}</text>`;
  }
  labels.forEach((l, i) => {
    const cx = L + slot * i + slot / 2;
    let base = 0;
    series.forEach((s, si) => {
      const v = s.data[i] || 0;
      if (!v) return;
      g += `<rect class="bar-r" x="${(cx - bw / 2).toFixed(1)}" y="${(T + ih - (base + v) / mx * ih).toFixed(1)}" width="${bw.toFixed(1)}" height="${(v / mx * ih).toFixed(1)}" rx="3" style="fill:${s.c || PAL[si % PAL.length]}"><title>${esc(l)} · ${esc(s.name || '')}: ${nfmt(v)}</title></rect>`;
      base += v;
    });
    if (o.vals && tot[i]) g += `<text x="${cx.toFixed(1)}" y="${(y(tot[i]) - 4).toFixed(1)}" text-anchor="middle">${esc(fm(tot[i]))}</text>`;
    if (i % step === 0) g += `<text x="${cx.toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(l)}</text>`;
  });
  return `<svg class="cs" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>${series.length > 1 ? legend(series, 1) : ''}`;
}

const attTrendCard = (rows, title) => chartCard(title || 'Attendance — last 14 days',
  stackBars(rows.map(r => shortD(r.date)), [
    { name: 'Present', c: 'var(--ok)', data: rows.map(r => r.present) },
    { name: 'Absent', c: 'var(--bad)', data: rows.map(r => r.absent) },
    { name: 'Leave', c: 'var(--mut)', data: rows.map(r => r.leave) }
  ], { empty: 'No attendance marked in the last 14 days.' }), 'Daily records');
const feeMonthlyCard = rows => {
  const ms = lastMonths(6), by = Object.fromEntries((rows || []).map(r => [r.m, r.n]));
  return chartCard('Fee collection — last 6 months', stackBars(ms.map(monLabel), [{ name: 'Collected', c: 'var(--btn2)', data: ms.map(m => by[m] || 0) }], { vals: 1, empty: 'No payments received yet.' }), 'Rs');
};
const feeKindsCard = kinds => chartCard('Recovery: fees vs fines', hbars((kinds || []).map(k => ({
  label: k.kind === 'Fine' ? 'Fines' : 'Fees',
  value: k.charged ? Math.round(1000 * k.paid / k.charged) / 10 : 0,
  txt: `${rs(k.paid)} / ${rs(k.charged)}`,
  c: k.kind === 'Fine' ? 'var(--gold)' : 'var(--btn2)'
})), { max: 100, empty: 'No fees or fines yet.' }), 'collected of charged');
const feeDonutCard = f => chartCard('Fee collection', f.charged ? donut([
  { label: 'Collected', value: f.collected, c: 'var(--ok)' }, { label: 'Outstanding', value: f.outstanding, c: 'var(--bad)' }
], { center: Math.round(100 * f.collected / f.charged) + '%', sub: 'collected', money: 1 }) : noData('No fees added yet.'), `Total ${rs(f.charged)}`);

/* attendance report chart (admin → Reports page) */
function repChart(g, d) {
  const rows = d.rows;
  if (!rows.length) return '';
  if (g === 'daily' || g === 'monthly') {
    const rr = rows.slice(-31);
    return chartCard('Attendance trend', lineChart(rr.map(r => g === 'daily' ? shortD(r.label) : r.label), [{ name: 'Attendance %', c: 'var(--btn2)', data: rr.map(r => r.pct) }],
      { max: 100, line: d.threshold, lineLabel: 'Required ' + d.threshold + '%', area: 1, fmt: v => v + '%' }), `Last ${rr.length} ${g === 'daily' ? 'days' : 'months'}`);
  }
  const rr = rows.filter(r => r.pct != null).sort((a, b) => a.pct - b.pct).slice(0, 25);
  return chartCard('Attendance % comparison', hbars(rr.map(r => ({ label: r.label, value: r.pct })), { max: 100, warn: d.threshold, line: d.threshold, fmt: v => v + '%' }), 'Lowest first · red line = required');
}

/* ───────────── dashboard ───────────── */
const hello = (sub, actions = '') => {
  const h = new Date().getHours(), g = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  return `<div class="hero"><div><small>${esc(new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</small>
    <h2>${g}, ${esc(S.me.name)}</h2><p>${sub}</p></div></div>`;
};

async function dash() {
  const d = await api('/dashboard');

  if (d.role === 'accounts') {
    const f = d.fees;
    const byClass = chartCard('Outstanding by class', hbars((d.byClass || []).map(r => ({ label: 'Class ' + r.label, value: r.n, c: 'var(--gold)' })), { fmt: rs, empty: 'No outstanding dues. ' }), 'Rs');
    const recent = chartCard('Recent payments', table(d.recent || [], [
      { h: 'Date', v: r => r.paid_at }, { h: 'Student', v: r => r.student }, { h: 'For', v: r => r.title, wrap: 1 }, { h: 'Amount', v: r => r.amount }, { h: 'Method', v: r => r.method || '' }
    ]), 'Last 8');
    return hello('Fee collection overview.', `<a href="#/fees">Open fee records</a>`)
      + `<div class="grid">${statCards([['Total charged', rs(f.charged), ''], ['Collected', rs(f.collected), ''], ['Outstanding', rs(f.outstanding), ''], ['Students with dues', f.defaulters, ''], ['Collected today', rs(f.today), '']])}</div>`
      + `<div class="g2">${feeDonutCard(f)}${feeMonthlyCard(d.monthly)}</div><div class="g2">${byClass}${feeKindsCard(d.kinds)}</div>${recent}`;
  }

  const news = `<h3 class="sect">Latest announcements</h3>${annCards(d.announcements)}`;

  if (d.role === 'admin') {
    const t = d.today, f = d.fees, th = S.me.threshold;
    const stats = statCards([['Students', d.counts.students], ['Teachers', d.counts.teachers], ['Classes', d.counts.classes], ['Sections', d.counts.sections]]);
    const pending = d.steps.some(s => !s.done);
    const steps = pending ? `<div class="card"><h3>Getting started</h3>${d.steps.map(s => `<div class="check${s.done ? ' done' : ''}"><span class="dot">${s.done ? '✓' : ''}</span><a href="#/${s.to}">${esc(s.label)}</a></div>`).join('')}</div>` : '';
    const pa = t.present + t.absent;
    const attToday = chartCard("Today's attendance", t.total ? donut([
      { label: 'Present', value: t.present, c: 'var(--ok)' }, { label: 'Absent', value: t.absent, c: 'var(--bad)' }, { label: 'Leave', value: t.leave, c: 'var(--mut)' }
    ], { center: pa ? Math.round(100 * t.present / pa) + '%' : '—', sub: 'present' }) : noData('No attendance marked today yet.'), `${t.total} records`);
    const byClass = chartCard('Attendance by class', hbars((d.byClass || []).filter(r => r.pct != null).map(r => ({ label: 'Class ' + r.label, value: r.pct })),
      { max: 100, warn: th, line: th, fmt: v => v + '%', empty: 'No attendance data yet.' }), 'Last 30 days · red line = required');
    const strength = chartCard('Students per class', d.strength && d.strength.length ? donut(d.strength.map(r => ({ label: 'Class ' + r.label, value: r.n })), { center: d.counts.students, sub: 'students' }) : noData('No students yet.'));
    const low = chartCard('Needs attention', d.lowAtt && d.lowAtt.length
      ? d.lowAtt.map(s => `<div class="ml"><b>${esc(s.name)}</b><small>${esc(s.class)} – ${esc(s.section)}</small><span class="Absent">${s.pct}%</span></div>`).join('')
      : '<p style="color:var(--mut)">All students are above the required attendance.</p>', `Below ${th}%`);
    return hello('Here is how the college is doing today.', `<a href="#/students">Students</a><a href="#/fees" class="ghost">Fees</a><a href="#/forms" class="ghost">Forms</a>`)
      + `<div class="grid">${stats}</div>` + steps
      + `<div class="g2">${attToday}${attTrendCard(d.trend)}</div><div class="g2">${byClass}${strength}</div>`
      + `<h3 class="sect">Fees</h3><div class="g3">${feeDonutCard(f)}${feeMonthlyCard(d.feeMonthly)}${feeKindsCard(d.feeKinds)}</div>`
      + `<div class="g2">${low}</div>` + upcoming(d) + news;
  }

  if (d.role === 'teacher') {
    const uniq = new Map();
    d.assignments.forEach(a => uniq.set(a.class + '|' + a.section, a.students));
    const nStud = [...uniq.values()].reduce((a, b) => a + b, 0), pend = d.assignments.filter(a => !a.marked).length;
    const th = S.me.threshold;
    const list = d.assignments.length ? d.assignments.map(a => `<div class="asg"><b>${esc(a.class)} – ${esc(a.section)}</b><span>${esc(a.subject)}</span><small>${a.students} students</small>
      <span class="chip ${a.marked ? 'ok' : 'wait'}">${a.marked ? '✓ Marked today' : 'Pending today'}</span></div>`).join('') : '<p style="color:var(--mut)">No classes assigned yet.</p>';
    const inc = d.incharge && d.incharge.length
      ? `<div class="card"><h3>Class incharge</h3><p>You are incharge of: <b>${d.incharge.map(i => esc(i.class) + ' – ' + esc(i.section)).join(', ')}</b></p></div>` : '';
    const perClass = chartCard('Attendance % by class & subject', hbars((d.perClass || []).filter(r => r.pct != null).map(r => ({ label: r.label, value: r.pct })),
      { max: 100, warn: th, line: th, fmt: v => v + '%', empty: 'No attendance marked yet.' }), 'Last 30 days');
    return hello(pend ? `You have <b>${pend}</b> class(es) still waiting for attendance today.` : 'All your classes are marked for today. ',
      `<a href="#/mark">Mark attendance</a><a href="#/print" class="ghost">Print sheets</a>${d.incharge && d.incharge.length ? '<a href="#/fines" class="ghost">Fines</a>' : ''}`)
      + `<div class="grid">${statCards([['My classes', d.assignments.length, ''], ['Students', nStud, ''], ['Subjects', new Set(d.assignments.map(a => a.subject)).size, ''], ['Pending today', pend, '']])}</div>`
      + `<div class="card"><h3>Today's classes</h3>${list}</div><div class="g2">${attTrendCard(d.trend, 'My attendance — last 14 days')}${perClass}</div>` + inc + upcoming(d) + news;
  }

  /* student */
  const p = d.profile || {}, o = d.overall || {}, th = d.threshold, f = d.fees || { outstanding: 0, count: 0, charged: 0, paid: 0 };
  const dueCard = f.count ? `<div class="card High"><h3>Outstanding fees / fines</h3><p>You have <b>${f.count}</b> unpaid item(s) totalling <b>${rs(f.outstanding)}</b>. <a href="#/my-fees">View details</a></p></div>` : '';
  const formCard = d.pendingForms ? `<div class="card High"><h3>Forms waiting for you</h3><p>You have <b>${d.pendingForms}</b> form(s) to fill. <a href="#/my-forms">Open forms</a></p></div>` : '';
  const cn = { P: 0, A: 0, L: 0 };
  (d.counts || []).forEach(c => { if (c.status === 'Absent') cn.A += c.n; else if (c.status === 'Leave') cn.L += c.n; else cn.P += c.n; });
  const ms = lastMonths(6), by = Object.fromEntries((d.monthly || []).map(r => [r.m, r.pct]));
  const overall = chartCard('Overall attendance', `<div class="dn-wrap">${ring(o.pct == null ? null : o.pct, 'Overall', th)}${o.pct != null && o.pct < th ? `<p class="warn" style="max-width:150px">Below the required ${esc(th)}%</p>` : ''}</div>`, `Required ${th}%`);
  const counts = chartCard('My attendance', cn.P + cn.A + cn.L ? donut([{ label: 'Present', value: cn.P, c: 'var(--ok)' }, { label: 'Absent', value: cn.A, c: 'var(--bad)' }, { label: 'Leave', value: cn.L, c: 'var(--mut)' }], { center: cn.P + cn.A + cn.L, sub: 'classes' }) : noData('No attendance yet.'));
  const fees = chartCard('My fees', f.charged ? donut([{ label: 'Paid', value: f.paid, c: 'var(--ok)' }, { label: 'Outstanding', value: f.outstanding, c: 'var(--bad)' }], { center: Math.round(100 * f.paid / f.charged) + '%', sub: 'paid', money: 1 }) : noData('No fees or fines.'), `Total ${rs(f.charged)}`);
  const trend = chartCard('Monthly attendance %', lineChart(ms.map(monLabel), [{ name: 'Attendance %', c: 'var(--btn2)', data: ms.map(m => by[m] ?? null) }], { max: 100, line: th, lineLabel: 'Required ' + th + '%', area: 1, fmt: v => v + '%', empty: 'No attendance yet.' }), 'Last 6 months');
  const subj = chartCard('Subject-wise attendance', hbars(d.subjects.map(s => ({ label: s.name, value: s.pct == null ? 0 : s.pct, txt: s.pct == null ? 'No records' : s.pct + '%' })),
    { max: 100, warn: th, line: th, empty: 'No subjects assigned yet.' }), 'red line = required');
  return hello(`Roll no <b>${esc(p.roll_no || '—')}</b> · Class <b>${esc(p.class || '—')}</b> · Section <b>${esc(p.section || '—')}</b>`,
    `<a href="#/my-attendance">My attendance</a><a href="#/my-fees" class="ghost">My fees</a>`)
    + dueCard + formCard + `<div class="g3">${overall}${counts}${fees}</div><div class="g2">${trend}${subj}</div>` + upcoming(d) + news;
}

/* ───────────── list of login details shown after an Excel import ───────────── */
function showCreds(list) {
  if (!list.length) return;
  const head = ['Sr', 'Name', 'Roll No', 'Class', 'Section', 'Username', 'Password'];
  const lines = list.map((s, i) => [i + 1, s.name, s.roll_no, s.class, s.section, s.username, s.password]);
  const d = showDlg(`<h3>${list.length} students imported</h3>
    <p style="color:var(--mut)">These login details were created. Download or print this list now so you can hand it out. The username is the student's last name (a number is added when two students share one).</p>
    <div class="tw" style="max-height:50vh;overflow:auto"><table><thead><tr>${head.slice(1).map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${list.map(s => `<tr>
      <td data-label="Name">${esc(s.name)}</td><td data-label="Roll No">${esc(s.roll_no)}</td><td data-label="Class">${esc(s.class)}</td><td data-label="Section">${esc(s.section)}</td>
      <td data-label="Username"><b>${esc(s.username)}</b></td><td data-label="Password">${esc(s.password)}</td></tr>`).join('')}</tbody></table></div>
    <div class="row" style="margin:16px 0 0;justify-content:flex-end"><button type="button" id="cX">Download Excel</button><button type="button" id="cP">Print</button><button type="button" class="pri cancel">Close</button></div>`, 'wide');
  $('.cancel', d).onclick = () => d.close();
  $('#cX', d).onclick = () => go(async () => exportXlsx('student-logins.xlsx', 'Logins', [[COLLEGE], ['NEW STUDENT LOGIN DETAILS'], [], head, ...lines]));
  $('#cP', d).onclick = () => printTable('NEW STUDENT LOGIN DETAILS', ['Total students: ' + list.length], head, lines);
}

/* ───────────── accounts: students / teachers / fee accounts / all users ───────────── */
const accounts = role => async () => {
  const all = await api('/users');
  const rows = role === 'staff' ? all.filter(u => u.role === 'admin' || u.role === 'accounts') : role ? all.filter(u => u.role === role) : all;

  const cols = [
    { h: 'Name', v: u => u.name },
    { h: 'Username', v: u => u.username },
    ...(role === 'student' || !role
      ? [
          { h: 'Roll', v: u => u.roll_no || '' },
          {
            h: 'Class / section',
            v: u => u.class_id
              ? nm('classes', u.class_id) + ' – ' + nm('sections', u.section_id)
              : ''
          }
        ]
      : []),
    ...(!role || role === 'staff' ? [{ h: 'Role', v: u => u.role === 'accounts' ? 'fee accounts' : u.role }] : []),
    {
      h: 'Status',
      v: u => u.active
        ? '<span class="ok">Active</span>'
        : '<span class="err">Inactive</span>',
      html: 1
    }
  ];

  AFTER.fn = null;

  const topts = {
    actions: Object.assign(
      u => `
        <button class="sm" data-act="e" data-id="${u.id}">Edit</button>
        <button class="sm" data-act="p" data-id="${u.id}">Reset password</button>
        <button class="sm" data-act="t" data-id="${u.id}">
          ${u.active ? 'Deactivate' : 'Activate'}
        </button>
      `,
      {
        handle: (a, id) => {
          const u = rows.find(x => x.id === id);

          if (a === 't') {
            return go(async () => {
              await api('/users/' + id, 'PUT', {
                ...u,
                active: !u.active
              });
              toast('Updated');
              route();
            });
          }

          if (a === 'p') {
            return form(
              'Reset password for ' + u.name,
              [['password', 'New password (8+ characters)', 'password']],
              {},
              v => api('/users/' + id + '/password', 'POST', v)
            );
          }

          open(u);
        }
      }
    )
  };
  const sfHtml = `<div class="card" id="sflt"><div class="row" style="margin:0">
      <input id="sfq" placeholder="Search by name, roll no or username" style="flex:1;min-width:200px" autocomplete="off">
      <select name="class_id"><option value="">Select class</option>${opts('classes').map(([i, n]) => `<option value="${i}">${esc(n)}</option>`).join('')}</select>
      <select name="section_id"><option value="">All sections</option></select></div>
      <div id="schips" class="chips"></div></div>`;
  const searchHtml = `<div class="card"><div class="row" style="margin:0"><input id="tq" placeholder="Search by name or username" style="flex:1;min-width:200px" autocomplete="off"></div></div>`;
  const t = (role === 'student' || role === 'teacher' || role === 'staff') ? '<div id="slist"></div>' : table(rows, cols, topts);

  const prev = AFTER.fn;

  AFTER.fn = () => {
    if (prev) prev();

    $('#add').onclick = () => open({ role: role === 'staff' ? 'accounts' : (role || 'student') });

    if (role === 'teacher' || role === 'staff') {
      const tq = $('#tq'), slist = $('#slist');
      S.tf = S.tf || {};
      tq.value = S.tf[role] || '';
      const drawList = () => {
        S.tf[role] = tq.value;
        const words = tq.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
        const m = rows.filter(u => words.every(w => (u.name + ' ' + u.username).toLowerCase().includes(w)));
        slist.innerHTML = `<p class="mut" style="margin:0 0 10px"><b>${m.length}</b> of ${rows.length}</p>` + table(m, cols, topts);
      };
      tq.oninput = drawList;
      drawList();
    }

    if (role === 'student') {
      /* class / section / search filter: students are shown only for the chosen class or search */
      S.sf = S.sf || { q: '', c: '', s: '' };
      const flt = $('#sflt'), slist = $('#slist'), sq = $('#sfq');
      const selC = $('[name=class_id]', flt), selS = $('[name=section_id]', flt);
      sq.value = S.sf.q;
      selC.value = S.sf.c;
      flt._vals = { section_id: S.sf.s };
      linkClassSection(flt);
      const secName = id => nm('sections', id);
      const drawStudents = () => {
        const words = sq.value.toLowerCase().trim().split(/\s+/).filter(Boolean), c = selC.value, s = selS.value;
        S.sf = { q: sq.value, c, s };
        const counts = new Map();
        rows.forEach(u => { const k = u.class_id + '|' + u.section_id; counts.set(k, (counts.get(k) || 0) + 1); });
        const keys = [...counts.keys()].sort((a, b) => {
          const [ac, as] = a.split('|'), [bc, bs] = b.split('|');
          return nm('classes', ac).localeCompare(nm('classes', bc), undefined, { numeric: true }) || secName(as).localeCompare(secName(bs), undefined, { numeric: true });
        });
        $('#schips').innerHTML = keys.map(k => {
          const [kc, ks] = k.split('|');
          return `<button type="button" class="${c === kc && s === ks ? 'pri' : ''}" data-c="${kc}" data-s="${ks}">${esc(nm('classes', kc))} – ${esc(secName(ks))}<b>${counts.get(k)}</b></button>`;
        }).join('');
        if (!words.length && !c) {
          slist.innerHTML = '<p class="hint" style="margin:0">Choose a class (and section) above, or search a name / roll no, to see students.</p>';
          return;
        }
        const m = rows.filter(u => (!c || String(u.class_id) === c) && (!s || String(u.section_id) === s) &&
          words.every(w => (u.name + ' ' + u.roll_no + ' ' + u.username).toLowerCase().includes(w)))
          .sort((a, b) => (a.class_id - b.class_id) || (a.section_id - b.section_id) || String(a.roll_no).localeCompare(String(b.roll_no), undefined, { numeric: true }));
        const head = [c ? nm('classes', c) : null, c && s ? secName(s) : null].filter(Boolean).join(' – ');
        slist.innerHTML = `<p class="mut" style="margin:0 0 10px"><b>${m.length}</b> student${m.length === 1 ? '' : 's'}${head ? ' in ' + esc(head) : ''}</p>` + table(m, cols, topts);
      };
      sq.oninput = drawStudents;
      selC.addEventListener('change', drawStudents);
      selS.addEventListener('change', drawStudents);
      $('#schips').onclick = e => {
        const b = e.target.closest('button[data-c]');
        if (!b) return;
        selC.value = b.dataset.c;
        selC.dispatchEvent(new Event('change'));
        selS.value = b.dataset.s;
        drawStudents();
      };
      drawStudents();

      const uploadButton = $('#excelImport');
      const fileInput = $('#excelFile');

      $('#excelTpl').onclick = () => {
        if (typeof XLSX === 'undefined') return toast('Excel library not loaded. Check your internet connection.', 1);
        const ws = XLSX.utils.aoa_to_sheet([
          ['Name', 'Roll No', 'Class', 'Section'],
          ['Ali Khan', '1', '11', 'A']
        ]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Students');
        XLSX.writeFile(wb, 'students-template.xlsx');
      };

      uploadButton.onclick = () => fileInput.click();

      fileInput.onchange = async e => {
        const file = e.target.files[0];

        if (!file) return;

        try {
          if (typeof XLSX === 'undefined') {
            throw new Error('Excel library not loaded. Check your internet connection.');
          }

          if (!file.name.toLowerCase().endsWith('.xlsx')) {
            throw new Error('Please select an Excel .xlsx file.');
          }

          const buffer = await file.arrayBuffer();

          const workbook = XLSX.read(buffer, {
            type: 'array'
          });

          if (!workbook.SheetNames.length) {
            throw new Error('Excel file has no worksheet.');
          }

          const sheet = workbook.Sheets[workbook.SheetNames[0]];

          const raw = XLSX.utils.sheet_to_json(sheet, {
            defval: '',
            raw: false
          });

          const normalize = s =>
            String(s).trim().toLowerCase().replace(/[\s_-]+/g, '');

          const students = raw.map(r => {
            const data = {};

            Object.keys(r).forEach(k => {
              data[normalize(k)] = String(r[k] ?? '').trim();
            });

            return {
              name: data.name || '',
              roll_no: data.rollno || '',
              class_name: data.class || '',
              section_name: data.section || '',
              username: data.username || '',
              password: data.password || ''
            };
          }).filter(r =>
            Object.values(r).some(v => v !== '')
          );

          if (!students.length) {
            throw new Error('No student records found in Excel.');
          }

          const missing = students.findIndex(s =>
            !s.name ||
            !s.roll_no ||
            !s.class_name ||
            !s.section_name
          );

          if (missing !== -1) {
            throw new Error(
              `Excel row ${missing + 2}: Name, Roll No, Class and Section are required.`
            );
          }

          if (students.length > 500) {
            throw new Error('Maximum 500 students can be uploaded at once.');
          }

          const confirmed = confirm(
            `Are you sure you want to import ${students.length} students?`
          );

          if (!confirmed) return;

          const result = await api(
            '/users/import-students',
            'POST',
            { rows: students }
          );

          toast(`${result.imported} students imported successfully.`);
          showCreds(result.created || []);

          route();

        } catch (err) {
          toast(err.message || 'Excel upload failed.', 1);
        } finally {
          e.target.value = '';
        }
      };
    }
  };

  function open(u) {
    const r = u.role;

    const fs = [
      ['name', 'Full name'],
      ['username', 'Username'],
      ...(
        u.id
          ? []
          : [['password', 'Initial password (8+ characters)', 'password']]
      )
    ];

    if (!u.id && (!role || role === 'staff')) {
      fs.unshift([
        'role',
        'Role',
        'select',
        {
          opts: role === 'staff' ? [['accounts', 'Fee accounts'], ['admin', 'Admin']] : [['student', 'Student'], ['teacher', 'Teacher'], ['accounts', 'Fee accounts'], ['admin', 'Admin']],
          noblank: 1
        }
      ]);
    }

    fs.push(
      ['roll_no', 'Roll number'],
      ['class_id', 'Class', 'select', { opts: opts('classes') }],
      ['section_id', 'Section', 'select', { opts: [] }]
    );

    const f = form(
      (u.id ? 'Edit ' : 'Add ') + (r === 'accounts' ? 'fee accounts user' : (r || 'user')),
      fs,
      u,
      v => {
        v.role = u.id
          ? u.role
          : ((role && role !== 'staff') ? role : v.role);

        return api(
          u.id ? '/users/' + u.id : '/users',
          u.id ? 'PUT' : 'POST',
          v
        );
      }
    );

    linkClassSection(f);

    const sync = () => {
      const rr = u.id
        ? u.role
        : ((role && role !== 'staff') ? role : f.querySelector('[name=role]')?.value);

      ['roll_no', 'class_id', 'section_id'].forEach(k => {
        const field = f.querySelector(`[data-f="${k}"]`);

        if (field) {
          field.style.display = rr === 'student' ? '' : 'none';
        }
      });
    };

    f.querySelector('[name=role]')?.addEventListener('change', sync);

    sync();
  }

  return `
    <div class="row">
      <h2>
        ${role === 'student'
          ? 'Students'
          : role === 'teacher'
            ? 'Teachers'
            : role === 'accounts'
              ? 'Fee accounts users'
              : role === 'staff'
                ? 'Staff (admin & fee accounts)'
                : 'User accounts'}
      </h2>

      ${role === 'student' ? `
        <button id="excelTpl">Download template</button>

        <button id="excelImport" class="pri">
          Upload Excel File
        </button>

        <input
          type="file"
          id="excelFile"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          hidden
        />
      ` : ''}

      <button class="pri" id="add">+ Add</button>
    </div>

    ${role === 'student' ? '<p style="color:var(--mut);margin:-4px 0 14px">Excel columns: Name, Roll No, Class, Section (class and section must already exist). Username (last name, lower case) and password (12345678) are created automatically.</p>' : ''}
    ${role === 'student' ? sfHtml : ''}
    ${role === 'teacher' || role === 'staff' ? searchHtml : ''}
    ${role === 'accounts' ? '<p style="color:var(--mut);margin:-4px 0 14px">These users can sign in and work only on fees: add fees/fines, receive payments, print receipts and export fee records.</p>' : ''}

    <div class="card">${t}</div>
  `;
};

/* ───────────── All accounts: Teachers | Staff | Students, each with its own search ───────────── */
async function allAccounts() {
  const tab = ['teacher', 'staff', 'student'].includes(S.accTab) ? S.accTab : 'teacher';
  const body = await accounts(tab)();
  const labels = [['teacher', 'Teachers'], ['staff', 'Staff'], ['student', 'Students']];
  const tabs = `<div class="tabs" style="margin-top:0">${labels.map(([k, l]) => `<button type="button" data-ac="${k}" class="${tab === k ? 'pri' : ''}">${l}</button>`).join('')}</div>`;
  const inner = AFTER.fn;
  AFTER.fn = () => {
    $$('[data-ac]').forEach(b => b.onclick = () => { S.accTab = b.dataset.ac; route(); });
    if (inner) inner();
  };
  return tabs + body;
}

/* ───────────── generic admin CRUD pages ───────────── */
const crud = (name, title, single, fields, cols, defs, hook) => async () => {
  const rows = await api('/r/' + name);
  const openForm = r => {
    const f = form((r.id ? 'Edit ' : 'Add ') + single, fields(), r.id ? r : (defs ? defs() : {}),
      v => api(r.id ? `/r/${name}/${r.id}` : '/r/' + name, r.id ? 'PUT' : 'POST', v));
    linkClassSection(f);
    if (hook) hook(f, r.id ? r : (defs ? defs() : {}));
    return f;
  };
  const t = table(rows, cols(), {
    actions: Object.assign(
      r => `<button class="sm" data-act="e" data-id="${r.id}">Edit</button> <button class="sm danger" data-act="d" data-id="${r.id}">Delete</button>`,
      {
        handle: (a, id, r) => {
          if (a === 'd') {
            if (!confirm('Delete this ' + single + '?')) return;
            return go(async () => { await api(`/r/${name}/${id}`, 'DELETE'); toast('Deleted'); route(); });
          }
          openForm(r);
        }
      })
  });
  AFTER.fn = () => { $('#add').onclick = () => openForm({}); };
  return `<div class="row"><h2>${title}</h2><button class="pri" id="add">+ Add</button></div><div class="card">${t}</div>`;
};

const CATS = ['General', 'Important', 'Exam', 'Holiday', 'Emergency', 'Function', 'Event', 'Academic', 'Attendance'];
const PRI = ['Low', 'Normal', 'High', 'Urgent'];
const AUD = [['all', 'Everyone'], ['students', 'All students'], ['teachers', 'All teachers'], ['class', 'A class'], ['section', 'A section'], ['subject', 'A subject'], ['teacher', 'One teacher']];

const classesPage = crud('classes', 'Classes', 'class',
  () => [['name', 'Class name (e.g. 11)']],
  () => [{ h: 'Class', v: r => r.name }]);

const sectionsPage = crud('sections', 'Sections', 'section',
  () => [['class_id', 'Class', 'select', { opts: opts('classes') }], ['name', 'Section name (e.g. A)']],
  () => [{ h: 'Class', v: r => nm('classes', r.class_id) }, { h: 'Section', v: r => r.name }]);

const subjectsPage = crud('subjects', 'Subjects', 'subject',
  () => [['name', 'Subject name']],
  () => [{ h: 'Subject', v: r => r.name }]);

const teachingPage = crud('teaching', 'Teacher assignments', 'assignment',
  () => [['teacher_id', 'Teacher', 'select', { opts: opts('teachers') }], ['subject_id', 'Subject', 'select', { opts: opts('subjects') }],
    ['class_id', 'Class', 'select', { opts: opts('classes') }], ['section_id', 'Section', 'select', { opts: [] }]],
  () => [{ h: 'Teacher', v: r => nm('teachers', r.teacher_id) || '#' + r.teacher_id }, { h: 'Subject', v: r => nm('subjects', r.subject_id) },
    { h: 'Class', v: r => nm('classes', r.class_id) }, { h: 'Section', v: r => nm('sections', r.section_id) }]);

const inchargePage = crud('incharge', 'Class incharge', 'class incharge',
  () => [['teacher_id', 'Teacher', 'select', { opts: opts('teachers') }], ['class_id', 'Class', 'select', { opts: opts('classes') }], ['section_id', 'Section', 'select', { opts: [] }]],
  () => [{ h: 'Class', v: r => nm('classes', r.class_id) }, { h: 'Section', v: r => nm('sections', r.section_id) }, { h: 'Incharge teacher', v: r => nm('teachers', r.teacher_id) || '#' + r.teacher_id }]);

const examsPage = crud('exams', 'Exams', 'exam',
  () => [['name', 'Exam name'], ['class_id', 'Class', 'select', { opts: opts('classes') }], ['section_id', 'Section (blank = all)', 'select', { opts: [] }],
    ['subject_id', 'Subject (blank = all)', 'select', { opts: opts('subjects') }], ['date', 'Date', 'date'], ['time', 'Time', 'time'], ['room', 'Room'], ['instructions', 'Instructions', 'textarea']],
  () => [{ h: 'Exam', v: r => r.name }, { h: 'Class', v: r => nm('classes', r.class_id) }, { h: 'Section', v: r => r.section_id ? nm('sections', r.section_id) : 'All' },
    { h: 'Subject', v: r => r.subject_id ? nm('subjects', r.subject_id) : 'All' }, { h: 'Date', v: r => r.date }, { h: 'Time', v: r => r.time || '' }, { h: 'Room', v: r => r.room || '' }]);

const annAdmin = crud('announcements', 'Announcements', 'announcement',
  () => [['title', 'Title'], ['body', 'Message', 'textarea'], ['category', 'Category', 'select', { opts: pairs(CATS), noblank: 1 }],
    ['priority', 'Priority', 'select', { opts: pairs(PRI), noblank: 1 }], ['audience', 'Audience', 'select', { opts: AUD, noblank: 1 }],
    ['target_id', 'Target', 'select', { opts: [] }], ['publish_at', 'Publish on', 'date'], ['expires_at', 'Expires on (optional)', 'date'],
    ['attachment', 'Attachment link (optional, https://…)', 'url']],
  () => [{ h: 'Title', v: r => r.title }, { h: 'Category', v: r => r.category }, { h: 'Priority', html: 1, v: r => `<span class="pill ${esc(r.priority)}">${esc(r.priority)}</span>` },
    { h: 'Audience', v: r => (AUD.find(a => a[0] === r.audience) || [0, r.audience])[1] }, { h: 'Publish', v: r => r.publish_at }, { h: 'Expires', v: r => r.expires_at || '—' }],
  () => ({ category: 'General', priority: 'Normal', audience: 'all', publish_at: today() }),
  (f, r) => {
    const a = $('[name=audience]', f), t = $('[name=target_id]', f), box = $('[data-f=target_id]', f);
    const fill = want => {
      const map = {
        class: opts('classes'),
        section: S.lk.sections.map(s => [s.id, nm('classes', s.class_id) + ' – ' + s.name]),
        subject: opts('subjects'),
        teacher: opts('teachers')
      };
      const list = Object.prototype.hasOwnProperty.call(map, a.value) ? map[a.value] : null;
      box.style.display = list ? '' : 'none';
      t.innerHTML = '<option value="">— Select —</option>' + (list || []).map(([i, n]) => `<option value="${i}">${esc(n)}</option>`).join('');
      if (want != null && list) t.value = String(want);
    };
    a.addEventListener('change', () => fill(null));
    fill(r.target_id);
  });

/* ───────────── announcements feed (teacher / student) ───────────── */
async function feedPage() {
  const f = await api('/feed');
  return `<div class="row"><h2>Announcements</h2></div>${annCards(f.announcements)}`;
}

/* ───────────── teacher: mark attendance ───────────── */
async function markSingle() {
  const as = await api('/teacher/assignments');
  if (!as.length) return `<div class="row"><h2>Mark attendance</h2></div><div class="card empty">You have no classes assigned yet. Please ask the administrator to assign your subjects.</div>`;
  const OPTS = ['Present', 'Absent', 'Leave'];

  AFTER.fn = () => {
    const ros = $('#ros');
    const setV = (row, v) => {
      row.dataset.v = v;
      $$('.att-seg button', row).forEach(b => {
        const on = b.dataset.v === v;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    const sum = () => {
      const rows = $$('.att-row', ros), c = { Present: 0, Absent: 0, Leave: 0 };
      rows.forEach(r => { c[r.dataset.v]++; });
      const el = $('#attSum');
      if (el) el.innerHTML = `<span class="Present">Present ${c.Present}</span> <span class="Absent">Absent ${c.Absent}</span> <span class="Leave">Leave ${c.Leave}</span> <small>· Total ${rows.length}</small>`;
    };

    $('#ld').onclick = () => go(async () => {
      const a = as[+$('#asg').value], date = $('#dt').value;
      if (!date) return toast('Pick a date', 1);
      const q = new URLSearchParams({ class_id: a.class_id, section_id: a.section_id, subject_id: a.subject_id, date });
      const rows = await api('/roster?' + q);
      if (!rows.length) { ros.innerHTML = '<div class="card empty">No active students in this section.</div>'; return; }

      ros.innerHTML = `<div class="card att-wrap">
        <div class="att-head">
          <div class="att-sum" id="attSum"></div>
          <div class="row" style="margin:0"><button type="button" id="allP">Mark all present</button><button type="button" class="pri att-save">Save attendance</button></div>
        </div>
        <div class="att-list">${rows.map(r => {
          const st = OPTS.includes(r.status) ? r.status : 'Present';
          return `<div class="att-row" data-sid="${r.id}" data-v="${st}">
            <span class="att-roll">${esc(r.roll_no)}</span>
            <span class="att-name">${esc(r.name)}</span>
            <div class="att-seg" role="group" aria-label="Attendance for ${esc(r.name)}">${OPTS.map(o => `<button type="button" data-v="${o}" class="${o === st ? 'on' : ''}" aria-pressed="${o === st}">${o}</button>`).join('')}</div>
          </div>`;
        }).join('')}</div>
        <div class="att-foot"><button type="button" class="pri att-save">Save attendance</button></div>
      </div>`;
      sum();

      ros.onclick = e => {
        const b = e.target.closest('.att-seg button');
        if (!b) return;
        setV(b.closest('.att-row'), b.dataset.v);
        sum();
      };
      $('#allP').onclick = () => { $$('.att-row', ros).forEach(r => setV(r, 'Present')); sum(); };
      $$('.att-save', ros).forEach(btn => btn.onclick = () => go(async () => {
        const records = $$('.att-row', ros).map(r => ({ student_id: +r.dataset.sid, status: r.dataset.v }));
        $$('.att-save', ros).forEach(x => { x.disabled = true; });
        try {
          await api('/attendance', 'POST', { class_id: a.class_id, section_id: a.section_id, subject_id: a.subject_id, date, records });
          toast('Attendance saved for ' + records.length + ' students');
        } finally {
          $$('.att-save', ros).forEach(x => { x.disabled = false; });
        }
      }));
    });
  };

  return `<style>
    .att-head{display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-bottom:12px}
    .att-sum{display:flex;gap:6px;flex-wrap:wrap;align-items:center;color:var(--mut);font-size:13px}
    .att-list{display:flex;flex-direction:column;gap:2px}
    .att-row{display:flex;align-items:center;gap:14px;padding:10px 12px;border-radius:12px;transition:background .15s}
    .att-row:hover{background:var(--soft)}
    .att-roll{flex:none;width:90px;color:var(--mut);font-weight:600;font-variant-numeric:tabular-nums}
    .att-name{flex:1;min-width:0;font-weight:500}
    .att-seg{display:flex;gap:6px;flex:none}
    .att-seg button{min-width:96px;padding:8px 14px;font-weight:600;background:var(--soft);transform:none!important;box-shadow:none!important}
    .att-seg button.on{color:#fff;border-color:transparent}
    .att-seg button.on[data-v=Present]{background:var(--ok)}
    .att-seg button.on[data-v=Absent]{background:var(--bad)}
    .att-seg button.on[data-v=Leave]{background:var(--mut)}
    [data-theme=dark] .att-seg button.on{color:#06201a}
    .att-foot{display:flex;justify-content:flex-end;margin-top:14px}
    @media(max-width:800px){
      .att-row{flex-wrap:wrap;gap:8px 12px;padding:12px 6px}
      .att-roll{width:auto}
      .att-name{flex:1 1 50%}
      .att-seg{flex:1 1 100%}
      .att-seg button{flex:1;min-width:0;padding:11px 6px}
      .att-foot button,.att-head .row{width:100%}
      .att-head .row button{flex:1}
    }
  </style>
  <div class="row"><h2>Mark attendance</h2></div><div class="card"><div class="row" style="margin:0">
    <select id="asg">${as.map((a, i) => `<option value="${i}">${esc(a.class)} – ${esc(a.section)} · ${esc(a.subject)} (${a.students})</option>`).join('')}</select>
    <input type="date" id="dt" value="${today()}" max="${today()}"><button class="pri" id="ld">Load students</button></div></div><div id="ros"></div>`;
}

/* ───────────── teacher: update attendance for several days at once (type P / A / L in a sheet) ───────────── */
function markMulti(as) {
  const MAP = { P: 'Present', A: 'Absent', L: 'Leave' };
  let students = [], dates = [], vals = {}, orig = {}, ids = null, sel = null;
  const dirty = () => Object.keys(vals).some(k => vals[k] !== (orig[k] || ''));
  S.markDirty = dirty;
  const weekAgo = new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
  const wd = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short' });

  AFTER.fn = () => {
    const box = $('#mbox');
    const cell = (r, c) => box.querySelector(`.mc[data-r="${r}"][data-c="${c}"]`);
    const focus = t => { if (t) { t.focus(); t.select(); } return !!t; };

    const sum = () => {
      let P = 0, A = 0, L = 0;
      dates.forEach((d, c) => {
        let p = 0, a = 0, l = 0;
        students.forEach(s => { const v = vals[s.id + '|' + d]; if (v === 'P') p++; else if (v === 'A') a++; else if (v === 'L') l++; });
        const td = box.querySelector(`[data-sum="${c}"]`);
        if (td) td.innerHTML = `<b class="Present">${p}</b>/<b class="Absent">${a}</b>/<b class="Leave">${l}</b>`;
        P += p; A += a; L += l;
      });
      const tot = students.length * dates.length, el = $('#mSum');
      if (el) el.innerHTML = `<span class="Present">P ${P}</span> <span class="Absent">A ${A}</span> <span class="Leave">L ${L}</span> <small>· Empty ${tot - P - A - L} of ${tot} boxes</small>`;
    };

    const draw = () => {
      const head = `<tr><th class="s1">Roll</th><th class="s2">Student</th>${dates.map((d, c) =>
        `<th class="dh"><b>${esc(shortD(d))}</b><small>${esc(wd(d))}</small><span class="dt"><button type="button" class="sm" data-fc="${c}" title="Fill the empty boxes of this day with P">P</button><button type="button" class="sm danger" data-rc="${c}" title="Remove this day from the sheet">×</button></span></th>`).join('')}</tr>`;
      const body = students.map((s, r) => `<tr><td class="s1">${esc(s.roll_no)}</td><td class="s2">${esc(s.name)}</td>${dates.map((d, c) => {
        const k = s.id + '|' + d, v = vals[k] || '';
        return `<td><input class="mc ${v}${v !== (orig[k] || '') ? ' chg' : ''}" data-r="${r}" data-c="${c}" data-k="${esc(k)}" value="${v}" maxlength="2" autocomplete="off" autocapitalize="characters" aria-label="${esc(s.name)} ${esc(d)}"></td>`;
      }).join('')}</tr>`).join('');
      const foot = `<tr class="ft"><td class="s1"></td><td class="s2">P / A / L</td>${dates.map((d, c) => `<td data-sum="${c}"></td>`).join('')}</tr>`;
      box.innerHTML = `<div class="card"><h3>${esc(sel.class)} – ${esc(sel.section)} · ${esc(sel.subject)} <small style="color:var(--mut)">(${students.length} students, ${dates.length} days)</small></h3>
        <div class="mhead"><div id="mSum"></div><div class="row" style="margin:0"><button type="button" id="mFillAll">Fill all empty boxes with P</button><button type="button" class="pri m-save">Save attendance</button></div></div>
        <div class="mw"><table class="mg"><thead>${head}</thead><tbody>${body}${foot}</tbody></table></div>
        <p class="hint">Type <b>P</b> (present), <b>A</b> (absent) or <b>L</b> (leave). Gold outline = not saved yet. Empty boxes are skipped, and existing marks are never deleted. The footer shows P / A / L counts of each day.</p>
        <div class="row" style="justify-content:flex-end;margin:14px 0 0"><button type="button" class="pri m-save">Save attendance</button></div></div>`;
      sum();
    };

    const setV = (el, v) => {
      const k = el.dataset.k;
      if (v) vals[k] = v; else delete vals[k];
      el.classList.remove('P', 'A', 'L');
      if (v) el.classList.add(v);
      el.classList.toggle('chg', v !== (orig[k] || ''));
      sum();
    };
    const advance = el => {
      let r = +el.dataset.r, c = +el.dataset.c;
      if ($('#mDir').value === 'down') { r++; if (r >= students.length) { r = 0; c++; } }
      else { c++; if (c >= dates.length) { c = 0; r++; } }
      focus(cell(r, c));
    };

    box.oninput = e => {
      const el = e.target;
      if (!el.classList.contains('mc')) return;
      const v = el.value.toUpperCase().replace(/[^PAL]/g, '').slice(-1);
      el.value = v;
      setV(el, v);
      if (v) advance(el);
    };
    box.onfocusin = e => { if (e.target.classList.contains('mc')) e.target.select(); };
    box.onkeydown = e => {
      const el = e.target;
      if (!el.classList.contains('mc')) return;
      const r = +el.dataset.r, c = +el.dataset.c, k = e.key;
      let t = null;
      if (k === 'ArrowRight') t = cell(r, c + 1);
      else if (k === 'ArrowLeft') t = cell(r, c - 1);
      else if (k === 'ArrowDown' || k === 'Enter') t = cell(r + 1, c);
      else if (k === 'ArrowUp') t = cell(r - 1, c);
      else if (k === 'Backspace' && !el.value) t = cell(r, c - 1);
      if (t) { e.preventDefault(); focus(t); }
    };
    box.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.fc != null) {
        const d = dates[+b.dataset.fc];
        students.forEach(s => { const k = s.id + '|' + d; if (!vals[k]) vals[k] = 'P'; });
        draw();
      } else if (b.dataset.rc != null) {
        if (dates.length <= 1) return toast('At least one day is needed.', 1);
        dates.splice(+b.dataset.rc, 1);
        draw();
      } else if (b.id === 'mFillAll') {
        students.forEach(s => dates.forEach(d => { const k = s.id + '|' + d; if (!vals[k]) vals[k] = 'P'; }));
        draw();
      } else if (b.classList.contains('m-save')) save();
    };

    const save = () => go(async () => {
      const entries = [];
      students.forEach(s => dates.forEach(d => {
        const k = s.id + '|' + d, v = vals[k];
        if (v && v !== (orig[k] || '')) entries.push({ student_id: s.id, date: d, status: MAP[v] });
      }));
      if (!entries.length) return toast('Nothing new to save.');
      const btns = $$('button', box);
      btns.forEach(x => { x.disabled = true; });
      try {
        await api('/attendance/bulk', 'POST', { ...ids, entries });
        entries.forEach(en => { const k = en.student_id + '|' + en.date; orig[k] = vals[k]; });
        toast('Attendance saved: ' + entries.length + ' entries');
        draw();
      } finally { $$('button', box).forEach(x => { x.disabled = false; }); }
    });

    $('#mOpen').onclick = () => go(async () => {
      if (dirty() && !confirm('You have unsaved changes. Open a new sheet anyway?')) return;
      const a = as[+$('#masg').value], from = $('#mf').value, to = $('#mt').value;
      if (!from || !to) throw new Error('Select both the From and To date.');
      if (from > to) throw new Error('"From" date must not be after "To" date.');
      if (to > today()) throw new Error('Future dates cannot be marked.');
      const skip = $('#mSun').checked, ds = [];
      for (let t = new Date(from + 'T12:00:00'), end = new Date(to + 'T12:00:00'); t <= end; t.setDate(t.getDate() + 1)) {
        if (skip && (t.getDay() === 0 || t.getDay() === 6)) continue;
        ds.push(t.toLocaleDateString('en-CA'));
      }
      if (!ds.length) throw new Error('There are no school days in this range.');
      if (ds.length > 31) throw new Error('Please choose at most 31 days at a time.');
      const q2 = { class_id: a.class_id, section_id: a.section_id, subject_id: a.subject_id };
      const [roster, info] = await Promise.all([
        api('/roster?' + new URLSearchParams({ ...q2, date: today() })),
        api('/attendance-sheet?' + new URLSearchParams({ ...q2, from, to }))
      ]);
      if (!roster.length) { students = []; box.innerHTML = '<div class="card empty">No active students in this section.</div>'; return; }
      ids = q2; sel = a; students = roster; dates = ds; vals = {}; orig = {};
      info.rows.forEach(r => { const v = CODE[r.status] || ''; if (v) { const k = r.student_id + '|' + r.date; orig[k] = v; vals[k] = v; } });
      draw();
    });
  };

  return `<div class="card"><div class="row" style="margin:0">
      <select id="masg">${as.map((a, i) => `<option value="${i}">${esc(a.class)} – ${esc(a.section)} · ${esc(a.subject)} (${a.students})</option>`).join('')}</select>
      <span style="color:var(--mut);font-size:13px">From</span><input type="date" id="mf" value="${weekAgo}" max="${today()}">
      <span style="color:var(--mut);font-size:13px">To</span><input type="date" id="mt" value="${today()}" max="${today()}">
      <label style="display:flex;gap:6px;align-items:center;margin:0;font-weight:500"><input type="checkbox" id="mSun" checked> Skip Saturdays &amp; Sundays</label>
      <select id="mDir" title="Where the cursor goes after you type a letter"><option value="across">After typing: next day</option><option value="down">After typing: next student</option></select>
      <button class="pri" id="mOpen">Open sheet</button></div>
    <p class="hint">Choose the dates (up to 31 days), open the sheet, then type P, A or L for each student. Press × on a day to remove it (for example a holiday).</p></div><div id="mbox"></div>`;
}

async function markPage() {
  S.markDirty = null;
  const as = await api('/teacher/assignments');
  if (!as.length) return markSingle();
  const multi = S.markMode === 'multi';
  const body = multi ? markMulti(as) : await markSingle();
  const tabs = `<div class="tabs"><button type="button" data-mm="single" class="${multi ? '' : 'pri'}">Mark one day</button><button type="button" data-mm="multi" class="${multi ? 'pri' : ''}">Update multiple days (P / A / L)</button></div>`;
  const inner = AFTER.fn;
  AFTER.fn = () => {
    $$('[data-mm]').forEach(b => b.onclick = () => {
      if (b.dataset.mm === (S.markMode || 'single')) return;
      if (S.markDirty && S.markDirty() && !confirm('You have unsaved changes in the sheet. Leave without saving?')) return;
      S.markMode = b.dataset.mm;
      route();
    });
    if (inner) inner();
  };
  return body.replace('</h2></div>', '</h2></div>' + tabs);
}

/* ───────────── admin: attendance records ───────────── */
async function attAll() {
  AFTER.fn = () => {
    const flt = $('#flt');
    linkClassSection(flt);
    const load = () => go(async () => {
      const p = new URLSearchParams();
      $$('[name]', flt).forEach(x => { if (x.value) p.set(x.name, x.value); });
      const rows = await api('/attendance?' + p);
      $('#res').innerHTML = `<div class="card">${table(rows, [
        { h: 'Date', v: r => r.date }, { h: 'Student', v: r => r.student }, { h: 'Class', v: r => r.class + ' / ' + r.section }, { h: 'Subject', v: r => r.subject },
        { h: 'Teacher', v: r => r.teacher || '' },
        { h: 'Status', html: 1, v: r => `<select data-att="${r.id}" class="${r.status}">${statusOpts.map(s => `<option${s === r.status ? ' selected' : ''}>${s}</option>`).join('')}</select>` }
      ], {
        actions: Object.assign(r => `<button class="sm danger" data-act="d" data-id="${r.id}">Delete</button>`, {
          handle: (a, id) => {
            if (!confirm('Delete this attendance record?')) return;
            go(async () => { await api('/attendance/' + id, 'DELETE'); toast('Deleted'); load(); });
          }
        })
      })}</div>${rows.length >= 500 ? '<p style="color:var(--mut)">Showing the latest 500 records. Use filters to narrow down.</p>' : ''}`;
    });
    $('#res').onchange = e => {
      const s = e.target.closest('select[data-att]');
      if (s) go(async () => { await api('/attendance/' + s.dataset.att, 'PUT', { status: s.value }); s.className = s.value; toast('Updated'); });
    };
    $('#go').onclick = load;
    load();
  };
  return `<div class="row"><h2>Attendance records</h2></div><div class="card" id="flt"><div class="row" style="margin:0">
    <select name="class_id"><option value="">All classes</option>${opts('classes').map(([i, n]) => `<option value="${i}">${esc(n)}</option>`).join('')}</select>
    <select name="section_id"><option value="">All sections</option></select>
    <select name="subject_id"><option value="">All subjects</option>${opts('subjects').map(([i, n]) => `<option value="${i}">${esc(n)}</option>`).join('')}</select>
    <span style="color:var(--mut);font-size:13px">From</span><input type="date" name="from"><span style="color:var(--mut);font-size:13px">To</span><input type="date" name="to">
    <button class="pri" id="go">Load</button></div></div><div id="res"></div>`;
}

/* ───────────── admin: attendance (student search + subject-wise view, plus the old all-records view) ───────────── */
async function attAdmin() {
  const tab = S.attTab || 'student';
  const body = tab === 'all' ? await attAll() : await attStudents();
  const tabs = `<div class="tabs"><button type="button" data-at="student" class="${tab === 'student' ? 'pri' : ''}">Student search</button><button type="button" data-at="all" class="${tab === 'all' ? 'pri' : ''}">All records (filters)</button></div>`;
  const inner = AFTER.fn;
  AFTER.fn = () => {
    $$('[data-at]').forEach(b => b.onclick = () => { S.attTab = b.dataset.at; route(); });
    if (inner) inner();
  };
  return body.replace('</h2></div>', '</h2></div>' + tabs);
}

async function attStudents() {
  const studs = await api('/fees/students');
  const th = S.me.threshold;
  const wd = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short' });

  AFTER.fn = () => {
    const pick = $('#spick'), box = $('#sbox'), res = $('#sres');
    let cur = null, summary = [], det = null;
    linkClassSection(pick);

    const results = () => {
      const t = $('#sq').value.toLowerCase().trim().split(/\s+/).filter(Boolean), c = $('[name=class_id]', pick).value, s = $('[name=section_id]', pick).value;
      if (!t.length && !c) return null;
      return studs.filter(x => (!c || String(x.class_id) === c) && (!s || String(x.section_id) === s) &&
        t.every(w => x.name.toLowerCase().includes(w) || String(x.roll_no).toLowerCase().includes(w))).slice(0, 40);
    };
    const drawResults = () => {
      const r = results();
      if (r === null) { res.innerHTML = '<p class="hint" style="margin:0">Type a name or a roll number (either one works), or choose a class.</p>'; return; }
      res.innerHTML = r.length
        ? `<div class="sl">${r.map(x => `<button type="button" class="sr" data-sid="${x.id}"><b>${esc(x.roll_no)}</b><span>${esc(x.name)}</span><small>${esc(nm('classes', x.class_id))} – ${esc(nm('sections', x.section_id))}</small></button>`).join('')}</div>${r.length >= 40 ? '<p class="hint">Showing the first 40 matches. Type more to narrow down.</p>' : ''}`
        : '<p class="hint" style="margin:0">No student found.</p>';
    };
    const choose = x => { cur = x; pick.style.display = 'none'; loadSummary(); };

    const loadSummary = () => go(async () => {
      summary = await api('/attendance/summary?student_id=' + cur.id);
      det = null;
      drawSummary();
    });

    const drawSummary = () => {
      const sum = k => summary.reduce((a, s) => a + (s[k] || 0), 0);
      const P = sum('present'), A = sum('absent'), L = sum('leave'), pct = P + A ? Math.round(1000 * P / (P + A)) / 10 : null;
      const rows = summary.map(s => ({ ...s, id: s.subject_id }));
      box.innerHTML = `<div class="card"><div class="row" style="margin:0"><div style="flex:1"><h3 style="margin:0">${esc(cur.name)}</h3>
          <p style="margin:2px 0 0;color:var(--mut)">Roll no <b>${esc(cur.roll_no)}</b> · Class <b>${esc(nm('classes', cur.class_id))}</b> · Section <b>${esc(nm('sections', cur.section_id))}</b></p></div>
          <button type="button" id="sChange">Change student</button></div></div>
        <div class="g3">${chartCard('Overall attendance', `<div class="dn-wrap">${ring(pct, 'Overall', th)}</div>`, `Required ${th}%`)}
          ${chartCard('Summary', P + A + L ? donut([{ label: 'Present', value: P, c: 'var(--ok)' }, { label: 'Absent', value: A, c: 'var(--bad)' }, { label: 'Leave', value: L, c: 'var(--mut)' }], { center: P + A + L, sub: 'classes' }) : noData('No attendance marked yet.'))}
          ${chartCard('By subject', hbars(summary.filter(s => s.pct != null).map(s => ({ label: s.subject, value: s.pct })), { max: 100, warn: th, line: th, fmt: v => v + '%', empty: 'No attendance marked yet.' }), 'red line = required')}</div>
        <div class="card"><h3>Subject-wise attendance <small style="color:var(--mut);font-weight:400">· open a subject to see and edit every day</small></h3>${table(rows, [
          { h: 'Subject', v: s => s.subject }, { h: 'Teacher', v: s => s.teacher || '—' }, { h: 'Marked', v: s => s.total },
          { h: 'Present', v: s => s.present }, { h: 'Absent', v: s => s.absent }, { h: 'Leave', v: s => s.leave },
          { h: 'Attendance', html: 1, v: s => `<b class="${s.pct == null ? 'Leave' : s.pct < th ? 'Absent' : 'Present'}">${s.pct == null ? '—' : s.pct + '%'}</b>` }
        ], {
          actions: Object.assign(s => `<button class="sm pri" data-act="o" data-id="${s.id}">Open</button>`, { handle: (a, id, s) => openSub(s) })
        })}</div>`;
    };

    const openSub = s => go(async () => {
      const rows = await api('/attendance?' + new URLSearchParams({ student_id: cur.id, subject_id: s.subject_id }));
      det = { s, rows, f: 'all', from: '', to: '' };
      drawDet();
    });

    const drawDet = () => {
      const inRange = det.rows.filter(r => (!det.from || r.date >= det.from) && (!det.to || r.date <= det.to));
      const kind = r => r.status === 'Late' ? 'Present' : r.status;
      const cnt = { Present: 0, Absent: 0, Leave: 0 };
      inRange.forEach(r => { cnt[kind(r)]++; });
      const list = inRange.filter(r => det.f === 'all' || kind(r) === det.f);
      const fb = (k, l, n) => `<button type="button" data-f="${k}" class="${det.f === k ? 'pri' : ''}">${l} (${n})</button>`;
      box.innerHTML = `<div class="card"><div class="row" style="margin:0 0 8px"><button type="button" id="dBack">← All subjects</button>
          <div style="flex:1"><h3 style="margin:0">${esc(det.s.subject)}</h3><small style="color:var(--mut)">${esc(cur.name)} · Roll ${esc(cur.roll_no)}${det.s.teacher ? ' · ' + esc(det.s.teacher) : ''}</small></div></div>
        <div class="row">${fb('all', 'All', inRange.length)}${fb('Present', 'Present', cnt.Present)}${fb('Absent', 'Absent', cnt.Absent)}${fb('Leave', 'Leave', cnt.Leave)}
          <span style="flex:1"></span><span class="mut">From</span><input type="date" id="dfrom" value="${det.from}"><span class="mut">To</span><input type="date" id="dto" value="${det.to}"></div>
        ${list.length ? `<div class="tw"><table><thead><tr><th>Date</th><th>Day</th><th>Marked by</th><th>Status (click to change)</th><th></th></tr></thead><tbody>${list.map(r => `<tr>
          <td data-label="Date">${esc(fmtD(r.date))}</td><td data-label="Day">${esc(wd(r.date))}</td><td data-label="Marked by">${esc(r.teacher || '')}</td>
          <td data-label="Status"><div class="segb" data-id="${r.id}">${['Present', 'Absent', 'Leave'].map(v => `<button type="button" data-v="${v}" class="${kind(r) === v ? 'on' : ''}">${v}</button>`).join('')}</div></td>
          <td class="act" data-label=""><button type="button" class="sm danger" data-del="${r.id}">Delete</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No records for this filter.</div>'}
        ${det.rows.length >= 500 ? '<p class="hint">Showing the latest 500 records. Use the date filter to narrow down.</p>' : ''}</div>`;
    };

    box.onclick = e => {
      const b = e.target.closest('button');
      if (!b || !det && !b.id) return;
      if (b.id === 'sChange') { cur = null; box.innerHTML = ''; pick.style.display = ''; $('#sq').focus(); return; }
      if (b.id === 'dBack') { loadSummary(); return; }
      if (b.dataset.f && det) { det.f = b.dataset.f; drawDet(); return; }
      if (b.dataset.del && det) {
        const id = +b.dataset.del;
        if (!confirm('Delete this attendance record?')) return;
        go(async () => { await api('/attendance/' + id, 'DELETE'); det.rows = det.rows.filter(x => x.id !== id); toast('Deleted'); drawDet(); });
        return;
      }
      if (b.dataset.v && det) {
        const id = +b.closest('.segb').dataset.id, r = det.rows.find(x => x.id === id), v = b.dataset.v;
        if (!r || (r.status === v) || (r.status === 'Late' && v === 'Present')) return;
        go(async () => {
          $$('button', b.closest('.segb')).forEach(x => { x.disabled = true; });
          try { await api('/attendance/' + id, 'PUT', { status: v }); r.status = v; toast('Updated'); }
          finally { drawDet(); }
        });
      }
    };
    box.onchange = e => {
      if (!det) return;
      if (e.target.id === 'dfrom') { det.from = e.target.value; drawDet(); }
      else if (e.target.id === 'dto') { det.to = e.target.value; drawDet(); }
    };

    res.onclick = e => {
      const b = e.target.closest('[data-sid]');
      if (b) choose(studs.find(x => String(x.id) === b.dataset.sid));
    };
    $('#sq').oninput = drawResults;
    $('#sq').onkeydown = e => {
      if (e.key !== 'Enter') return;
      const r = results();
      if (r && r.length === 1) choose(r[0]);
    };
    $('[name=class_id]', pick).addEventListener('change', drawResults);
    $('[name=section_id]', pick).addEventListener('change', drawResults);
    drawResults();
    $('#sq').focus();
  };

  return `<div class="row"><h2>Attendance records</h2></div>
    <div class="card" id="spick"><div class="row" style="margin:0">
      <input id="sq" placeholder="Search by student name or roll number" style="flex:1;min-width:220px" autocomplete="off">
      <select name="class_id"><option value="">All classes</option>${opts('classes').map(([i, n]) => `<option value="${i}">${esc(n)}</option>`).join('')}</select>
      <select name="section_id"><option value="">All sections</option></select></div>
      <div id="sres" style="margin-top:12px"></div></div><div id="sbox"></div>`;
}

/* ───────────── admin: reports ───────────── */
async function reportsPage() {
  const LBL = { daily: 'Date', monthly: 'Month', subject: 'Subject', class: 'Class / section', student: 'Student' };
  AFTER.fn = () => {
    const load = () => go(async () => {
      const g = $('#grp').value, p = new URLSearchParams({ group: g });
      if ($('#from').value) p.set('from', $('#from').value);
      if ($('#to').value) p.set('to', $('#to').value);
      const d = await api('/reports/attendance?' + p);
      $('#res').innerHTML = repChart(g, d) + `<div class="card">${table(d.rows, [
        { h: LBL[g], v: r => r.label }, { h: 'Total', v: r => r.total }, { h: 'Present', v: r => r.present }, { h: 'Absent', v: r => r.absent },
        { h: 'Leave', v: r => r.leave },
        { h: 'Attendance %', html: 1, v: r => r.pct == null ? '—' : `<span class="${r.pct < d.threshold ? 'err' : 'ok'}">${r.pct}%</span>` }
      ])}</div><p style="color:var(--mut)">Leave is excused and not counted. Red = below ${esc(d.threshold)}%.</p>`;
    });
    $('#go').onclick = load;
    load();
  };
  return `<div class="row"><h2>Attendance reports</h2></div><div class="card"><div class="row" style="margin:0">
    <select id="grp"><option value="daily">Daily</option><option value="monthly">Monthly</option><option value="subject">By subject</option><option value="class">By class / section</option><option value="student">By student</option></select>
    <span style="color:var(--mut);font-size:13px">From</span><input type="date" id="from"><span style="color:var(--mut);font-size:13px">To</span><input type="date" id="to">
    <button class="pri" id="go">Show report</button></div></div><div id="res"></div>`;
}

/* ───────────── student: my attendance ───────────── */
async function myAtt() {
  const rows = await api('/my/attendance');
  const th = S.me.threshold;
  const cnt = { P: 0, A: 0, L: 0 }, bySub = {}, byMon = {};
  rows.forEach(r => {
    const m = r.date.slice(0, 7), sb = (bySub[r.subject] = bySub[r.subject] || { p: 0, a: 0 }), mo = (byMon[m] = byMon[m] || { p: 0, a: 0 });
    if (r.status === 'Absent') { cnt.A++; sb.a++; mo.a++; }
    else if (r.status === 'Leave') cnt.L++;
    else { cnt.P++; sb.p++; mo.p++; }
  });
  const pct = (p, a) => p + a ? Math.round(1000 * p / (p + a)) / 10 : null;
  const overallPct = pct(cnt.P, cnt.A);
  const ms = lastMonths(6);
  const ring1 = chartCard('Overall attendance', `<div class="dn-wrap">${ring(overallPct, 'Overall', th)}</div>`, `Required ${th}%`);
  const don = chartCard('Status summary', rows.length ? donut([{ label: 'Present', value: cnt.P, c: 'var(--ok)' }, { label: 'Absent', value: cnt.A, c: 'var(--bad)' }, { label: 'Leave', value: cnt.L, c: 'var(--mut)' }], { center: rows.length, sub: 'classes' }) : noData('No attendance yet.'));
  const line = chartCard('Monthly attendance %', lineChart(ms.map(monLabel), [{ name: 'Attendance %', c: 'var(--btn2)', data: ms.map(m => byMon[m] ? pct(byMon[m].p, byMon[m].a) : null) }],
    { max: 100, line: th, lineLabel: 'Required ' + th + '%', area: 1, fmt: v => v + '%', empty: 'No attendance yet.' }), 'Last 6 months');
  const subj = chartCard('Subject-wise attendance', hbars(Object.keys(bySub).sort().map(s => {
    const v = pct(bySub[s].p, bySub[s].a);
    return { label: s, value: v == null ? 0 : v, txt: v == null ? 'Leave only' : v + '%' };
  }), { max: 100, warn: th, line: th, empty: 'No attendance yet.' }), 'red line = required');
  return `<div class="row"><h2>My attendance</h2></div>
    <div class="g3">${ring1}${don}${subj}</div><div class="g2">${line}</div>
    <div class="card"><h3>Records <small style="color:var(--mut)">(latest 300)</small></h3>${table(rows, [
    { h: 'Date', v: r => r.date }, { h: 'Subject', v: r => r.subject }, { h: 'Status', html: 1, v: r => `<span class="${esc(r.status)}">${esc(r.status)}</span>` }
  ])}</div>`;
}

/* ───────────── notifications ───────────── */
async function notifPage() {
  const n = await api('/notifications');
  AFTER.fn = () => {
    const all = $('#readAll');
    if (all) all.onclick = () => go(async () => { await api('/notifications/read-all', 'POST'); route(); });
    $$('[data-read]').forEach(b => b.onclick = () => go(async () => { await api('/notifications/' + b.dataset.read + '/read', 'POST'); route(); }));
  };
  const unread = n.some(x => !x.read_at);
  return `<div class="row"><h2>Notifications</h2>${unread ? '<button id="readAll">Mark all as read</button>' : ''}</div>` +
    (n.length ? n.map(x => `<div class="card${x.read_at ? '' : ' unread'}"><h3>${esc(x.title)}</h3><p><span class="pill">${esc(x.category || 'General')}</span> <small style="color:var(--mut)">${esc(x.created_at)}</small></p>
      ${x.body ? `<p style="white-space:pre-wrap">${esc(x.body)}</p>` : ''}${x.read_at ? '' : `<button class="sm" data-read="${x.id}">Mark as read</button>`}</div>`).join('')
      : '<div class="card empty">No notifications.</div>');
}

/* ───────────── settings & audit ───────────── */
async function settingsPage() {
  const s = await api('/settings');
  AFTER.fn = () => {
    $('#sf').onsubmit = e => { e.preventDefault(); go(async () => { await api('/settings', 'PUT', { attendance_threshold: $('#th').value }); toast('Saved'); }); };
  };
  return `<div class="row"><h2>Settings</h2></div><div class="card"><form id="sf"><label for="th">Minimum attendance % (students below this are flagged)</label>
    <input id="th" type="number" min="0" max="100" value="${esc(s.attendance_threshold)}" style="max-width:160px"><div style="margin-top:14px"><button class="pri">Save</button></div></form></div>`;
}
async function auditPage() {
  const rows = await api('/audit');
  return `<div class="row"><h2>Audit log</h2></div><div class="card">${table(rows, [
    { h: 'When', v: r => r.at }, { h: 'User', v: r => r.username || '—' }, { h: 'Action', v: r => r.action }, { h: 'Detail', v: r => r.detail || '', wrap: 1 }
  ])}</div>`;
}

/* ───────────── print attendance sheets (admin + teacher) ───────────── */
const CODE = { Present: 'P', Absent: 'A', Leave: 'L', Late: 'P' }; // an old "Late" row (if any) counts as present
const BLANK = 10;     // empty date columns on the hand-written blank sheet
const PER_PAGE = 15;  // date columns per printed page in the record (more dates => more pages)
const shortD = s => new Date(s + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

/* Fallback for an OLD server without /attendance-sheet: scans the chosen days with the existing /roster endpoint
   (status is null on days where nothing was marked). Slow, so the range is limited. */
async function recordFallback(ids, from, to) {
  const days = [];
  for (let t = new Date(from + 'T00:00:00'), end = new Date(to + 'T00:00:00'); t <= end; t.setDate(t.getDate() + 1)) days.push(t.toLocaleDateString('en-CA'));
  if (days.length > 93) throw new Error('The server is not updated yet, so the range can be at most 93 days. Update server.js or choose a shorter range.');
  const got = [];
  for (let i = 0; i < days.length; i += 8) {
    const part = await Promise.all(days.slice(i, i + 8).map(d =>
      api('/roster?' + new URLSearchParams({ ...ids, date: d })).then(rows => ({ d, rows }))));
    got.push(...part);
  }
  const marked = got.filter(g => g.rows.some(r => r.status));
  const rows = [];
  marked.forEach(g => g.rows.forEach(r => { if (r.status) rows.push({ student_id: r.id, date: g.d, status: r.status }); }));
  return { dates: marked.map(g => g.d), rows, teacher: null };
}

/* gathers students (roll order), teacher name and, for "record", the marked dates inside [from, to] */
async function sheetData(sel, mode, range) {
  const ids = { class_id: sel.class_id, section_id: sel.section_id, subject_id: sel.subject_id };
  const roster = await api('/roster?' + new URLSearchParams({ ...ids, date: today() }));
  const students = roster.map(r => ({ id: r.id, roll_no: r.roll_no, name: r.name }));
  if (!students.length) throw new Error('No active students found in this class/section.');

  let info = null;
  if (mode === 'record') {
    try { info = await api('/attendance-sheet?' + new URLSearchParams({ ...ids, from: range.from, to: range.to })); }
    catch (e) { if (e.status === 404) info = await recordFallback(ids, range.from, range.to); else throw e; }
  }

  let teacher = info && info.teacher ? info.teacher : S.me.name;
  if (!(info && info.teacher) && S.me.role !== 'teacher') {
    const t = (await api('/r/teaching')).find(x => String(x.class_id) === String(sel.class_id) && String(x.section_id) === String(sel.section_id) && String(x.subject_id) === String(sel.subject_id));
    teacher = t ? (nm('teachers', t.teacher_id) || '—') : '— (not assigned)';
  }

  let dates;
  if (mode === 'record') {
    if (!info.dates.length) throw new Error('No attendance was marked between these dates for this class/subject.');
    dates = info.dates;
    const marks = {};
    info.rows.forEach(r => { (marks[r.student_id] = marks[r.student_id] || {})[r.date] = CODE[r.status] || ''; });
    students.forEach(s => {
      const m = marks[s.id] || {};
      s.cells = dates.map(d => m[d] || '');
    });
  } else {
    dates = Array(BLANK).fill('');
    students.forEach(s => { s.cells = Array(BLANK).fill(''); });
  }
  return { students, teacher, dates, sel, mode, range };
}

const sheetTitle = mode => mode === 'record' ? 'ATTENDANCE RECORD' : 'ATTENDANCE SHEET';
const sheetFile = d => `${d.mode === 'record' ? 'attendance-record' : 'attendance-sheet'}_${d.sel.cls}-${d.sel.sec}_${d.sel.subj}`.replace(/[^\w.-]+/g, '_') + '.xlsx';
const legendText = mode => mode === 'record' ? 'P = Present   A = Absent   L = Leave' : 'Write: P = Present   A = Absent   L = Leave';
const periodText = d => d.mode === 'record' ? `Period: ${fmtD(d.range.from)} to ${fmtD(d.range.to)}` : '';

/* ---- Excel (.xlsx): every date in one sheet ---- */
function toExcel(d) {
  if (typeof XLSX === 'undefined') throw new Error('Excel library not loaded. Check your internet connection.');
  const W = 3 + d.dates.length;
  const pad = a => a.concat(Array(Math.max(0, W - a.length)).fill(''));
  const aoa = [
    pad([COLLEGE]),
    pad([sheetTitle(d.mode)]),
    pad([`Class: ${d.sel.cls}     Section: ${d.sel.sec}     Subject: ${d.sel.subj}`]),
    pad([`Teacher: ${d.teacher}${d.mode === 'record' ? '     ' + periodText(d) : ''}`]),
    Array(W).fill(''),
    ['Sr. No', 'Roll No', 'Student Name', ...d.dates.map(x => (x ? shortD(x) : ''))],
    ...d.students.map((s, i) => [i + 1, s.roll_no, s.name, ...s.cells]),
    Array(W).fill(''),
    pad([legendText(d.mode)]),
    pad(['Teacher Signature: ____________________'])
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const last = aoa.length;
  ws['!merges'] = [0, 1, 2, 3, last - 2, last - 1].map(r => ({ s: { r, c: 0 }, e: { r, c: Math.max(W - 1, 4) } }));
  ws['!cols'] = [{ wch: 7 }, { wch: 9 }, { wch: 30 }, ...Array(d.dates.length).fill({ wch: 8 })];
  ws['!margins'] = { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Attendance');
  XLSX.writeFile(wb, sheetFile(d));
}

/* ---- browser print (A4 landscape). Many dates are split into several pages, names repeat on each ---- */
function printHtml(d) {
  const per = d.mode === 'record' ? PER_PAGE : BLANK;
  const chunks = [];
  for (let i = 0; i < d.dates.length; i += per) chunks.push([i, Math.min(i + per, d.dates.length)]);
  const pages = chunks.map(([a, b], pi) => {
    const head = d.dates.slice(a, b).map(x => `<th class="d">${x ? esc(shortD(x)) : ''}</th>`).join('');
    const body = d.students.map((s, i) =>
      `<tr><td>${i + 1}</td><td>${esc(s.roll_no)}</td><td class="n">${esc(s.name)}</td>${s.cells.slice(a, b).map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('');
    const pg = chunks.length > 1 ? ` (Page ${pi + 1} of ${chunks.length})` : '';
    return `<section class="pg">
      <h1>${esc(COLLEGE)}</h1><h2>${sheetTitle(d.mode)}${pg}</h2>
      <div class="meta"><span>Class: ${esc(d.sel.cls)} &nbsp;&nbsp; Section: ${esc(d.sel.sec)}</span><span>Subject: ${esc(d.sel.subj)}</span></div>
      <div class="meta"><span>Teacher: ${esc(d.teacher)}</span><span>${d.mode === 'record' ? esc(periodText(d)) : 'Printed: ' + fmtD(today())}</span></div>
      <table><colgroup><col style="width:9mm"><col style="width:16mm"><col style="width:58mm">${'<col>'.repeat(b - a)}</colgroup>
        <thead><tr><th>Sr.</th><th>Roll No</th><th>Student Name</th>${head}</tr></thead><tbody>${body}</tbody></table>
      <div class="foot"><span>${esc(legendText(d.mode))}</span><span>Teacher Signature: ____________________</span></div>
    </section>`;
  }).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(sheetTitle(d.mode))}</title><style>
    @page{size:A4 landscape;margin:10mm}
    body{font-family:Arial,Helvetica,sans-serif;color:#000;margin:0}
    .pg{page-break-after:always}
    .pg:last-child{page-break-after:auto}
    h1{text-align:center;font-size:19px;margin:0 0 2px}
    h2{text-align:center;font-size:14px;margin:0 0 8px;letter-spacing:1px}
    .meta{display:flex;justify-content:space-between;font-size:12px;font-weight:bold;margin:3px 0}
    table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:11px;margin-top:6px}
    th,td{border:1px solid #000;text-align:center;height:7.5mm;padding:0 3px;overflow:hidden}
    th{background:#e6e6e6}
    th.d{height:11mm}
    td.n{text-align:left;white-space:nowrap}
    thead{display:table-header-group}
    tr{page-break-inside:avoid}
    .foot{display:flex;justify-content:space-between;font-size:11px;margin-top:10px}
  </style></head><body>${pages}</body></html>`;
}
function printDoc(html) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const w = f.contentWindow;
  w.document.open(); w.document.write(html); w.document.close();
  w.onafterprint = () => f.remove();
  setTimeout(() => { w.focus(); w.print(); }, 300);
}

/* ---- page ---- */
async function printPage() {
  const isT = S.me.role === 'teacher';
  let as = [];
  if (isT) {
    as = await api('/teacher/assignments');
    if (!as.length) return `<div class="row"><h2>Print attendance</h2></div><div class="card empty">You have no classes assigned yet. Please ask the administrator to assign your subjects.</div>`;
  }

  AFTER.fn = () => {
    const box = $('#pbox');
    if (!isT) linkClassSection(box);
    const pick = () => {
      if (isT) {
        const a = as[+$('#asg').value];
        return { class_id: a.class_id, section_id: a.section_id, subject_id: a.subject_id, cls: a.class, sec: a.section, subj: a.subject };
      }
      const c = $('[name=class_id]', box).value, s = $('[name=section_id]', box).value, u = $('[name=subject_id]', box).value;
      if (!c || !s || !u) throw new Error('Select class, section and subject first.');
      return { class_id: c, section_id: s, subject_id: u, cls: nm('classes', c), sec: nm('sections', s), subj: nm('subjects', u) };
    };
    $$('[data-pr]', box).forEach(b => b.onclick = () => go(async () => {
      const [mode, out] = b.dataset.pr.split('-');
      const sel = pick();
      let range = null;
      if (mode === 'record') {
        const from = $('#rf').value, to = $('#rt').value;
        if (!from || !to) throw new Error('Select both the From and To date.');
        if (from > to) throw new Error('"From" date must not be after "To" date.');
        range = { from, to };
      }
      b.disabled = true;
      try {
        const d = await sheetData(sel, mode, range);
        if (out === 'print') printDoc(printHtml(d)); else toExcel(d);
      } finally { b.disabled = false; }
    }));
  };

  const chooser = isT
    ? `<select id="asg">${as.map((a, i) => `<option value="${i}">${esc(a.class)} – ${esc(a.section)} · ${esc(a.subject)} (${a.students})</option>`).join('')}</select>`
    : `<select name="class_id"><option value="">— Class —</option>${opts('classes').map(([i, n]) => `<option value="${i}">${esc(n)}</option>`).join('')}</select>
       <select name="section_id"><option value="">— Section —</option></select>
       <select name="subject_id"><option value="">— Subject —</option>${opts('subjects').map(([i, n]) => `<option value="${i}">${esc(n)}</option>`).join('')}</select>`;

  return `<div class="row"><h2>Print attendance</h2></div>
  <div class="card" id="pbox">
    <div class="row" style="margin:0 0 16px">${chooser}</div>
    <h3>Attendance Sheet <small style="color:var(--mut)">(blank, 10 empty date columns, for hard-copy marking)</small></h3>
    <div class="row" style="margin:0 0 20px"><button class="pri" data-pr="sheet-print">Print Attendance Sheet</button><button data-pr="sheet-excel">Download Excel</button></div>
    <h3>Attendance Record <small style="color:var(--mut)">(filled from the system, only days attendance was marked)</small></h3>
    <div class="row" style="margin:0 0 10px"><span style="color:var(--mut);font-size:13px">From</span><input type="date" id="rf" value="${today().slice(0, 8)}01" max="${today()}"><span style="color:var(--mut);font-size:13px">To</span><input type="date" id="rt" value="${today()}" max="${today()}"></div>
    <div class="row" style="margin:0"><button class="pri" data-pr="record-print">Print Attendance Record</button><button data-pr="record-excel">Download Excel</button></div>
  </div>`;
}

/* ═════════════════════════ FEES & FINES ═════════════════════════ */
const feeStatus = r => r.balance <= 0 ? 'Paid' : r.paid > 0 ? 'Partial' : 'Unpaid';
const feeStatusHtml = r => { const s = feeStatus(r); return `<span class="${s === 'Paid' ? 'Present' : s === 'Partial' ? 'Late' : 'Absent'}">${s}</span>`; };
const kindPill = k => `<span class="pill ${k === 'Fine' ? 'High' : ''}">${esc(k)}</span>`;

function receiptHtml(r, p) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>Fee receipt</title><style>
    @page{size:A5 landscape;margin:10mm}
    body{font-family:Arial,Helvetica,sans-serif;color:#000;margin:0}
    .box{border:2px solid #000;padding:14px 18px}
    h1{text-align:center;font-size:18px;margin:0}h2{text-align:center;font-size:13px;letter-spacing:2px;margin:4px 0 12px}
    .r{display:flex;justify-content:space-between;font-size:13px;margin:6px 0}
    table{width:100%;border-collapse:collapse;margin:10px 0;font-size:13px}
    th,td{border:1px solid #000;padding:6px 8px;text-align:left}th{background:#e6e6e6}
    .sig{display:flex;justify-content:space-between;margin-top:34px;font-size:12px}
  </style></head><body><div class="box">
    <h1>${esc(COLLEGE)}</h1><h2>FEE RECEIPT</h2>
    <div class="r"><span>Receipt No: <b>RCP-${esc(p.id)}</b></span><span>Date: <b>${esc(fmtD(p.paid_at))}</b></span></div>
    <div class="r"><span>Student: <b>${esc(r.student)}</b></span><span>Roll No: <b>${esc(r.roll_no)}</b></span><span>Class: <b>${esc(r.class)} – ${esc(r.section)}</b></span></div>
    <table><thead><tr><th>Description</th><th>Type</th><th>Method</th><th>Amount received</th></tr></thead>
    <tbody><tr><td>${esc(r.title)}</td><td>${esc(r.kind)}</td><td>${esc(p.method || '')}</td><td><b>${esc(rs(p.amount))}</b></td></tr></tbody></table>
    <div class="r"><span>Total: ${esc(rs(r.amount))}</span><span>Paid so far: ${esc(rs(r.paid))}</span><span>Balance: ${esc(rs(r.balance))}</span></div>
    <div class="sig"><span>Received by: ${esc(p.receiver || '')}</span><span>Signature / Stamp: ____________________</span></div>
  </div></body></html>`;
}

async function histDlg(r) {
  const p = await api('/fees/' + r.id + '/payments');
  const d = showDlg(`<h3>${esc(r.title)} — ${esc(r.student)}</h3>
    <p>${kindPill(r.kind)} Amount <b>${rs(r.amount)}</b> · Paid <b>${rs(r.paid)}</b> · Balance <b>${rs(r.balance)}</b>${r.note ? '<br><small style="color:var(--mut)">' + esc(r.note) + '</small>' : ''}</p>
    ${p.length ? `<div class="tw"><table><thead><tr><th>Date</th><th>Amount</th><th>Method</th><th>Received by</th><th></th></tr></thead><tbody>${p.map((x, i) =>
      `<tr><td data-label="Date">${esc(fmtD(x.paid_at))}</td><td data-label="Amount">${esc(rs(x.amount))}</td><td data-label="Method">${esc(x.method || '')}</td><td data-label="Received by">${esc(x.receiver || '')}</td>
      <td class="act" data-label=""><button type="button" class="sm" data-rc="${i}">Print receipt</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">No payments received yet.</p>'}
    <div class="row" style="margin:16px 0 0;justify-content:flex-end"><button type="button" class="cancel">Close</button></div>`);
  $('.cancel', d).onclick = () => d.close();
  $$('[data-rc]', d).forEach(b => b.onclick = () => printDoc(receiptHtml(r, p[+b.dataset.rc])));
}

async function feesPage() {
  const staff = await api('/fees/students');
  S.ff = S.ff || { class_id: '', section_id: '', kind: '', status: '', q: '' };
  let rows = [];

  const filtered = () => {
    const t = (S.ff.q || '').toLowerCase().trim();
    return rows.filter(r => !t || (r.student + ' ' + r.roll_no + ' ' + r.title).toLowerCase().includes(t));
  };
  const cols = [
    { h: 'Date', v: r => day10(r.created_at) },
    { h: 'Student', v: r => r.student },
    { h: 'Roll', v: r => r.roll_no },
    { h: 'Class', v: r => r.class + ' – ' + r.section },
    { h: 'Type', html: 1, v: r => kindPill(r.kind) },
    { h: 'Title', v: r => r.title, wrap: 1 },
    { h: 'Amount', v: r => r.amount },
    { h: 'Paid', v: r => r.paid },
    { h: 'Balance', v: r => r.balance },
    { h: 'Due', v: r => r.due_date || '' },
    { h: 'Status', html: 1, v: r => feeStatusHtml(r) },
    { h: 'Added by', v: r => r.by_name || '' }
  ];
  const actions = Object.assign(
    r => `${r.balance > 0 ? `<button class="sm pri" data-act="pay" data-id="${r.id}">Receive</button> ` : ''}<button class="sm" data-act="h" data-id="${r.id}">History</button>
      <button class="sm" data-act="e" data-id="${r.id}">Edit</button>${r.paid === 0 ? ` <button class="sm danger" data-act="d" data-id="${r.id}">Delete</button>` : ''}`,
    {
      handle: (a, id, r) => {
        if (a === 'pay') return form(`Receive payment · ${r.student} · ${r.title}`,
          [['amount', `Amount (Rs) — balance ${rs(r.balance)}`, 'number'], ['paid_at', 'Date', 'date'],
            ['method', 'Method', 'select', { opts: pairs(['Cash', 'Bank deposit', 'Online', 'Cheque']), noblank: 1 }], ['note', 'Note (optional)']],
          { amount: r.balance, paid_at: today(), method: 'Cash' }, v => api(`/fees/${r.id}/pay`, 'POST', v));
        if (a === 'h') return go(() => histDlg(r));
        if (a === 'e') return form(`Edit · ${r.student}`,
          [['title', 'Title'], ['amount', 'Amount (Rs)', 'number'], ['due_date', 'Due date (optional)', 'date'], ['note', 'Note (optional)', 'textarea']],
          r, v => api(`/fees/${r.id}`, 'PUT', v));
        if (a === 'd') {
          if (!confirm(`Delete "${r.title}" for ${r.student}?`)) return;
          return go(async () => { await api(`/fees/${r.id}`, 'DELETE'); toast('Deleted'); route(); });
        }
      }
    });

  const addFee = bulk => {
    const fs = [['class_id', 'Class', 'select', { opts: opts('classes') }],
      ['section_id', bulk ? 'Section (blank = whole class)' : 'Section', 'select', { opts: [] }]];
    if (!bulk) fs.push(['student_id', 'Student', 'select', { opts: [] }]);
    fs.push(['kind', 'Type', 'select', { opts: pairs(['Fee', 'Fine']), noblank: 1 }], ['title', 'Title (e.g. Tuition fee – March)'], ['amount', 'Amount (Rs)', 'number'],
      ['due_date', 'Due date (optional)', 'date'], ['note', 'Note (optional)', 'textarea']);
    const f = form(bulk ? 'Add fee / fine to a whole class or section' : 'Add fee / fine for a student', fs, { kind: 'Fee' }, v => {
      if (bulk && !confirm('This will be added for EVERY active student in the selection. Continue?')) throw new Error('Cancelled — nothing was added.');
      return api(bulk ? '/fees/bulk' : '/fees', 'POST', v);
    });
    linkClassSection(f);
    if (!bulk) {
      const c = $('[name=class_id]', f), s = $('[name=section_id]', f), st = $('[name=student_id]', f);
      const fill = () => {
        const l = !c.value ? [] : staff.filter(x => String(x.class_id) === c.value && (!s.value || String(x.section_id) === s.value));
        st.innerHTML = '<option value="">— Select —</option>' + l.map(x => `<option value="${x.id}">${esc(x.roll_no)} – ${esc(x.name)}</option>`).join('');
      };
      c.addEventListener('change', fill);
      s.addEventListener('change', fill);
      fill();
    }
  };

  AFTER.fn = () => {
    const flt = $('#flt');
    $('[name=class_id]', flt).value = S.ff.class_id || '';
    flt._vals = { section_id: S.ff.section_id };
    linkClassSection(flt);
    ['kind', 'status', 'q'].forEach(k => { $('[name=' + k + ']', flt).value = S.ff[k] || ''; });

    const render = () => {
      const v = filtered();
      const sum = v.reduce((a, r) => ({ a: a.a + r.amount, p: a.p + r.paid, b: a.b + r.balance }), { a: 0, p: 0, b: 0 });
      const stc = { Paid: 0, Partial: 0, Unpaid: 0 };
      v.forEach(r => { stc[feeStatus(r)]++; });
      $('#res').innerHTML = (v.length ? `<div class="g2">
        ${chartCard('Collection', sum.a ? donut([{ label: 'Collected', value: sum.p, c: 'var(--ok)' }, { label: 'Outstanding', value: sum.b, c: 'var(--bad)' }], { center: Math.round(100 * sum.p / sum.a) + '%', sub: 'collected', money: 1 }) : noData('Nothing to show.'), 'Current filter')}
        ${chartCard('Records by status', donut([{ label: 'Paid', value: stc.Paid, c: 'var(--ok)' }, { label: 'Partial', value: stc.Partial, c: 'var(--gold)' }, { label: 'Unpaid', value: stc.Unpaid, c: 'var(--bad)' }], { center: v.length, sub: 'records' }), 'Current filter')}</div>` : '') + `<div class="card"><p style="margin:0 0 10px"><b>${v.length}</b> records · Amount <b>${rs(sum.a)}</b> · Paid <b class="Present">${rs(sum.p)}</b> · Balance <b class="Absent">${rs(sum.b)}</b></p>${table(v, cols, { actions })}</div>`;
    };
    const load = () => go(async () => {
      $$('[name]', flt).forEach(x => { S.ff[x.name] = x.value; });
      const p = new URLSearchParams();
      ['class_id', 'section_id', 'kind', 'status'].forEach(k => { if (S.ff[k]) p.set(k, S.ff[k]); });
      rows = await api('/fees?' + p);
      render();
    });
    $('#go').onclick = load;
    $('[name=q]', flt).oninput = e => { S.ff.q = e.target.value; render(); };
    $('#add').onclick = () => addFee(false);
    $('#bulk').onclick = () => addFee(true);
    $('#xl').onclick = () => go(async () => {
      const v = filtered();
      if (!v.length) throw new Error('Nothing to export. Load records first.');
      exportXlsx('fee-records.xlsx', 'Fees', [[COLLEGE], ['FEE & FINE RECORDS'], [], feeHead, ...v.map(feeLine)]);
    });
    $('#pr').onclick = () => go(async () => {
      const v = filtered();
      if (!v.length) throw new Error('Nothing to print. Load records first.');
      printTable('FEE & FINE RECORDS', [`Records: ${v.length} · Balance: ${rs(v.reduce((a, r) => a + r.balance, 0))}`], feeHead, v.map(feeLine));
    });
    load();
  };
  const feeHead = ['Sr', 'Date', 'Student', 'Roll', 'Class', 'Type', 'Title', 'Amount', 'Paid', 'Balance', 'Due', 'Status', 'Added by'];
  const feeLine = (r, i) => [i + 1, day10(r.created_at), r.student, r.roll_no, r.class + ' – ' + r.section, r.kind, r.title, r.amount, r.paid, r.balance, r.due_date || '', feeStatus(r), r.by_name || ''];

  return `<div class="row"><h2>Fees &amp; fines</h2><button class="pri" id="add">+ Fee / Fine</button><button id="bulk">Bulk for class</button><button id="xl">Excel</button><button id="pr">Print</button></div>
  <div class="card" id="flt"><div class="row" style="margin:0">
    <select name="class_id"><option value="">All classes</option>${opts('classes').map(([i, n]) => `<option value="${i}">${esc(n)}</option>`).join('')}</select>
    <select name="section_id"><option value="">All sections</option></select>
    <select name="kind"><option value="">Fee &amp; Fine</option><option value="Fee">Fees only</option><option value="Fine">Fines only</option></select>
    <select name="status"><option value="">All status</option><option value="open">Outstanding</option><option value="paid">Paid</option></select>
    <input name="q" placeholder="Search name / roll / title" style="min-width:180px">
    <button class="pri" id="go">Load</button></div></div><div id="res"></div>`;
}

/* ───────────── teacher: fines (class incharge) ───────────── */
async function finesPage() {
  const [inc, studs, fines] = await Promise.all([api('/incharge'), api('/incharge/students'), api('/fines')]);
  if (!inc.length) return `<div class="row"><h2>Fines</h2></div><div class="card empty">You are not assigned as a class incharge yet. Please ask the administrator.</div>`;

  AFTER.fn = () => {
    $('#add').onclick = () => {
      const f = form('Impose a fine', [
        ['sec', 'Class / section', 'select', { opts: inc.map(i => [i.class_id + '-' + i.section_id, i.class + ' – ' + i.section]), noblank: 1 }],
        ['student_id', 'Student', 'select', { opts: [] }],
        ['title', 'Fine for (e.g. Late arrival, Uniform)'],
        ['amount', 'Amount (Rs)', 'number'],
        ['note', 'Remarks (optional)', 'textarea']
      ], {}, v => api('/fines', 'POST', { student_id: v.student_id, title: v.title, amount: v.amount, note: v.note }));
      const sec = $('[name=sec]', f), st = $('[name=student_id]', f);
      const fill = () => {
        const [c, s] = sec.value.split('-');
        st.innerHTML = '<option value="">— Select —</option>' + studs.filter(x => String(x.class_id) === c && String(x.section_id) === s)
          .map(x => `<option value="${x.id}">${esc(x.roll_no)} – ${esc(x.name)}</option>`).join('');
      };
      sec.addEventListener('change', fill);
      fill();
    };
  };

  const t = table(fines, [
    { h: 'Date', v: r => day10(r.created_at) }, { h: 'Student', v: r => r.student }, { h: 'Roll', v: r => r.roll_no }, { h: 'Class', v: r => r.class + ' – ' + r.section },
    { h: 'Fine for', v: r => r.title, wrap: 1 }, { h: 'Amount', v: r => r.amount }, { h: 'Paid', v: r => r.paid }, { h: 'Balance', v: r => r.balance },
    { h: 'Status', html: 1, v: r => feeStatusHtml(r) }, { h: 'Imposed by', v: r => r.by_name || '' }
  ], {
    actions: Object.assign(r => r.paid === 0 && r.created_by === S.me.id ? `<button class="sm danger" data-act="d" data-id="${r.id}">Remove</button>` : '', {
      handle: (a, id, r) => {
        if (!confirm(`Remove the fine "${r.title}" for ${r.student}?`)) return;
        go(async () => { await api('/fines/' + id, 'DELETE'); toast('Removed'); route(); });
      }
    })
  });
  return `<div class="row"><h2>Fines</h2><button class="pri" id="add">+ Impose fine</button></div>
    <p style="color:var(--mut);margin:-4px 0 14px">You are class incharge of: <b>${inc.map(i => esc(i.class) + ' – ' + esc(i.section)).join(', ')}</b>. The student is notified and the fee office collects the fine.</p>
    <div class="card">${t}</div>`;
}

/* ───────────── student: my fees ───────────── */
async function myFeesPage() {
  const d = await api('/my/fees');
  const out = d.charges.reduce((a, c) => a + Math.max(0, c.balance), 0), paid = d.charges.reduce((a, c) => a + c.paid, 0);
  const t = table(d.charges, [
    { h: 'Type', html: 1, v: r => kindPill(r.kind) }, { h: 'Title', v: r => r.title, wrap: 1 }, { h: 'Amount', v: r => r.amount }, { h: 'Paid', v: r => r.paid },
    { h: 'Balance', v: r => r.balance }, { h: 'Due', v: r => r.due_date || '' }, { h: 'Status', html: 1, v: r => feeStatusHtml(r) }, { h: 'Added', v: r => day10(r.created_at) }
  ]);
  const p = table(d.payments, [{ h: 'Date', v: r => r.paid_at }, { h: 'For', v: r => r.title, wrap: 1 }, { h: 'Amount', v: r => r.amount }, { h: 'Method', v: r => r.method || '' }]);
  return `<div class="row"><h2>My fees</h2></div>
    <div class="grid">${statCards([['Outstanding', rs(out), ''], ['Total paid', rs(paid), '']])}</div>
    <div class="g2">${chartCard('Paid vs outstanding', (out + paid) ? donut([{ label: 'Paid', value: paid, c: 'var(--ok)' }, { label: 'Outstanding', value: out, c: 'var(--bad)' }], { center: Math.round(100 * paid / (out + paid)) + '%', sub: 'paid', money: 1 }) : noData('No fees or fines.'))}
    ${chartCard('Fees vs fines', hbars(['Fee', 'Fine'].map(k => { const c = d.charges.filter(x => x.kind === k), t = c.reduce((a, x) => a + x.amount, 0), p = c.reduce((a, x) => a + x.paid, 0); return { label: k === 'Fine' ? 'Fines' : 'Fees', value: t ? Math.round(1000 * p / t) / 10 : 0, txt: rs(p) + ' / ' + rs(t), c: k === 'Fine' ? 'var(--gold)' : 'var(--btn2)' }; }), { max: 100 }), 'paid of total')}</div>
    <div class="card"><h3>Fees &amp; fines</h3>${t}</div>
    <div class="card"><h3>Payments received</h3>${p}</div>`;
}

/* ═════════════════════════ FORMS (admission / custom) ═════════════════════════ */
const FT = [['text', 'Short text'], ['textarea', 'Long text'], ['number', 'Number'], ['date', 'Date'], ['select', 'Dropdown (choices)'], ['cnic', 'CNIC / B-Form'], ['phone', 'Phone number'], ['email', 'Email']];
const PRESETS = [
  ['student_name', 'Student Name', 'text', 1],
  ['father_name', "Father's Name", 'text', 1],
  ['cnic', 'CNIC / B-Form No', 'cnic', 1],
  ['dob', 'Date of Birth', 'date', 1],
  ['board_reg', 'Board Registration No', 'text', 0],
  ['roll_no', 'College Roll No', 'text', 0],
  ['matric_roll', 'Matric Roll No', 'text', 0],
  ['matric_marks', 'Matric Marks Obtained', 'number', 0],
  ['phone', 'Student Mobile No', 'phone', 0],
  ['guardian_phone', 'Guardian Contact No', 'phone', 1],
  ['email', 'Email Address', 'email', 0],
  ['address', 'Residential Address', 'textarea', 1],
  ['group', 'Subject Group', 'select', 1, ['Pre-Medical', 'Pre-Engineering', 'ICS', 'Commerce', 'Arts']]
];

function openBuilder(fm) {
  const edit = !!(fm && fm.id), locked = edit && fm.responses > 0, sent = edit && fm.status !== 'Draft';
  let n = 0;
  const nid = () => 'q' + Date.now().toString(36) + (++n);
  const fields = ((fm && fm.fields) || []).map(f => ({ ...f, options: (f.options || []).join(', ') }));
  const row = (f, i) => `<div class="fb-row" data-i="${i}">
    <span class="fb-n">${i + 1}</span>
    <input data-k="label" value="${esc(f.label)}" placeholder="Field title">
    <select data-k="type">${FT.map(([k, l]) => `<option value="${k}"${f.type === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
    <label class="fb-r"><input type="checkbox" data-k="required"${f.required ? ' checked' : ''}> Required</label>
    <span class="fb-ops"><button type="button" class="sm" data-m="up" title="Move up">↑</button><button type="button" class="sm" data-m="dn" title="Move down">↓</button><button type="button" class="sm danger" data-m="rm" title="Remove">✕</button></span>
    ${f.type === 'select' ? `<input class="fb-o" data-k="options" value="${esc(f.options)}" placeholder="Choices separated by comma, e.g. Pre-Medical, ICS, Commerce">` : ''}
  </div>`;

  const d = showDlg(`<form novalidate><h3>${edit ? 'Edit form' : 'Create form'}</h3>
    <div><label>Form title</label><input name="title" value="${esc(fm ? fm.title : '')}" placeholder="e.g. Board Admission Form 2026"></div>
    <div><label>Instructions / description (optional)</label><textarea name="description" rows="3">${esc(fm ? fm.description || '' : '')}</textarea></div>
    <div class="two"><div><label>Send to class</label><select name="class_id"${sent ? ' disabled' : ''}><option value="">— Select —</option>${opts('classes').map(([i, nme]) => `<option value="${i}"${fm && String(fm.class_id) === String(i) ? ' selected' : ''}>${esc(nme)}</option>`).join('')}</select></div>
    <div><label>Section</label><select name="section_id"${sent ? ' disabled' : ''}><option value="">All sections</option></select></div></div>
    <div><label>Last date to fill (optional)</label><input type="date" name="deadline" value="${esc(fm ? fm.deadline || '' : '')}"></div>
    <h4>Form fields</h4>
    ${locked ? '<p class="warn">Students have already submitted this form, so its fields are locked. Create a new form for different fields.</p>' : ''}
    <div id="fbBox"></div>
    ${locked ? '' : `<select id="fbAdd"><option value="">+ Add a field…</option>${PRESETS.map(p => `<option value="${p[0]}">${esc(p[1])}</option>`).join('')}<option value="custom">Custom field (your own title)</option></select>`}
    <div class="err" role="alert"></div>
    <div class="row" style="margin:16px 0 0;justify-content:flex-end"><button type="button" class="cancel">Cancel</button>
      <button type="submit" id="saveD">${sent ? 'Save changes' : 'Save as draft'}</button>${sent ? '' : '<button type="button" class="pri" id="saveP">Save &amp; send to students</button>'}</div></form>`, 'wide');

  const f = $('form', d), box = $('#fbBox', d), err = $('.err', d);
  f._vals = { section_id: fm && fm.section_id };
  linkClassSection(f);
  const draw = () => {
    box.innerHTML = fields.map(row).join('') || '<p style="color:var(--mut)">No fields yet. Add fields from the list below.</p>';
  };
  draw();
  if (locked) { box.style.pointerEvents = 'none'; box.style.opacity = '.6'; }

  const upd = e => {
    const r = e.target.closest('.fb-row'), k = e.target.dataset.k;
    if (!r || !k) return;
    fields[+r.dataset.i][k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (k === 'type' && e.type === 'change') draw();
  };
  box.addEventListener('input', upd);
  box.addEventListener('change', upd);
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    const i = +b.closest('.fb-row').dataset.i, m = b.dataset.m;
    if (m === 'rm') fields.splice(i, 1);
    else {
      const j = m === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= fields.length) return;
      [fields[i], fields[j]] = [fields[j], fields[i]];
    }
    draw();
  });
  const add = $('#fbAdd', d);
  if (add) add.onchange = e => {
    const v = e.target.value;
    e.target.value = '';
    if (!v) return;
    if (v === 'custom') fields.push({ id: nid(), key: null, label: '', type: 'text', required: false, options: '' });
    else {
      const p = PRESETS.find(x => x[0] === v);
      fields.push({ id: nid(), key: p[0], label: p[1], type: p[2], required: !!p[3], options: (p[4] || []).join(', ') });
    }
    draw();
    box.lastElementChild && box.lastElementChild.scrollIntoView({ block: 'nearest' });
  };

  $('.cancel', d).onclick = () => d.close();
  const save = async publish => {
    err.textContent = '';
    const btns = $$('button', d);
    btns.forEach(b => { b.disabled = true; });
    try {
      const body = {
        title: $('[name=title]', f).value, description: $('[name=description]', f).value,
        class_id: $('[name=class_id]', f).value, section_id: $('[name=section_id]', f).value, deadline: $('[name=deadline]', f).value,
        fields: fields.map(({ id, key, label, type, required, options }) => ({ id, key, label, type, required, options }))
      };
      const r = edit ? await api('/forms/' + fm.id, 'PUT', body) : await api('/forms', 'POST', body);
      if (publish) {
        const id = edit ? fm.id : r.id;
        const pr = await api(`/forms/${id}/publish`, 'POST');
        toast(`Form sent to ${pr.sent} students`);
      } else toast('Saved');
      d.close();
      route();
    } catch (x) { err.textContent = x.message; }
    finally { btns.forEach(b => { b.disabled = false; }); }
  };
  f.onsubmit = e => { e.preventDefault(); save(false); };
  const sp = $('#saveP', d);
  if (sp) sp.onclick = () => save(true);
}

async function formsAdmin() {
  const rows = await api('/forms');
  const pill = s => `<span class="pill ${s === 'Published' ? '' : s === 'Closed' ? 'Urgent' : 'High'}">${s === 'Published' ? 'Sent' : s}</span>`;
  AFTER.fn = () => { $('#add').onclick = () => openBuilder(null); };
  const t = table(rows, [
    { h: 'Form', v: r => r.title, wrap: 1 },
    { h: 'Class', v: r => r.class + (r.section ? ' – ' + r.section : ' (all sections)') },
    { h: 'Status', html: 1, v: r => pill(r.status) },
    { h: 'Last date', v: r => r.deadline || '—' },
    { h: 'Submitted', v: r => `${r.responses} / ${r.targets}` },
    { h: 'Fields', v: r => r.fields.length }
  ], {
    actions: Object.assign(r => `<button class="sm" data-act="r" data-id="${r.id}">Responses</button> <button class="sm" data-act="e" data-id="${r.id}">Edit</button>
      ${r.status === 'Draft' ? `<button class="sm pri" data-act="s" data-id="${r.id}">Send</button>` : r.status === 'Published' ? `<button class="sm" data-act="c" data-id="${r.id}">Close</button>` : `<button class="sm" data-act="o" data-id="${r.id}">Reopen</button>`}
      <button class="sm danger" data-act="d" data-id="${r.id}">Delete</button>`, {
      handle: (a, id, r) => {
        if (a === 'r') { location.hash = '#/form-responses?id=' + id; return; }
        if (a === 'e') return openBuilder(r);
        if (a === 's' || a === 'o') {
          if (!confirm(a === 's' ? `Send "${r.title}" to ${r.targets} students now? They will get a popup and a notification.` : 'Reopen this form so students can fill it again?')) return;
          return go(async () => { const x = await api(`/forms/${id}/publish`, 'POST'); toast(a === 's' ? `Sent to ${x.sent} students` : 'Reopened'); route(); });
        }
        if (a === 'c') return go(async () => { await api(`/forms/${id}/close`, 'POST'); toast('Form closed'); route(); });
        if (a === 'd') {
          if (!confirm(`Delete "${r.title}" and all ${r.responses} submitted response(s)? This cannot be undone.`)) return;
          return go(async () => { await api('/forms/' + id, 'DELETE'); toast('Deleted'); route(); });
        }
      }
    })
  });
  return `<div class="row"><h2>Admission forms</h2><button class="pri" id="add">+ Create form</button></div>
    <p style="color:var(--mut);margin:-4px 0 14px">Build a form (name, father name, CNIC, date of birth, board registration no and more), send it to a class, and collect the answers here. Download as Excel or print / save as PDF.</p>
    <div class="card">${t}</div>`;
}

function studentFormHtml(F, r) {
  const rowsH = F.fields.map((f, i) => `<tr><td class="q">${i + 1}. ${esc(f.label)}</td><td>${esc(r.data ? r.data[f.id] ?? '' : '')}</td></tr>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(F.title)}</title><style>
    @page{size:A4 portrait;margin:14mm}
    body{font-family:Arial,Helvetica,sans-serif;color:#000;margin:0}
    .box{border:2px solid #000;padding:16px 20px}
    h1{text-align:center;font-size:20px;margin:0}h2{text-align:center;font-size:15px;margin:6px 0 2px;letter-spacing:1px}
    .sub{text-align:center;font-size:12px;margin-bottom:12px}
    .meta{display:flex;justify-content:space-between;font-size:12.5px;font-weight:bold;margin:4px 0}
    table{width:100%;border-collapse:collapse;margin-top:12px;font-size:13px}
    td{border:1px solid #000;padding:8px 10px;vertical-align:top;min-height:26px}
    td.q{width:42%;background:#f0f0f0;font-weight:bold}
    .sig{display:flex;justify-content:space-between;margin-top:50px;font-size:12.5px}
  </style></head><body><div class="box">
    <h1>${esc(COLLEGE)}</h1><h2>${esc(F.title.toUpperCase())}</h2>
    <div class="sub">${esc(F.description || '')}</div>
    <div class="meta"><span>Student: ${esc(r.name)}</span><span>Roll No: ${esc(r.roll_no)}</span><span>Class: ${esc(r.class)} – ${esc(r.section)}</span></div>
    <div class="meta"><span>Submitted: ${esc(r.submitted_at || '')}</span><span>Printed: ${esc(fmtD(today()))}</span></div>
    <table><tbody>${rowsH}</tbody></table>
    <div class="sig"><span>Student signature: ____________________</span><span>Parent / guardian: ____________________</span><span>Principal: ____________________</span></div>
  </div></body></html>`;
}

async function formResponses() {
  const id = new URLSearchParams(location.hash.split('?')[1] || '').get('id');
  if (!id) return `<div class="card empty">No form selected. <a href="#/forms">Back to forms</a></div>`;
  const d = await api('/forms/' + encodeURIComponent(id) + '/responses'), F = d.form, R = d.rows;
  const val = (r, f) => r.data ? String(r.data[f.id] ?? '') : '';
  const head = ['Roll No', 'Student', 'Class / Section', 'Status', ...F.fields.map(f => f.label), 'Submitted at'];
  const line = r => [r.roll_no, r.name, r.class + ' – ' + r.section, r.data ? 'Submitted' : 'Pending', ...F.fields.map(f => val(r, f)), r.submitted_at || ''];
  let fl = 'all';
  const view = () => R.filter(r => fl === 'all' || (fl === 'sub' ? r.data : !r.data));
  const sub = R.filter(r => r.data).length;
  const info = `Class: ${F.class}${F.section ? ' – ' + F.section : ' (all sections)'}`;

  const cols = [
    { h: 'Roll', v: r => r.roll_no }, { h: 'Student', v: r => r.name }, { h: 'Class', v: r => r.class + ' – ' + r.section },
    { h: 'Status', html: 1, v: r => r.data ? '<span class="ok">Submitted</span>' : '<span class="err">Pending</span>' },
    ...F.fields.map(f => ({ h: f.label, v: r => val(r, f), wrap: 1 })),
    { h: 'Submitted at', v: r => r.submitted_at || '' }
  ];
  const actions = Object.assign(r => r.data ? `<button class="sm" data-act="p" data-id="${r.id}">Print form</button> <button class="sm danger" data-act="d" data-id="${r.id}">Delete</button>` : '', {
    handle: (a, sid, r) => {
      if (a === 'p') return printDoc(studentFormHtml(F, r));
      if (a === 'd') {
        if (!confirm(`Delete ${r.name}'s response? The student will be able to fill the form again.`)) return;
        go(async () => { await api(`/forms/${id}/responses/${sid}`, 'DELETE'); toast('Deleted'); route(); });
      }
    }
  });

  AFTER.fn = () => {
    const render = () => { $('#res').innerHTML = `<div class="card">${table(view(), cols, { actions })}</div>`; };
    $('#fl').onchange = e => { fl = e.target.value; render(); };
    $('#xl').onclick = () => go(async () => {
      exportXlsx(`form_${F.title}`.replace(/[^\w.-]+/g, '_') + '.xlsx', 'Responses', [[COLLEGE], [F.title], [info], [], ['Sr', ...head], ...view().map((r, i) => [i + 1, ...line(r)])]);
    });
    $('#pr').onclick = () => go(async () => {
      printTable(F.title, [info, `${sub} of ${R.length} students submitted`], ['Sr', ...head], view().map((r, i) => [i + 1, ...line(r)]));
    });
    render();
  };
  const bySec = {};
  R.forEach(r => { const k = 'Section ' + r.section; (bySec[k] = bySec[k] || { s: 0, n: 0 }); bySec[k].n++; if (r.data) bySec[k].s++; });
  const charts = `<div class="g2">${chartCard('Submission status', donut([{ label: 'Submitted', value: sub, c: 'var(--ok)' }, { label: 'Pending', value: R.length - sub, c: 'var(--bad)' }], { center: R.length ? Math.round(100 * sub / R.length) + '%' : '—', sub: 'submitted' }))}
    ${chartCard('Submitted by section', hbars(Object.keys(bySec).sort().map(k => ({ label: k, value: Math.round(100 * bySec[k].s / bySec[k].n), txt: bySec[k].s + ' / ' + bySec[k].n })), { max: 100, empty: 'No students.' }))}</div>`;
  return `<div class="row"><h2>${esc(F.title)}</h2><a class="btn" href="#/forms" style="text-decoration:none;padding:8px 14px;border:1px solid var(--line);border-radius:11px;color:var(--ink)">← Back</a></div>
    ${charts}<div class="card"><div class="row" style="margin:0"><span style="flex:1"><b>${esc(info)}</b> · <b class="ok">${sub}</b> of <b>${R.length}</b> submitted${F.deadline ? ' · Last date ' + fmtD(F.deadline) : ''}</span>
      <select id="fl"><option value="all">All students</option><option value="sub">Submitted only</option><option value="pen">Pending only</option></select>
      <button class="pri" id="xl">Download Excel</button><button id="pr">Print / Save as PDF</button></div></div><div id="res"></div>`;
}

/* ───────────── student: forms ───────────── */
function openFill(fm) {
  const ro = !fm.open;
  const prof = S.me.student || {};
  const pre = f => {
    if (fm.data && fm.data[f.id] != null) return fm.data[f.id];
    if (f.key === 'student_name') return S.me.name;
    if (f.key === 'roll_no') return prof.roll_no || '';
    return '';
  };
  const inp = (f, i) => {
    const v = pre(f), dis = ro ? ' disabled' : '', nme = `name="${f.id}" id="q_${f.id}"`;
    if (f.type === 'textarea') return `<textarea ${nme} rows="3"${dis}>${esc(v)}</textarea>`;
    if (f.type === 'select') return `<select ${nme}${dis}><option value="">— Select —</option>${f.options.map(o => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    const type = { number: 'number', date: 'date', phone: 'tel', email: 'email' }[f.type] || 'text';
    const extra = f.type === 'cnic' ? ' inputmode="numeric" maxlength="15" placeholder="12345-1234567-1"' : f.type === 'phone' ? ' placeholder="03XX-XXXXXXX"' : '';
    return `<input ${nme} type="${type}" value="${esc(v)}"${extra}${dis}>`;
  };
  const d = showDlg(`<form novalidate>
    <div class="fhead"><div class="fh1">${esc(COLLEGE)}</div><h3>${esc(fm.title)}</h3>${fm.description ? `<p style="white-space:pre-wrap;color:var(--ink2)">${esc(fm.description)}</p>` : ''}
    <small style="color:var(--mut)">${fm.deadline ? 'Last date: ' + fmtD(fm.deadline) : ''}${ro ? ' · This form is closed' : ''}</small></div>
    ${fm.fields.map((f, i) => `<div class="ff"><label for="q_${f.id}">${i + 1}. ${esc(f.label)}${f.required ? ' <b class="req">*</b>' : ''}</label>${inp(f, i)}</div>`).join('')}
    <div class="err" role="alert"></div>
    <div class="row" style="margin:16px 0 0;justify-content:flex-end"><button type="button" class="cancel">${ro ? 'Close' : 'Cancel'}</button>${ro ? '' : `<button type="submit" class="pri">${fm.data ? 'Update form' : 'Submit form'}</button>`}</div></form>`, 'wide');
  $('.cancel', d).onclick = () => d.close();
  const f = $('form', d);
  f.onsubmit = async e => {
    e.preventDefault();
    if (ro) return;
    const err = $('.err', f), btn = $('button.pri', f);
    err.textContent = '';
    const data = {};
    for (const fld of fm.fields) {
      const el = f.querySelector(`[name="${fld.id}"]`), v = el ? el.value.trim() : '';
      if (fld.required && !v) { err.textContent = `"${fld.label}" is required.`; el && el.focus(); return; }
      data[fld.id] = v;
    }
    btn.disabled = true;
    try {
      await api('/my/forms/' + fm.id, 'POST', { data });
      d.close();
      toast('Form submitted successfully');
      route();
    } catch (x) { err.textContent = x.message; }
    finally { btn.disabled = false; }
  };
}

async function myFormsPage() {
  const list = await api('/my/forms');
  AFTER.fn = () => { $$('[data-fill]').forEach(b => b.onclick = () => openFill(list.find(x => x.id === +b.dataset.fill))); };
  return `<div class="row"><h2>Forms</h2></div>` + (list.length ? list.map(f => {
    const st = f.data ? '<span class="pill">Submitted ✓</span>' : f.open ? '<span class="pill High">Pending</span>' : '<span class="pill Urgent">Closed</span>';
    return `<div class="card ${!f.data && f.open ? 'High' : ''}"><h3>${esc(f.title)}</h3>
      <p>${st} <small style="color:var(--mut)">${f.deadline ? 'Last date: ' + fmtD(f.deadline) : 'No last date'}${f.submitted_at ? ' · Submitted ' + esc(f.submitted_at) : ''}</small></p>
      ${f.description ? `<p style="white-space:pre-wrap">${esc(f.description)}</p>` : ''}
      ${f.open || f.data ? `<button class="pri" data-fill="${f.id}">${f.open ? (f.data ? 'Edit / update' : 'Fill form') : 'View my answers'}</button>` : ''}</div>`;
  }).join('') : '<div class="card empty">No forms have been sent to you.</div>');
}

/* ───────────── student popup reminders (fees / fines / forms) ───────────── */
async function showAlerts() {
  if (!S.me || S.me.role !== 'student' || S.alerted) return;
  S.alerted = 1;
  try {
    const a = await api('/my/alerts');
    if (!a.dues.length && !a.forms.length) return;
    let d = $('#alertDlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'alertDlg'; d.className = 'bubble'; document.body.appendChild(d); }
    const total = a.dues.reduce((x, y) => x + y.balance, 0);
    d.innerHTML = `<h3>Reminder</h3>
      ${a.dues.length ? `<div class="bx"><h4>Outstanding fees / fines</h4>${a.dues.map(x => `<div class="bi">${kindPill(x.kind)}<b>${esc(x.title)}</b><span class="amt">${rs(x.balance)}</span>${x.due_date ? `<small>Due ${fmtD(x.due_date)}</small>` : ''}</div>`).join('')}
        <p class="tot">Total due: <b>${rs(total)}</b></p></div>` : ''}
      ${a.forms.length ? `<div class="bx"><h4>Forms to fill</h4>${a.forms.map(x => `<div class="bi"><span class="pill High">Form</span><b>${esc(x.title)}</b>${x.deadline ? `<small>Last date ${fmtD(x.deadline)}</small>` : ''}</div>`).join('')}</div>` : ''}
      <div class="row" style="margin:16px 0 0;justify-content:flex-end"><button type="button" class="c">Close</button>
        ${a.dues.length ? '<button type="button" class="pri" data-to="my-fees">View fees</button>' : ''}${a.forms.length ? '<button type="button" class="pri" data-to="my-forms">Fill forms</button>' : ''}</div>`;
    $('.c', d).onclick = () => d.close();
    $$('[data-to]', d).forEach(b => b.onclick = () => { d.close(); location.hash = '#/' + b.dataset.to; });
    d.showModal();
  } catch { /* reminders are optional */ }
}

/* ───────────── pages, navigation, router ───────────── */
const ALL = ['admin', 'teacher', 'student', 'accounts'], A = ['admin'], FEEROLES = ['admin', 'accounts'];
const PAGES = {
  dashboard: { roles: ALL, fn: dash },
  students: { roles: A, fn: accounts('student') },
  teachers: { roles: A, fn: accounts('teacher') },
  feestaff: { roles: A, fn: accounts('accounts') },
  users: { roles: A, fn: allAccounts },
  classes: { roles: A, fn: classesPage },
  sections: { roles: A, fn: sectionsPage },
  subjects: { roles: A, fn: subjectsPage },
  assignments: { roles: A, fn: teachingPage },
  incharge: { roles: A, fn: inchargePage },
  attendance: { roles: A, fn: attAdmin },
  reports: { roles: A, fn: reportsPage },
  print: { roles: ['admin', 'teacher'], fn: printPage },
  fees: { roles: FEEROLES, fn: feesPage },
  forms: { roles: A, fn: formsAdmin },
  'form-responses': { roles: A, fn: formResponses },
  announcements: { roles: ['admin', 'teacher', 'student'], fn: () => S.me.role === 'admin' ? annAdmin() : feedPage() },
  exams: { roles: A, fn: examsPage },
  notifications: { roles: ['admin', 'teacher', 'student'], fn: notifPage },
  settings: { roles: A, fn: settingsPage },
  audit: { roles: A, fn: auditPage },
  mark: { roles: ['teacher'], fn: markPage },
  fines: { roles: ['teacher'], fn: finesPage },
  'my-attendance': { roles: ['student'], fn: myAtt },
  'my-fees': { roles: ['student'], fn: myFeesPage },
  'my-forms': { roles: ['student'], fn: myFormsPage }
};
const NAV = {
  admin: [['dashboard', 'Dashboard'], ['students', 'Students'], ['teachers', 'Teachers'], ['feestaff', 'Fee accounts'], ['users', 'All accounts'], ['classes', 'Classes'], ['sections', 'Sections'], ['subjects', 'Subjects'],
    ['assignments', 'Assignments'], ['incharge', 'Class incharge'], ['attendance', 'Attendance'], ['reports', 'Reports'], ['print', 'Print sheets'], ['fees', 'Fees & fines'], ['forms', 'Admission forms'],
    ['announcements', 'Announcements'], ['exams', 'Exams'], ['notifications', 'Notifications'], ['settings', 'Settings'], ['audit', 'Audit log']],
  teacher: [['dashboard', 'Dashboard'], ['mark', 'Mark attendance'], ['print', 'Print sheets'], ['fines', 'Fines'], ['announcements', 'Announcements'], ['notifications', 'Notifications']],
  student: [['dashboard', 'Dashboard'], ['my-attendance', 'My attendance'], ['my-fees', 'My fees'], ['my-forms', 'Forms'], ['announcements', 'Announcements'], ['notifications', 'Notifications']],
  accounts: [['dashboard', 'Dashboard'], ['fees', 'Fee records']]
};

function badge() {
  const a = $('nav a[data-k=notifications]');
  if (!a) return;
  api('/notifications').then(n => {
    const old = $('.badge', a);
    if (old) old.remove();
    const c = n.filter(x => !x.read_at).length;
    if (c) a.insertAdjacentHTML('beforeend', `<span class="badge">${c}</span>`);
  }).catch(() => {});
}

async function route() {
  if (!S.me) return;
  const key = location.hash.replace(/^#\/?/, '').split('?')[0] || 'dashboard';
  const pg = PAGES[key];
  if (!pg || !pg.roles.includes(S.me.role)) { location.hash = '#/dashboard'; return; }
  const main = $('#main');
  if (!main) return;
  const my = ++S.tok, changed = S.key !== key;
  S.key = key;
  AFTER.fn = null;
  for (const k in TB) delete TB[k];
  $$('nav a').forEach(a => a.classList.toggle('on', a.dataset.k === key || (key === 'form-responses' && a.dataset.k === 'forms')));
  if (changed) main.innerHTML = '<div class="sk h"></div><div class="sk"></div><div class="sk"></div>';
  try {
    await loadLookups();
    const html = await pg.fn();
    if (my !== S.tok) return;
    main.innerHTML = html;
    if (changed) window.scrollTo(0, 0);
    try { if (AFTER.fn) AFTER.fn(); } catch (e) { console.error(e); }
  } catch (e) {
    if (my !== S.tok || !S.me) return;
    main.innerHTML = `<div class="card"><p class="err">${esc(e.message)}</p></div>`;
  }
  badge();
}

/* ───────────── PAEC AI: floating study chatbot (students & teachers) ───────────── */
const BOT = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <line x1="32" y1="6" x2="32" y2="14" stroke="#0a5c4a" stroke-width="3" stroke-linecap="round"/>
  <circle cx="32" cy="6" r="4" fill="#ebc872" stroke="#0a5c4a" stroke-width="2"/>
  <rect x="4" y="28" width="7" height="15" rx="3.5" fill="#ebc872" stroke="#0a5c4a" stroke-width="2"/>
  <rect x="53" y="28" width="7" height="15" rx="3.5" fill="#ebc872" stroke="#0a5c4a" stroke-width="2"/>
  <rect x="9" y="14" width="46" height="41" rx="15" fill="#ffffff" stroke="#0a5c4a" stroke-width="3"/>
  <rect x="15" y="24" width="34" height="19" rx="9.5" fill="#0a5c4a"/>
  <circle class="ai-bot-eye" cx="25" cy="33.5" r="3.8" fill="#7ff0cf"/>
  <circle class="ai-bot-eye" cx="39" cy="33.5" r="3.8" fill="#7ff0cf"/>
  <path d="M26 48.5 Q32 53 38 48.5" fill="none" stroke="#0a5c4a" stroke-width="2.8" stroke-linecap="round"/>
</svg>`;
const AI = { open: false, msgs: [], busy: false, left: null, limit: 30, up: null, upLimit: 5, att: null, reading: false, enabled: undefined, esc: null };

function readB64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] || '');
    r.onerror = () => rej(new Error('The file could not be read.'));
    r.readAsDataURL(file);
  });
}
/* photo -> smaller JPEG (max 1280 px) so it uploads fast and stays under the size limits */
function resizeImage(file, maxSide = 1280, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error('The image could not be read.'));
    r.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('This image could not be opened. Please use a JPG or PNG photo.'));
      img.onload = () => {
        const k = Math.min(1, maxSide / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        const out = c.toDataURL('image/jpeg', quality);
        if (out.length > 3.0e6) reject(new Error('This image is too large. Please use a smaller photo.')); else resolve(out);
      };
      img.src = String(r.result);
    };
    r.readAsDataURL(file);
  });
}

function fmtAI(t) {
  const il = x => x.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  const block = p => {
    let out = '', list = null;
    const close = () => { if (list) { out += '</' + list + '>'; list = null; } };
    p.split('\n').forEach(l => {
      const ul = l.match(/^\s*[-*•]\s+(.*)/), ol = l.match(/^\s*\d+[.)]\s+(.*)/);
      if (ul || ol) {
        const k = ul ? 'ul' : 'ol';
        if (list !== k) { close(); out += '<' + k + '>'; list = k; }
        out += '<li>' + il((ul || ol)[1]) + '</li>';
      } else { close(); if (l.trim()) out += '<p>' + il(l) + '</p>'; }
    });
    close();
    return out;
  };
  const s = esc(t).replace(/```(?:[a-z]*)\n?([\s\S]*?)```/g, (m, c) => '<pre>' + c.replace(/\n$/, '') + '</pre>');
  return s.split(/(<pre>[\s\S]*?<\/pre>)/).map(p => p.startsWith('<pre>') ? p : block(p)).join('');
}

function unmountChat() {
  const r = $('#aiRoot');
  if (r) r.remove();
  if (AI.esc) { document.removeEventListener('keydown', AI.esc); AI.esc = null; }
  document.body.style.overflow = '';
  AI.open = false;
}

function mountChat() {
  unmountChat();
  if (!S.me || !['student', 'teacher'].includes(S.me.role)) return;
  AI.msgs = []; AI.busy = false; AI.left = null; AI.enabled = undefined; AI.att = null; AI.up = null; AI.reading = false;
  const isT = S.me.role === 'teacher';
  const chips = isT
    ? ['Make a short quiz for my class', 'Explain a concept in simple words', 'Create lesson notes', 'Suggest a class activity']
    : ['Explain a topic in simple words', 'Help me solve a problem', 'Quiz me on a chapter', 'Give me exam study tips'];
  const root = document.createElement('div');
  root.id = 'aiRoot';
  root.innerHTML = `<button type="button" class="ai-fab" id="aiFab" aria-label="Open PAEC AI study assistant"><span class="ai-orb">${BOT}</span><span class="ai-lab">PAEC AI</span></button>
    <div class="ai-ov" id="aiOv"><section class="ai-win" role="dialog" aria-label="PAEC AI chat">
      <header class="ai-hd"><span class="ai-av">${BOT}</span>
        <div class="ai-ti"><b>PAEC AI</b><small><i class="ai-dot"></i>Study assistant · Online</small></div>
        <button type="button" class="ai-ib" id="aiNew" title="New chat" aria-label="Start a new chat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/></svg></button>
        <button type="button" class="ai-ib" id="aiX" title="Close" aria-label="Close chat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
      <div class="ai-body" id="aiBody" aria-live="polite"></div>
      <footer class="ai-ft"><div id="aiAtt" class="ai-att-row"></div><div class="ai-in"><button type="button" class="ai-attach" id="aiAttach" title="Attach a PDF or a photo (JPG / PNG)" aria-label="Attach a PDF or a photo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg></button><input type="file" id="aiFile" hidden accept="application/pdf,.pdf,image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"><textarea id="aiTx" rows="1" maxlength="1000" placeholder="Type your question here..." aria-label="Your message"></textarea>
        <button type="button" class="ai-send" id="aiSend" aria-label="Send message"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg></button></div>
        <small id="aiNote"></small></footer></section></div>`;
  document.body.appendChild(root);

  const ov = $('#aiOv'), body = $('#aiBody'), tx = $('#aiTx'), sendBtn = $('#aiSend');
  const bubble = (who, html, err) => `<div class="ai-m ${who}${err ? ' err' : ''}">${who === 'bot' ? `<span class="ai-av s">${BOT}</span>` : ''}<div class="ai-b">${html}</div></div>`;

  const attRow = () => {
    const a = AI.att, box = $('#aiAtt');
    if (AI.reading) { box.innerHTML = '<div class="ai-chip"><span class="ai-cn">Reading your file...</span></div>'; return; }
    box.innerHTML = a ? `<div class="ai-chip">${a.kind === 'image' ? `<img src="${a.dataUrl}" alt="">` : '<span class="ai-pdf">PDF</span>'}
      <span class="ai-cn" title="${esc(a.name)}">${esc(a.name)}${a.kind === 'pdf' ? ' · ' + a.pages + ' page' + (a.pages === 1 ? '' : 's') + (a.truncated ? ' (first part only)' : '') : ''}</span>
      <button type="button" id="aiDel" aria-label="Remove attachment">×</button></div>` : '';
  };
  const note = () => {
    const bits = [];
    if (AI.left != null) bits.push(`<b>${AI.left}</b> of ${AI.limit} messages`);
    if (AI.up != null) bits.push(`<b>${AI.up}</b> of ${AI.upLimit} uploads`);
    $('#aiNote').innerHTML = (bits.length ? bits.join(' · ') + ' left this hour<br>' : '') + 'AI can make mistakes. Please do not share personal information.';
    const off = AI.enabled === false || AI.left === 0;
    tx.disabled = off;
    sendBtn.disabled = AI.busy || AI.reading || off;
    $('#aiAttach').disabled = off || AI.busy || AI.reading || (AI.up === 0 && !AI.att);
    tx.placeholder = AI.enabled === false ? 'PAEC AI is not available yet' : AI.left === 0 ? 'Message limit reached for this hour' : AI.att ? 'Ask a question about your file...' : 'Type your question here...';
    attRow();
  };
  const render = () => {
    let h = bubble('bot', `Hello <b>${esc(S.me.name)}</b>! Welcome to PAEC AI. How can I help you today?`);
    if (!AI.msgs.length && AI.enabled !== false) h += `<div class="ai-chips">${chips.map(c => `<button type="button" data-q="${esc(c)}">${esc(c)}</button>`).join('')}</div>`;
    AI.msgs.forEach(m => { h += m.role === 'user' ? bubble('me', (m.att ? `<div class="ai-file">${esc(m.att)}</div>` : '') + esc(m.content).replace(/\n/g, '<br>')) : bubble('bot', m.err ? esc(m.content) : fmtAI(m.content), m.err); });
    if (AI.busy) h += `<div class="ai-m bot"><span class="ai-av s">${BOT}</span><div class="ai-b ai-ty"><i></i><i></i><i></i></div></div>`;
    if (AI.enabled === false) h += bubble('bot', 'PAEC AI has not been set up yet. Please ask the administrator.', 1);
    body.innerHTML = h;
    body.scrollTop = body.scrollHeight;
    note();
  };
  const autosize = () => { tx.style.height = 'auto'; tx.style.height = Math.min(tx.scrollHeight, 110) + 'px'; };

  const send = async text => {
    text = String(text == null ? tx.value : text).trim();
    if (!text && AI.att) text = 'Please explain this file and summarize the key points.';
    if (!text || AI.busy || AI.reading || AI.enabled === false || AI.left === 0) return;
    tx.value = ''; autosize();
    const first = AI.att && !AI.att.sent;
    AI.msgs.push({ role: 'user', content: text, att: first ? AI.att.name : null });
    if (AI.att) AI.att.sent = true;
    AI.busy = true; render();
    try {
      const hist = AI.msgs.filter(m => !m.err).slice(-10).map(m => ({ role: m.role, content: m.content }));
      const body = { messages: hist };
      if (AI.att && AI.att.kind === 'pdf') body.doc = { name: AI.att.name, text: AI.att.text };
      if (AI.att && AI.att.kind === 'image') body.image = { name: AI.att.name, dataUrl: AI.att.dataUrl };
      const r = await api('/chat', 'POST', body);
      AI.msgs.push({ role: 'assistant', content: r.reply });
      AI.left = r.left; AI.limit = r.limit;
      if (r.uploadsLeft != null) AI.up = r.uploadsLeft;
    } catch (e) {
      AI.msgs.push({ role: 'assistant', content: e.message || 'Something went wrong. Please try again.', err: 1 });
      if (e.status === 429 && /messages/.test(e.message || '')) AI.left = 0;
      if (e.status === 429 && /uploads/.test(e.message || '')) AI.up = 0;
    } finally { AI.busy = false; render(); if (!tx.disabled) tx.focus(); }
  };

  const addFile = async f => {
    if (!f) return;
    const fail = m => { AI.msgs.push({ role: 'assistant', content: m, err: 1 }); render(); };
    const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    const isImg = /^image\/(jpeg|png|webp)$/.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name);
    if (!isPdf && !isImg) return fail('Please upload a PDF or a JPG / PNG photo.');
    if (AI.up === 0) return fail('You have used all your file uploads for this hour. Please try again later.');
    AI.reading = true; render();
    try {
      if (isImg) {
        if (f.size > 12e6) throw new Error('This photo is too large (maximum 12 MB).');
        AI.att = { kind: 'image', name: f.name, dataUrl: await resizeImage(f), sent: false };
      } else {
        if (f.size > 4e6) throw new Error('This PDF is too large (maximum 4 MB).');
        const r = await api('/chat/pdf', 'POST', { name: f.name, data: await readB64(f) });
        AI.att = { kind: 'pdf', name: r.name, text: r.text, pages: r.pages, truncated: r.truncated, sent: false };
        AI.up = r.uploadsLeft;
      }
    } catch (e) { AI.reading = false; if (e.status === 429) AI.up = 0; return fail(e.message || 'The upload failed. Please try again.'); }
    AI.reading = false; render(); tx.focus();
  };

  const open = async () => {
    AI.open = true;
    ov.classList.add('open');
    document.body.style.overflow = 'hidden';
    render();
    tx.focus();
    if (AI.enabled === undefined) {
      try { const s = await api('/chat/status'); AI.enabled = s.enabled; AI.left = s.left; AI.limit = s.limit; AI.up = s.uploadsLeft; AI.upLimit = s.uploadLimit; } catch { /* keep going */ }
      render();
    }
  };
  const close = () => { AI.open = false; ov.classList.remove('open'); document.body.style.overflow = ''; $('#aiFab').focus(); };

  $('#aiFab').onclick = open;
  $('#aiX').onclick = close;
  $('#aiNew').onclick = () => { if (AI.busy || AI.reading) return; AI.msgs = []; AI.att = null; render(); tx.focus(); };
  $('#aiAttach').onclick = () => $('#aiFile').click();
  $('#aiFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; addFile(f); };
  $('#aiAtt').onclick = e => { if (e.target.closest('#aiDel') && !AI.busy) { AI.att = null; render(); } };
  ov.onclick = e => { if (e.target === ov) close(); };
  body.onclick = e => { const b = e.target.closest('button[data-q]'); if (b) send(b.dataset.q); };
  sendBtn.onclick = () => send();
  tx.oninput = autosize;
  tx.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
  AI.esc = e => { if (e.key === 'Escape' && AI.open && !$('#dlg').open) close(); };
  document.addEventListener('keydown', AI.esc);
  note();
}

/* ───────────── theme, shell, login ───────────── */
function applyTheme(t) { if (t) document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme'); }
function themeLabel() { return document.documentElement.getAttribute('data-theme') === 'dark' ? 'Light mode' : 'Dark mode'; }

function renderShell() {
  const r = S.me.role;
  $('#tools').innerHTML = `<span>${esc(S.me.name)} · ${esc(r === 'accounts' ? 'fee accounts' : r)}</span><button id="bTheme" type="button">${themeLabel()}</button><button id="bPw" type="button">Change password</button><button id="bOut" type="button">Sign out</button>`;
  $('#app').innerHTML = `<div class="shell" id="shell"><button class="menu" id="menu" type="button">☰ Menu</button>
    <nav>${NAV[r].map(([k, l]) => `<a href="#/${k}" data-k="${k}">${l}</a>`).join('')}</nav><main id="main"></main></div>`;
  S.key = null;
  mountChat();
}

async function showLogin(msg) {
  S.me = null;
  unmountChat();
  S.alerted = 0;
  S.ff = null;
  const ad = $('#alertDlg');
  if (ad && ad.open) ad.close();
  const dd = $('#dlg');
  if (dd && dd.open) dd.close();
  $('#tools').innerHTML = '';
  $('#app').innerHTML = `<div class="card login"><h2>Sign in</h2><p style="text-align:center;color:var(--mut);margin:0 0 6px">PAEC Model College For Boys Chashma</p>
    <form id="lf"><label for="lu">Username</label><input id="lu" name="username" autocomplete="username" autocapitalize="none" required>
    <label for="lp">Password</label><input id="lp" name="password" type="password" autocomplete="current-password" required>
    <div class="err" id="lerr" role="alert">${esc(msg || '')}</div><button class="pri" style="width:100%;margin-top:10px">Sign in</button></form></div>`;
  const f = $('#lf');
  $('#lu').focus();
  f.onsubmit = async e => {
    e.preventDefault();
    const err = $('#lerr'), btn = $('button', f);
    err.textContent = '';
    btn.disabled = true;
    try {
      if (!S.csrf) S.csrf = (await api('/csrf')).csrf;
      const r = await api('/login', 'POST', Object.fromEntries(new FormData(f)));
      S.csrf = r.csrf;
      S.me = await api('/me');
      S.csrf = S.me.csrf;
      renderShell();
      route();
      showAlerts();
    } catch (x) { err.textContent = x.message; btn.disabled = false; }
  };
  try { S.csrf = (await api('/csrf')).csrf; } catch { /* retried on submit */ }
}

/* ───────────── global events (CSP-safe: no inline handlers) ───────────── */
document.addEventListener('click', e => {
  const th = e.target.closest('th[data-i]');
  if (th) {
    const w = th.closest('[data-tb]'), T = w && TB[w.dataset.tb];
    if (T) { const i = +th.dataset.i; T.sort = T.sort && T.sort.i === i ? { i, dir: -T.sort.dir } : { i, dir: 1 }; w.innerHTML = tableInner(w.dataset.tb); }
    return;
  }
  const b = e.target.closest('button[data-act]');
  if (b) {
    const w = b.closest('[data-tb]'), T = w && TB[w.dataset.tb];
    if (T && T.o.actions && T.o.actions.handle) { const id = +b.dataset.id; T.o.actions.handle(b.dataset.act, id, T.rows.find(r => r.id === id)); }
    return;
  }
  if (e.target.closest('#menu')) { $('#shell').classList.toggle('open'); return; }
  if (e.target.closest('nav a')) { const s = $('#shell'); if (s) s.classList.remove('open'); return; }
  if (e.target.closest('#bTheme')) {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem('sc.theme', next); } catch { /* ignore */ }
    $('#bTheme').textContent = themeLabel();
    return;
  }
  if (e.target.closest('#bPw')) {
    form('Change password', [['current', 'Current password', 'password'], ['password', 'New password (8+ characters)', 'password']], {}, v => api('/me/password', 'POST', v));
    return;
  }
  if (e.target.closest('#bOut')) {
    go(async () => { await api('/logout', 'POST'); S.csrf = ''; showLogin(); });
  }
});
window.addEventListener('hashchange', route);

/* ───────────── start ───────────── */
(async function boot() {
  try { applyTheme(localStorage.getItem('sc.theme') || ''); } catch { /* ignore */ }
  try {
    S.me = await api('/me');
    S.csrf = S.me.csrf;
  } catch { S.me = null; }
  if (!S.me) return showLogin();
  renderShell();
  route();
  showAlerts();
})();