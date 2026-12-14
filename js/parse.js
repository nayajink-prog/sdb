// 삼도네 가계부 — 은행·카드 파일 읽기 (Rev1.7)
// 엑셀(xlsx·xls)·CSV·PDF를 받은 그대로 읽어 [{date,time,desc,memo,amt}]로 바꾼다.
// amt: 들어온 돈 +, 나간 돈 -  (카드 명세서는 이용금액을 -로 바꾼다)
import { norm, ymd, pad } from './core.js';

const loaded = {};
function loadScript(src) {
  if (loaded[src]) return loaded[src];
  loaded[src] = new Promise((ok, ng) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => { delete loaded[src]; ng(new Error('라이브러리를 못 불러왔어요: ' + src)); };
    document.head.appendChild(s);
  });
  return loaded[src];
}

/* ---------- 칸 이름 사전 ---------- */
const SYN = {
  date: ['거래일시', '거래일자', '거래일', '거래날짜', '일시', '날짜', '일자', '이용일', '이용일자', '이용일시', '승인일자', '승인일시', '사용일', '사용일자', '매출일'],
  time: ['거래시간', '시간', '이용시간', '승인시간', '시각'],
  desc: ['가맹점명', '이용가맹점', '가맹점', '이용처', '사용처', '상호', '상호명', '보낸분받는분', '받는분', '거래내용', '내용', '적요', '기재내용', '거래처'],
  memo: ['메모', '송금메모', '거래메모', '비고'],
  amt: ['이용금액', '승인금액', '사용금액', '거래금액', '금액', '결제금액', '매출금액'],
  out: ['출금액', '출금', '찾으신금액', '출금금액', '지급액', '지급금액'],
  in: ['입금액', '입금', '맡기신금액', '입금금액'],
  type: ['구분', '거래구분', '입출금구분', '입출구분', '거래유형'],
  bal: ['잔액', '거래후잔액', '거래후잔고', '잔고'],
};
const cellKey = v => norm(String(v ?? '').replace(/\(.*?\)/g, '').replace(/원$/, ''));
function matchField(cell) {
  const k = cellKey(cell);
  if (!k) return null;
  for (const [f, list] of Object.entries(SYN)) if (list.includes(k)) return f;
  return null;
}
export const FIELD_LABEL = { date: '날짜', time: '시간', desc: '내용', memo: '메모', amt: '금액(±)', out: '출금', in: '입금', type: '입출 구분' };

/* ---------- 값 바꾸기 ---------- */
export function parseAmt(v) {
  if (typeof v === 'number') return v;
  let s = String(v ?? '').trim();
  if (!s) return NaN;
  let neg = /^\(.*\)$/.test(s) || /^-/.test(s) || /-$/.test(s) || /^△|^▲/.test(s);
  s = s.replace(/[^\d.]/g, '');
  if (!s) return NaN;
  const n = parseFloat(s);
  return neg ? -n : n;
}
const DATE_RE = /(\d{4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})|(\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})|(\d{1,2})[.\-/월]\s*(\d{1,2})일?/;
const TIME_RE = /(\d{1,2}):(\d{2})(?::(\d{2}))?/;
export function parseDate(v, ctx = {}) {
  if (v instanceof Date && !isNaN(v)) return { date: ymd(v.getFullYear(), v.getMonth() + 1, v.getDate()), time: v.getHours() || v.getMinutes() ? `${pad(v.getHours())}:${pad(v.getMinutes())}` : '' };
  if (typeof v === 'number' && v > 20000 && v < 80000) { // 엑셀 날짜 숫자
    const d = new Date(Math.round((v - 25569) * 864e5));
    const t = Math.round((v % 1) * 1440);
    return { date: ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()), time: t ? `${pad(Math.floor(t / 60))}:${pad(t % 60)}` : '' };
  }
  const s = String(v ?? '').trim();
  if (/^\d{8}$/.test(s)) return { date: `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`, time: '' };
  const m = s.match(DATE_RE);
  if (!m) return null;
  let y, mo, d;
  if (m[1]) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if (m[4]) { y = 2000 + +m[4]; mo = +m[5]; d = +m[6]; }
  else { mo = +m[7]; d = +m[8]; y = ctx.year || new Date().getFullYear(); }
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  let date = ymd(y, mo, d);
  if (!m[1] && !m[4] && !ctx.year) { // 연도 없는 날짜: 미래로 한 달 넘게 가면 작년으로
    const lim = new Date(); lim.setDate(lim.getDate() + 31);
    if (new Date(date) > lim) date = ymd(y - 1, mo, d);
  }
  const t = s.slice(m.index + m[0].length).match(TIME_RE);
  return { date, time: t ? `${pad(+t[1])}:${t[2]}` : '' };
}
function guessYear(text) {
  const m = String(text).match(/(20\d{2})\s*[.\-/년]\s*\d{1,2}/);
  return m ? +m[1] : 0;
}
export function guessBank(text, name = '') {
  const s = (name + ' ' + text).slice(0, 4000);
  if (/토스|toss/i.test(s)) return '토스';
  if (/카카오\s*뱅크|kakao\s*bank|kakaobank/i.test(s)) return '카뱅';
  if (/국민은행|KB국민|kbstar|KB\s*Star/i.test(s)) return 'KB';
  if (/농협|NH/.test(s)) return '농협';
  if (/신한/.test(s)) return '신한';
  if (/우리/.test(s)) return '우리';
  if (/하나/.test(s)) return '하나';
  return '';
}

