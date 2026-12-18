// 삼도네 가계부 — 데이터·계산 (Rev2.1)
export const VER = 'Rev2.1';
export const VER_DATE = '2026-12-14';

/* ---------- 작은 도구 ---------- */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const pad = n => String(n).padStart(2, '0');
export const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
export const dim = (y, m) => new Date(y, m, 0).getDate(); // m: 1~12
export const todayStr = () => { const d = new Date(); return ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
export const monthOf = s => s.slice(0, 7);
export const addMonth = (y, m, k) => { const t = y * 12 + (m - 1) + k; return { y: Math.floor(t / 12), m: (t % 12 + 12) % 12 + 1 }; };
export const won = v => {
  const a = Math.abs(Math.round(v)), s = v < 0 ? '-' : '';
  if (a >= 10000) return s + (Math.round(a / 1000) / 10).toLocaleString('ko-KR') + '만';
  return s + a.toLocaleString('ko-KR') + '원';
};
export const num = v => Math.round(v).toLocaleString('ko-KR');
export const norm = s => String(s || '').toLowerCase().replace(/[\s()\[\]{}·.,_\-*/]/g, '');
export const md = s => `${+s.slice(5, 7)}/${+s.slice(8, 10)}`;
export const localYmd = iso => { const d = new Date(iso); return ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()); };

/* ---------- 기본 구조 (v2.5 구조만, 실제 내역 없음) ---------- */
export const GROUPS = ['수입', '고정비', '생활비', '개인', '모임·여가', '예비·세금', '제외'];
export const DEFAULT_CATS = [
  { k: 'salary', n: '급여', g: '수입', b: 0 },
  { k: 'inc', n: '기타수입', g: '수입', b: 0 },
  { k: 'inspay', n: '보험급여', g: '수입', b: 0 },
  { k: 'house', n: '주거·관리비', g: '고정비', b: 0 },
  { k: 'tel', n: '통신·구독', g: '고정비', b: 0 },
  { k: 'ins', n: '보험', g: '고정비', b: 0 },
  { k: 'loan', n: '대출·할부', g: '고정비', b: 0 },
  { k: 'edu', n: '교육·학원', g: '고정비', b: 0 },
  { k: 'shop', n: '생필품·쇼핑', g: '생활비', b: 0 },
  { k: 'eat', n: '외식·배달·카페', g: '생활비', b: 0 },
  { k: 'mart', n: '장보기', g: '생활비', b: 0 },
  { k: 'jeonju', n: '가족생활비', g: '생활비', b: 0 },
  { k: 'med', n: '의료·약국', g: '생활비', b: 0 },
  { k: 'kid', n: '자녀용돈·학교', g: '생활비', b: 0 },
  { k: 'snack', n: '편의점·간식', g: '생활비', b: 0 },
  { k: 'gimhae', n: '개인식비', g: '개인', b: 0 },
  { k: 'meet', n: '경조사·모임', g: '모임·여가', b: 0 },
  { k: 'fun', n: '여가·문화', g: '모임·여가', b: 0 },
  { k: 'etc', n: '세금·기타·예비', g: '예비·세금', b: 0 },
  { k: 'xfer', n: '이체·카드대금', g: '제외', b: 0 },
];
const R = (cat, list) => list.split(',').map(kw => ({ kw: kw.trim(), cat, acct: '전체', dir: '전체', amt: '', memo: '' }));
export const DEFAULT_RULES = [
  ...R('shop', '쿠팡,다이소,올리브영,무신사,11번가,지마켓,G마켓,옥션,위메프,티몬,SSG,이케아,아성다이소'),
  ...R('eat', '배달의민족,배민,요기요,쿠팡이츠,스타벅스,이디야,투썸,메가커피,메가MGC,빽다방,컴포즈,커피,카페,맥도날드,버거킹,롯데리아,치킨,피자,식당,국밥,김밥,분식'),
  ...R('mart', '이마트,홈플러스,롯데마트,하나로마트,농협하나로,코스트코,식자재,정육,반찬'),
  ...R('med', '약국,병원,의원,소아과,치과,한의원,내과,안과,이비인후과'),
  ...R('kid', '학교,문구,준비물,아이 용돈'),
  ...R('snack', 'GS25,지에스25,CU,씨유,세븐일레븐,이마트24,편의점'),
  ...R('meet', '축의,부의,조의,경조'),
  ...R('fun', 'CGV,메가박스,롯데시네마,교보문고,영풍문고,예스24,yes24'),
  ...R('tel', 'SKT,SK텔레콤,KT,LG유플러스,LGU+,넷플릭스,유튜브,디즈니플러스,티빙,웨이브'),
  ...R('house', '관리비,전기요금,한전,도시가스,가스요금,수도요금'),
  ...R('ins', '보험,생명,화재,손해보험'),
  ...R('loan', '대출이자,원리금,할부금,캐피탈'),
  ...R('etc', '국세,지방세,세금,과태료,하이패스,주유,주유소'),
  ...R('salary', '급여,월급,상여'),
  ...R('xfer', '카드대금,카드값'),
];
export const DEFAULT_SETTINGS = { deadlineDay: 0, deadlineTime: '21:00', notifyTime: '08:00', cardRemindDays: 2, settleDay: 15, settleTime: '20:00', payCheckTime: '20:00' };

/* 카드: ps/pe = 결제월 기준 이용기간 {m:개월차, d:일(31=말일)} */
export const newCard = (owner) => ({ id: uid(), name: '', owner, payDay: 1, ps: { m: -1, d: 1 }, pe: { m: -1, d: 31 }, stmtDay: 0 });

export function freshDB() {
  return {
    ver: 1, created: new Date().toISOString(),
    people: [
      { id: 'p1', name: '차장님', code: '' },
      { id: 'p2', name: '아내', code: '' },
    ],
    cats: DEFAULT_CATS.map(c => ({ ...c })),
    rules: DEFAULT_RULES.map((r, i) => ({ id: 'r' + (i + 1), ord: i + 1, ...r })),
    cards: [], tx: [], uploads: [], goals: [], formats: [], overdue: [], allocs: {}, payChecks: {},
    settings: { ...DEFAULT_SETTINGS },
  };
}

/* ---------- 저장소 (지금은 이 기기 안. 3단계에서 구글시트 연결) ---------- */
const KEY = 'sdb-v1', WHO = 'sdb-who', WN = 'sdb-wn';
const sheetOn = () => { try { return !!JSON.parse(localStorage.getItem('sdb-sync') || '{}').url; } catch { return false; } };
const readWn = () => { try { return localStorage.getItem(WN) || ''; } catch { return ''; } };
// Rev1.8: 저장할 때마다 '쓰기 번호'를 남긴다. 다른 창(홈 화면 앱·브라우저 탭)이 쓴 것이 있으면 다시 읽어 옛 사본을 보내지 않게 한다
export const store = {
  db: null, wn: '',
  read() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { d = null; }
    return d && d.ver === 1 ? migrate(d) : freshDB();
  },
  load() { this.db = this.read(); this.wn = readWn(); return this.db; },
  // 다른 창이 저장했으면 같은 객체 안을 새 내용으로 바꿔 넣는다 (app.js가 쥔 db 참조는 그대로)
  refresh() {
    const w = readWn();
    if (!w || w === this.wn) return false;
    const n = this.read();
    for (const k of Object.keys(this.db)) delete this.db[k];
    Object.assign(this.db, n);
    this.wn = w;
    return true;
  },
  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.db));
      this.wn = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      localStorage.setItem(WN, this.wn);
      return true;
    } catch { return false; }
  },
  reset() { const keep = this.db; for (const k of Object.keys(keep || {})) delete keep[k]; Object.assign(keep || (this.db = {}), freshDB()); this.save(); },
  get who() { try { return localStorage.getItem(WHO) || ''; } catch { return ''; } },
  set who(v) { try { v ? localStorage.setItem(WHO, v) : localStorage.removeItem(WHO); } catch { /* 무시 */ } },
  KEY, WN,
};
function migrate(d) {
  const f = freshDB();
  for (const k of Object.keys(f)) if (d[k] === undefined) d[k] = f[k];
  d.settings = { ...DEFAULT_SETTINGS, ...d.settings };
  // Rev1.3: 규칙 모양 {id, ord, kw, acct, dir, amt, cat, memo}
  d.rules.forEach((r, i) => { if (!r.id) r.id = 'r' + uid(); if (r.ord === undefined || r.ord === '') r.ord = i + 1; r.acct ??= '전체'; r.dir ??= '전체'; r.amt ??= ''; r.memo ??= ''; });
  // Rev1.8: 시트에 연결된 뒤에는 기본 카테고리를 끼워 넣지 않는다 (시트 cats가 원본)
  if (!sheetOn() && !d.cats.some(c => c.k === 'inspay')) d.cats.splice(2, 0, { k: 'inspay', n: '보험급여', g: '수입', b: 0 });
  return d;
}