/* ---------- 파일 읽기 ---------- */
export class NeedPassword extends Error { constructor(wrong) { super(wrong ? '비밀번호가 맞지 않아요' : '비밀번호가 필요해요'); this.wrong = wrong; } }

export async function readFile(file, password) {
  const buf = await file.arrayBuffer();
  const name = file.name || '';
  if (/\.pdf$/i.test(name) || isPdf(buf)) return readPdf(buf, password, name);
  await loadScript('vendor/xlsx.full.min.js');
  const XLSX = globalThis.XLSX;
  let wb;
  if (/\.(csv|txt)$/i.test(name)) {
    let text = new TextDecoder('utf-8').decode(buf);
    if (text.includes('�')) text = new TextDecoder('euc-kr').decode(buf);
    wb = XLSX.read(text.replace(/^﻿/, ''), { type: 'string', cellDates: true, raw: true });
  } else {
    try { wb = XLSX.read(buf, { type: 'array', cellDates: true, password }); }
    catch (e) { if (/password|encrypt/i.test(e.message)) throw new NeedPassword(!!password); throw e; }
  }
  // 거래가 가장 많아 보이는 시트 고르기
  let best = null;
  for (const sn of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: '' })
      .map(r => r.map(c => typeof c === 'string' ? c.trim() : c));
    const det = detect(rows);
    const score = (det ? 1000 : 0) + rows.length;
    if (!best || score > best.score) best = { rows, score, sheet: sn };
  }
  const text = best.rows.slice(0, 15).flat().join(' ');
  return { kind: 'table', name, rows: best.rows, bank: guessBank(text, name), year: guessYear(text) };
}
const isPdf = b => { const u = new Uint8Array(b.slice(0, 5)); return String.fromCharCode(...u) === '%PDF-'; };