/* ---------- 코드 로그인 ---------- */
export const DEMO_CODES = { p1: '1111', p2: '2222' };
export async function hashCode(code) {
  const s = 'sdb:' + String(code).trim();
  if (globalThis.crypto?.subtle) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  return 'plain:' + s;
}
export async function login(db, code) {
  const h = await hashCode(code);
  for (const p of db.people) {
    const ph = p.code || await hashCode(DEMO_CODES[p.id]);
    if (ph === h) return p;
  }
  return null;
}

/* ---------- 분류 ---------- */
export const catOf = (db, k) => db.cats.find(c => c.k === k);
export const catName = (db, k) => k ? (catOf(db, k)?.n || '미분류') : '미분류';
export const groupOf = (db, k) => catOf(db, k)?.g || '';
export const personName = (db, id) => db.people.find(p => p.id === id)?.name || '?';
export const cardName = (db, id) => db.cards.find(c => c.id === id)?.name || '카드';

const CARD_PAY = /(카드\s*(대금|결제|값|자동이체)|(신한|국민|kb|삼성|현대|롯데|하나|우리|농협|nh|bc|비씨|씨티|카카오)\s*카드)/i;
export const groups = db => [...new Set([...GROUPS.filter(g => g !== '제외'), ...db.cats.map(c => c.g).filter(Boolean), '제외'])];
export const IRREG = c => c && (c.k === 'inspay' || /비정기|보험급여/.test(c.n));
// 규칙: kw가 (구분+내용+메모)에 있고 AND acct(전체/계좌) AND dir(전체/입금/출금) AND amt(빈칸/|금액|). 여러 개면 ord 큰 것
export function ruleHit(r, hay, amt, acct) {
  const k = norm(r.kw);
  if (!k || !hay.includes(k)) return false;
  if (r.acct && r.acct !== '전체' && norm(r.acct) !== norm(acct)) return false;
  if (r.dir === '입금' && !(amt > 0)) return false;
  if (r.dir === '출금' && !(amt < 0)) return false;
  if (r.amt !== '' && r.amt !== undefined && r.amt !== null && Math.abs(+r.amt) !== Math.abs(amt)) return false;
  return true;
}
export function matchRule(db, desc, amt, acct = '', memo = '') {
  const hay = norm(desc) + '|' + norm(memo);
  let best = null;
  for (const r of db.rules) if (catOf(db, r.cat) && ruleHit(r, hay, amt, acct) && (!best || (+r.ord || 0) >= (+best.ord || 0))) best = r;
  return best;
}
export function classify(db, desc, amt, card, acct = '', memo = '') {
  const r = matchRule(db, desc, amt, acct, memo);
  if (r) return r.cat;
  if (!card && amt < 0 && CARD_PAY.test(desc + ' ' + memo)) return 'xfer';
  if (amt > 0 && !card) return 'inc';
  return '';
}
export const nextOrd = db => db.rules.reduce((m, r) => Math.max(m, +r.ord || 0), 0) + 1;
export function addRule(db, r) {
  const rule = { id: 'r' + uid(), ord: nextOrd(db), kw: '', acct: '전체', dir: '전체', amt: '', cat: '', memo: '', ...r };
  db.rules.push(rule);
  return rule;
}
// 미분류를 고르면 규칙을 맨 끝(ord 최대)에 추가하고 같은 내용의 다른 미분류에도 적용
export function learnRule(db, desc, cat) {
  const kw = String(desc || '').replace(/\s+/g, ' ').trim().slice(0, 30);
  if (!kw || !cat) return 0;
  const same = db.rules.find(r => norm(r.kw) === norm(kw) && (r.acct || '전체') === '전체' && (r.dir || '전체') === '전체' && !r.amt);
  if (same) { same.cat = cat; same.ord = nextOrd(db); } else addRule(db, { kw, cat });
  let n = 0;
  for (const t of db.tx) if (!t.cat && norm(t.desc).includes(norm(kw))) { t.cat = cat; n++; }
  return n;
}

/* ---------- 거래 저장·중복 ---------- */
export const txKey = (who, card, date, time, amt, desc) => [who, card || 'bank', date, time || '', amt, norm(desc).slice(0, 40)].join('|');
// rows: [{date,time,desc,amt,memo}] — 같은 파일 안 동일 거래는 순번으로 구분
export function withKeys(rows, who, card) {
  const seen = {};
  return rows.map(r => {
    const base = txKey(who, card, r.date, r.time, r.amt, r.desc);
    seen[base] = (seen[base] || 0) + 1;
    return { ...r, key: base + '#' + seen[base] };
  });
}
export function splitDup(db, rows) {
  const have = new Set(db.tx.map(t => t.key));
  const fresh = [], dup = [];
  for (const r of rows) (have.has(r.key) ? dup : fresh).push(r);
  return { fresh, dup };
}
export function addTx(db, t) {
  db.tx.push({ id: uid(), at: new Date().toISOString(), memo: '', time: '', card: '', src: '', file: '', ...t });
}

/* ---------- 계산 ---------- */
export const inMonth = (t, ym) => t.date.startsWith(ym);
/* 기간: 'YYYY-MM'(달력월) 또는 {start,end} */
export const toPer = x => typeof x === 'string' ? { start: x + '-01', end: x + '-' + pad(dim(+x.slice(0, 4), +x.slice(5, 7))) } : x;
export const inPer = (t, per) => t.date >= per.start && t.date <= per.end;
export function monthSum(db, ym, who = 'all') {
  const per = toPer(ym);
  let inc = 0, exp = 0, fixed = 0, irr = 0;
  const byCat = {};
  for (const t of db.tx) {
    if (!inPer(t, per) || (who !== 'all' && t.who !== who)) continue;
    const g = groupOf(db, t.cat);
    if (g === '제외') continue;
    if (g === '수입') { if (IRREG(catOf(db, t.cat))) irr += t.amt; else inc += t.amt; continue; }
    if (!t.cat && t.amt > 0 && !t.card) { inc += t.amt; continue; }
    exp += -t.amt;
    if (g === '고정비') fixed += -t.amt;
    const k = t.cat || '';
    byCat[k] = (byCat[k] || 0) + -t.amt;
  }
  return { inc, exp, fixed, irr, sur: inc - exp, byCat };
}
export const LIVING = ['생활비', '개인'];
export function living(db, ym) {
  const s = monthSum(db, ym);
  const cats = db.cats.filter(c => LIVING.includes(c.g));
  const bud = cats.reduce((a, c) => a + (+c.b || 0), 0);
  const sp = cats.reduce((a, c) => a + (s.byCat[c.k] || 0), 0);
  return { bud, sp, left: bud - sp, cats, s };
}