async function readPdf(buf, password, name) {
  await loadScript('vendor/pdf.min.js');
  const pdfjs = globalThis.pdfjsLib;
  pdfjs.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
  let doc;
  try {
    doc = await pdfjs.getDocument({ data: new Uint8Array(buf), password: password || undefined, cMapUrl: 'vendor/cmaps/', cMapPacked: true, isEvalSupported: false }).promise;
  } catch (e) {
    if (e?.name === 'PasswordException') throw new NeedPassword(e.code === 2);
    throw new Error('PDF를 열지 못했어요 (' + (e?.message || e) + ')');
  }
  const lines = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const items = tc.items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str.trim(), x: i.transform[4], y: i.transform[5], w: i.width, p }));
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    let cur = null;
    for (const it of items) {
      if (!cur || Math.abs(cur.y - it.y) > 3) { cur = { y: it.y, page: p, items: [] }; lines.push(cur); }
      cur.items.push(it);
    }
    lines.filter(l => l.page === p).forEach(l => l.items.sort((a, b) => a.x - b.x));
  }
  // 줄을 표처럼: 칸 사이가 넓으면 다른 칸
  const rows = lines.map(l => {
    const cells = []; let last = null;
    for (const it of l.items) {
      if (last && it.x - (last.x + last.w) < 4) { cells[cells.length - 1].s += it.s; last = { ...it, x: last.x, w: it.x + it.w - last.x }; cells[cells.length - 1].w = last.w; }
      else { cells.push({ ...it }); last = it; }
    }
    return cells;
  });
  const text = rows.slice(0, 40).map(r => r.map(c => c.s).join(' ')).join(' ');
  if (!rows.length || text.replace(/\s/g, '').length < 10) throw new Error('PDF에서 글자를 못 찾았어요. 사진으로 만든(스캔) PDF는 아직 못 읽어요');
  return { kind: 'pdf', name, pdfRows: rows, bank: guessBank(text, name), year: guessYear(text) };
}

/* ---------- 칸 찾기 (엑셀·CSV) ---------- */
export function headerSig(row) { return row.map(cellKey).filter(Boolean).slice(0, 14).join('|'); }
export function detect(rows, formats = []) {
  const lim = Math.min(rows.length, 40);
  for (let i = 0; i < lim; i++) {
    const row = rows[i] || [];
    const sig = headerSig(row);
    if (!sig) continue;
    const saved = formats.find(f => f.sig === sig);
    if (saved) return { hi: i, map: { ...saved.map }, sig, saved: true, name: saved.name };
    const map = {};
    row.forEach((c, j) => {
      const f = matchField(c);
      if (!f) return;
      if (f === 'desc') { (map.descs ||= []).push(j); return; }
      if (map[f] === undefined) map[f] = j;
    });
    if (map.descs) { // 우선순위 높은 내용 칸을 desc로, 나머지는 메모로 붙임
      map.descs.sort((a, b) => SYN.desc.indexOf(cellKey(row[a])) - SYN.desc.indexOf(cellKey(row[b])));
      map.desc = map.descs[0];
      if (map.descs.length > 1) { if (map.memo === undefined) map.memo = map.descs[1]; else map.alt = map.descs[1]; }
      delete map.descs;
    }
    if (map.date !== undefined && map.desc !== undefined && (map.amt !== undefined || map.out !== undefined || map.in !== undefined)) return { hi: i, map, sig, saved: false };
  }
  return null;
}

const SKIP = /^(합계|소계|총계|총합계|합\s*계|누계|이월|전월이월)/;
export function extractTable(rows, det, { isCard = false, year = 0 } = {}) {
  const { hi, map } = det, out = [];
  const ctx = { year };
  for (let i = hi + 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const d = parseDate(r[map.date], ctx);
    if (!d) continue;
    const alt = map.alt !== undefined ? String(r[map.alt] ?? '').trim() : '';
    const desc = String(r[map.desc] ?? '').trim() || alt;
    if (SKIP.test(desc.replace(/\s/g, '')) || SKIP.test(String(r[map.date]).replace(/\s/g, ''))) continue;
    let amt;
    if (map.amt !== undefined && String(r[map.amt]).trim() !== '') {
      amt = parseAmt(r[map.amt]);
      const ty = map.type !== undefined ? String(r[map.type]) : '';
      if (amt > 0 && /출금|지급|사용|결제/.test(ty)) amt = -amt;
    } else {
      const o = map.out !== undefined ? parseAmt(r[map.out]) : NaN, n = map.in !== undefined ? parseAmt(r[map.in]) : NaN;
      amt = (isNaN(n) ? 0 : Math.abs(n)) - (isNaN(o) ? 0 : Math.abs(o));
    }
    if (!amt || isNaN(amt)) continue;
    if (isCard) amt = -amt;
    let time = d.time;
    if (!time && map.time !== undefined) { const t = String(r[map.time] ?? '').match(TIME_RE); if (t) time = `${pad(+t[1])}:${t[2]}`; else if (typeof r[map.time] === 'number' && r[map.time] < 1) { const m = Math.round(r[map.time] * 1440); time = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; } }
    const ty = map.type !== undefined ? String(r[map.type] ?? '').trim() : '';
    const memo = [ty, alt && alt !== desc ? alt : '', map.memo !== undefined ? String(r[map.memo] ?? '').trim() : ''].filter(Boolean).join(' · ');
    out.push({ date: d.date, time, desc: desc || memo || '(내용 없음)', memo: memo && memo !== desc ? memo : '', amt: Math.round(amt) });
  }
  return out;
}