/* 급여월: 결산 시작일(기본 15일) ~ 다음 달 그 전날 */
const dShift = (s, k) => { const d = new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10) + k); return ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
// Rev1.8: 결산 시작일이 토·일이면 직전 금요일부터. 시작일 3일 전 안에 급여가 들어왔으면 그날부터 (공휴일 대비)
let PAYDB = null;
export const usePayDb = d => { PAYDB = d; };
export const isPayCat = (db, k) => { const c = catOf(db, k); return !!c && c.g === '수입' && (k === 'salary' || /급여/.test(c.n)) && !IRREG(c); };
export function payStart(y, m, sd = 15, db = PAYDB) {
  const nominal = ymd(y, m, Math.min(sd, dim(y, m)));
  if (sd === 1) return nominal;
  const dow = new Date(y, m - 1, Math.min(sd, dim(y, m))).getDay();
  let start = dow === 6 ? dShift(nominal, -1) : dow === 0 ? dShift(nominal, -2) : nominal;
  if (db?.tx?.length) {
    const lo = dShift(nominal, -3);
    for (const t of db.tx) if (t.date >= lo && t.date < start && t.amt > 0 && isPayCat(db, t.cat)) start = t.date;
  }
  return start;
}
export function payPeriod(dateStr, sd = 15, db = PAYDB) {
  const [y, m] = dateStr.split('-').map(Number);
  const cur = payStart(y, m, sd, db);
  const s = dateStr >= cur ? { y, m } : addMonth(y, m, -1);
  const n = addMonth(s.y, s.m, 1);
  const start = dateStr >= cur ? cur : payStart(s.y, s.m, sd, db);
  const end = dShift(payStart(n.y, n.m, sd, db), -1);
  return { start, end, mode: 'pay', label: sd === 1 ? `${s.m}월` : `${s.m}월 급여월` };
}
export function calPeriod(dateStr) { const p = toPer(dateStr.slice(0, 7)); return { ...p, mode: 'cal', label: `${+dateStr.slice(5, 7)}월` }; }
export function periodOf(dateStr, mode, sd) { return mode === 'cal' ? calPeriod(dateStr) : payPeriod(dateStr, sd); }
export function shiftPeriod(per, k, sd) {
  const [y, m] = per.start.split('-').map(Number), a = addMonth(y, m, k);
  return per.mode === 'cal' ? calPeriod(ymd(a.y, a.m, 1)) : payPeriod(ymd(a.y, a.m, Math.min(sd, dim(a.y, a.m))), sd);
}
export const perLabel = per => `${md(per.start)}~${md(per.end)}`;
export const daysLeft = (per, today = todayStr()) => Math.max(0, Math.round((new Date(per.end) - new Date(today < per.start ? per.start : today)) / 864e5) + 1);

/* 연체: {id, kind, name, orig, left, due, plan} — 순서: 담보대출 → 카드 → 체납 → 기타 */
export const OD_KINDS = ['담보대출', '카드', '체납', '기타'];
export const odSorted = db => db.overdue.slice().sort((a, b) => OD_KINDS.indexOf(a.kind) - OD_KINDS.indexOf(b.kind) || (a.due || '9').localeCompare(b.due || '9'));
export function odSum(db) {
  const orig = db.overdue.reduce((a, o) => a + (+o.orig || 0), 0), left = db.overdue.reduce((a, o) => a + (+o.left || 0), 0);
  return { orig, left, p: orig ? 1 - left / orig : 1, n: db.overdue.filter(o => o.left > 0).length };
}

/* 급여 배분 (순서 고정): ① 연체 ② 다음 1일 카드 결제 ③ 고정지출 ④ 남은 돈 = 생활비 */
export function cardPaidOn(db, payDate) { // 그 결제일에 나간(나갈) 카드 합계
  return db.cards.reduce((a, c) => { const per = cardPeriod(c, payDate); return a + db.tx.filter(t => t.card === c.id && t.date >= per.start && t.date <= per.end && groupOf(db, t.cat) !== '제외').reduce((x, t) => x - t.amt, 0); }, 0);
}
export function allocPlan(db, per) {
  const sd = db.settings.settleDay, saved = db.allocs[per.start] || { items: {} };
  const prev = shiftPeriod(per, -1, sd), ps = monthSum(db, prev);
  const now = new Date(+per.start.slice(0, 4), +per.start.slice(5, 7) - 1, +per.start.slice(8, 10)); // 배분 기준일 = 급여월 시작
  const items = [];
  const it = (key, step, label, def, sub = '') => { const o = saved.items[key] || {}; items.push({ key, step, label, sub, def: Math.max(0, Math.round(def)), amt: o.amt ?? Math.max(0, Math.round(def)), done: !!o.done }); };
  for (const o of odSorted(db)) if (o.left > 0) it('od:' + o.id, 1, `${o.kind} · ${o.name}`, Math.min(o.left, +o.plan || o.left), `남은 ${won(o.left)}${o.due ? ' · ' + md(o.due) + '까지' : ''}`);
  if (db.cards.length) {
    const pay = nextPayDate(1, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
    const soFar = cardDue(db, now).total, last = cardPaidOn(db, addMonthDate(pay, -1));
    it('card', 2, `${pay.m}/${pay.d} 카드 결제액`, Math.max(soFar, last), `지금까지 ${won(soFar)} · 지난번 ${won(last)}`);
  }
  for (const c of db.cats.filter(c => c.g === '고정비')) { const v = +c.b || ps.byCat[c.k] || 0; if (v) it('fx:' + c.k, 3, c.n, v, c.b ? '예산' : '지난 급여월 실적'); }
  // Rev2.1: 재원 = 이번 급여월 정기 수입 전체 (들어온 건 실제, 아직이면 예산, 비정기 제외). 수동 값(saved.inc)이 있으면 우선
  const ip = incomePlan(db, per);
  const src = ip.rows.filter(r => r.a || r.b).map(r => ({ k: r.k, n: r.n, amt: r.a || r.b, wait: r.wait }));
  const prevReg = monthSum(db, prev).inc;
  const incDef = ip.fc || prevReg;
  const inc = saved.inc ?? incDef;
  const used = items.reduce((a, i) => a + i.amt, 0), left = inc - used;
  const weeks = Math.max(1, Math.round((new Date(per.end) - new Date(per.start)) / 864e5 + 1) / 7);
  return { items, inc, incDef, src, srcFromPrev: !ip.fc && !!prevReg, manual: saved.inc !== undefined && saved.inc !== null, used, left, weekly: left / weeks, done: items.filter(i => i.done).length };
}
const addMonthDate = (p, k) => { const a = addMonth(p.y, p.m, k); return { y: a.y, m: a.m, d: Math.min(p.d, dim(a.y, a.m)) }; };

/* Rev1.9: 수입 예산 대비 — 항목별 예상(cats.b)·실제·차이. 비정기(보험급여 등)는 차이 계산에서 뺌 */
export function incomePlan(db, per) {
  const s = monthSum(db, per);
  const got = {};
  for (const t of db.tx) if (inPer(t, per) && groupOf(db, t.cat) === '수입') got[t.cat] = (got[t.cat] || 0) + t.amt;
  const rows = db.cats.filter(c => c.g === '수입' && !IRREG(c) && ((+c.b || 0) > 0 || got[c.k]))
    .map(c => { const b = +c.b || 0, a = got[c.k] || 0; return { k: c.k, n: c.n, b, a, diff: b ? a - b : null, wait: b > 0 && !a }; })
    .sort((x, y) => y.b - x.b || y.a - x.a);
  const exp = rows.reduce((t, r) => t + r.b, 0);
  const act = rows.reduce((t, r) => t + r.a, 0); // Rev2.1: 예산 없는 수입(이자·기타)도 실제 합계에 넣음
  // Rev2.1: '입금 전'은 부족 계산에서 빼고 따로 보여 줌. 부족 = 이미 들어온 예산 항목의 (실제 − 예산) 합
  const recv = rows.filter(r => r.b && !r.wait), waits = rows.filter(r => r.wait);
  const short = recv.reduce((t, r) => t + (r.a - r.b), 0);
  const fc = rows.reduce((t, r) => t + (r.a || r.b), 0); // 예상 수입: 들어온 건 실제, 아직이면 예산
  const spendBud = db.cats.filter(c => !['수입', '제외'].includes(c.g)).reduce((t, c) => t + (+c.b || 0), 0);
  return { rows, exp, act, short, waitN: waits.length, waitAmt: waits.reduce((t, r) => t + r.b, 0), fc, irr: s.irr, budSur: spendBud ? exp - spendBud : null, sur: s.sur };
}

/* Rev2.1: 예상 잉여 = 예상 수입 − (지금까지 지출 + 지출 항목별 남은 예산 max(0, 예산 − 실제)) */
export function forecast(db, per) {
  const s = monthSum(db, per), ip = incomePlan(db, per);
  const remain = db.cats.filter(c => !['수입', '제외'].includes(c.g)).reduce((t, c) => t + Math.max(0, (+c.b || 0) - (s.byCat[c.k] || 0)), 0);
  return { fc: ip.fc, spent: s.exp, remain, sur: ip.fc - s.exp - remain };
}

/* 주간 올리기: 월 00:00 ~ 일 마감(기본 21:00) */
export function weekWindow(now = new Date(), st = DEFAULT_SETTINGS) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dow = (d.getDay() + 6) % 7; // 월=0
  const mon = new Date(d); mon.setDate(d.getDate() - dow);
  const [hh, mm] = (st.deadlineTime || '21:00').split(':').map(Number);
  const due = new Date(mon); due.setDate(mon.getDate() + 6); due.setHours(hh, mm, 0, 0);
  return { start: mon, due };
}
export function weekStatus(db, now = new Date()) {
  const { start, due } = weekWindow(now, db.settings);
  return db.people.map(p => {
    const ups = db.uploads.filter(u => u.who === p.id && new Date(u.at) >= start);
    const last = ups.sort((a, b) => b.at.localeCompare(a.at))[0];
    const st = last ? 'ok' : now > due ? 'late' : 'wait';
    return { p, st, last, n: ups.length, due };
  });
}