/* ---------- PDF 줄 읽기 ---------- */
const AMT_TOK = /^[-△▲+]?\(?\d{1,3}(,\d{3})+\)?원?-?$|^[-△▲+]?\d{3,9}원$|^[-+]\d{3,9}$/;
const NOT_TX = /발급일자|발급일시|진위확인|진위여부|조회기간|페이지|^\d+\/\d+$|예금주|계좌번호/;
// 토스뱅크 모양: 거래일자 | 구분 | 거래금액 | 거래 후 잔액 | 거래내용 — 내용이 길면 금액 줄 위·아래로 갈라짐
export function extractPdf(pdfRows, { isCard = false, year = 0 } = {}) {
  let cols = null;
  for (const r of pdfRows) {
    const found = {};
    for (const c of r) { const f = matchField(c.s); if (f && found[f] === undefined) found[f] = c.x + c.w / 2; }
    if (found.out !== undefined || found.in !== undefined || found.amt !== undefined) { cols = found; break; }
  }
  const near = x => { let best = null, bd = 1e9; for (const [f, cx] of Object.entries(cols || {})) { const dd = Math.abs(cx - x); if (dd < bd) { bd = dd; best = f; } } return best; };
  const ctx = { year }, out = [], orphans = [];
  for (const r of pdfRows) {
    const line = r.map(c => c.s).join(' ');
    if (NOT_TX.test(line.replace(/\s/g, ''))) continue;
    const di = r.findIndex(c => /^\s*(\d{4}|\d{2})?[.\-/]?\d{1,2}[.\-/]\d{1,2}/.test(c.s) && parseDate(c.s, ctx));
    if (di < 0) { if (cols && cols.desc !== undefined && !r.some(c => AMT_TOK.test(c.s.replace(/\s/g, '')))) orphans.push(r); continue; }
    const d = parseDate(r[di].s, ctx);
    const amts = [], descParts = [];
    let type = '';
    for (let j = di + 1; j < r.length; j++) {
      const s = r[j].s.replace(/\s/g, ''), cx = r[j].x + r[j].w / 2, f = cols ? near(cx) : null;
      if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(s)) continue;
      // 금액 칸 위치에 있으면 쉼표 없는 작은 수(0, 276)도 금액. 내용 칸의 '이자세금:40원' 같은 글자는 금액 아님 (Rev1.7)
      const moneyCol = cols && ['amt', 'out', 'in', 'bal'].includes(f);
      if ((AMT_TOK.test(s) && (!cols || moneyCol)) || (moneyCol && /^[-+]?(\d{1,3}(,\d{3})+|\d+)원?$/.test(s))) amts.push({ v: parseAmt(s), x: cx, f });
      else if (f === 'type') type = r[j].s.trim();
      else if (!cols ? !amts.length : true) descParts.push(r[j].s);
    }
    if (!amts.length) continue;
    const desc = descParts.join(' ').trim();
    if (SKIP.test(desc.replace(/\s/g, ''))) continue;
    let amt = null, bal = null;
    if (cols && (cols.out !== undefined || cols.in !== undefined)) {
      let o = 0, n = 0;
      for (const a of amts) { if (a.f === 'out') o += Math.abs(a.v); else if (a.f === 'in') n += Math.abs(a.v); else if (a.f === 'amt' && amt === null) amt = a.v; else if (a.f === 'bal') bal = a.v; }
      if (o || n) amt = n - o;
    } else if (cols && cols.amt !== undefined) {
      for (const a of amts) { if (a.f === 'amt' && amt === null) amt = a.v; else if (a.f === 'bal') bal = a.v; }
    }
    if (amt === null) { const c = amts.find(a => a.f !== 'bal'); amt = c ? c.v : cols ? null : amts[0].v; } // 잔액을 금액으로 잡지 않음
    if (!amt) continue;
    if (amt > 0 && /출금|결제|지급/.test(type)) amt = -amt;
    if (isCard) amt = -amt;
    const tm = line.match(TIME_RE);
    out.push({ date: d.date, time: d.time || (tm ? `${pad(+tm[1])}:${tm[2]}` : ''), desc, memo: type, amt: Math.round(amt), _bal: bal, _y: r[0].y, _p: r[0].p });
  }
  // 갈라진 내용 줄 붙이기: 같은 장에서 가장 가까운 거래에 (위면 앞에, 아래면 뒤에)
  for (const r of orphans) {
    const y = r[0].y, p = r[0].p, txt = r.map(c => c.s).join(' ').trim();
    if (!txt || r.some(c => near(c.x + c.w / 2) !== 'desc')) continue;
    let best = null, bd = 1e9;
    for (const t of out) if (t._p === p) { const dd = Math.abs(t._y - y); if (dd < bd) { bd = dd; best = t; } }
    if (!best || bd > 20) continue;
    best.desc = y > best._y ? (txt + ' ' + best.desc).trim() : (best.desc + ' ' + txt).trim();
  }
  // 잔액 검산: 앞뒤 거래의 잔액이 금액만큼 바뀌었나 (오래된 순·최근 순 둘 다 보고 맞는 쪽)
  const withBal = out.filter(t => t._bal !== null && t._bal !== undefined);
  let check = null;
  if (withBal.length >= 2) {
    let asc = 0, dsc = 0;
    for (let i = 1; i < withBal.length; i++) {
      const a = withBal[i - 1], b = withBal[i], sg = isCard ? -1 : 1;
      if (Math.round(a._bal + sg * b.amt) !== Math.round(b._bal)) asc++;
      if (Math.round(b._bal + sg * a.amt) !== Math.round(a._bal)) dsc++;
    }
    check = { pairs: withBal.length - 1, bad: Math.min(asc, dsc) };
  }
  for (const t of out) { t.desc = t.desc || '(내용 없음)'; delete t._bal; delete t._y; delete t._p; }
  out.check = check;
  return out;
}