/* 카드 결제 예정 */
export function nextPayDate(payDay, now = new Date()) {
  const y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate();
  const pd = Math.min(payDay, dim(y, m));
  if (d <= pd) return { y, m, d: pd };
  const n = addMonth(y, m, 1);
  return { y: n.y, m: n.m, d: Math.min(payDay, dim(n.y, n.m)) };
}
export function cardPeriod(card, pay) {
  const s = addMonth(pay.y, pay.m, card.ps.m), e = addMonth(pay.y, pay.m, card.pe.m);
  return { start: ymd(s.y, s.m, Math.min(card.ps.d, dim(s.y, s.m))), end: ymd(e.y, e.m, Math.min(card.pe.d, dim(e.y, e.m))) };
}
export function cardDue(db, now = new Date()) {
  const lines = db.cards.map(c => {
    const pay = nextPayDate(c.payDay || 1, now), per = cardPeriod(c, pay);
    const amt = db.tx.filter(t => t.card === c.id && t.date >= per.start && t.date <= per.end && groupOf(db, t.cat) !== '제외')
      .reduce((a, t) => a - t.amt, 0);
    const open = todayStr() <= per.end;
    return { c, pay, per, amt, open };
  });
  return { lines, total: lines.reduce((a, l) => a + l.amt, 0) };
}
export const periodLabel = c => {
  const f = (p) => `${p.m === 0 ? '당월' : p.m === -1 ? '전월' : p.m === -2 ? '전전월' : p.m + '월'} ${p.d >= 31 ? '말일' : p.d + '일'}`;
  return `${f(c.ps)} ~ ${f(c.pe)}`;
};

/* 목표 진행 */
export function goalProgress(db, g, ym) { // ym: 'YYYY-MM' 또는 기간
  if (g.ty === 'cut') { const s = monthSum(db, ym).byCat[g.cat] || 0; return { cur: s, p: g.tg ? s / g.tg : 0 }; }
  return { cur: +g.cur || 0, p: g.tg ? (+g.cur || 0) / g.tg : 0 };
}