/* 파일 하나를 끝까지: 읽기 → 칸 찾기 → 거래 목록 */
// 카드 명세서처럼 보이나? (통장 파일에도 '체크카드' 같은 말이 있으니 잔액·입출금 칸이 있으면 통장)
export function looksLikeCard(read, formats = []) {
  if (read.kind === 'table') {
    const det = detect(read.rows, formats);
    if (det && (det.map.out !== undefined || det.map.in !== undefined || det.map.type !== undefined)) return false;
    const hdr = det ? (read.rows[det.hi] || []).map(cellKey) : [];
    if (hdr.some(k => SYN.bal.includes(k))) return false;
    if (hdr.some(k => ['이용가맹점', '가맹점명', '가맹점', '이용금액', '승인금액', '이용일자', '승인일자'].includes(k))) return true;
  }
  const txt = read.kind === 'pdf' ? read.pdfRows.slice(0, 40).map(r => r.map(c => c.s).join(' ')).join(' ') : read.rows.slice(0, 12).flat().join(' ');
  if (/잔액|입금액|출금액/.test(txt)) return false;
  return /명세서|이용대금|청구|이용가맹점|결제예정/.test(read.name + ' ' + txt);
}
export function toRows(read, { isCard, formats, manual } = {}) {
  if (read.kind === 'pdf') { const rows = extractPdf(read.pdfRows, { isCard, year: read.year }); return { rows, det: null, check: rows.check }; }
  const det = manual || detect(read.rows, formats);
  if (!det) return { rows: null, det: null };
  return { rows: extractTable(read.rows, det, { isCard, year: read.year }), det };
}
