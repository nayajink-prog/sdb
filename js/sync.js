// 삼도네 가계부 — 구글시트 동기화 (Rev1.7)
// 서버: apps-script/Code.gs · 규칙: docs/sync_Rev1.0.md
// 웹앱 주소와 동기화 키는 이 기기 localStorage에만 둔다 (백업 파일·저장소에 들어가지 않음).
// 바뀐 것 찾기: 마지막으로 시트와 맞춘 모습(snap)과 지금 자료를 비교한다.

export const TABLES = {
  tx: { pk: 'id', cols: ['id', 'date', 'time', 'desc', 'memo', 'amt', 'cat', 'who', 'card', 'src', 'acct', 'file', 'at', 'key'] },
  uploads: { pk: 'id', cols: ['id', 'who', 'at', 'file', 'src', 'n', 'dup'] },
  cats: { pk: 'k', cols: ['k', 'n', 'g', 'b'] },
  rules: { pk: 'id', cols: ['id', 'ord', 'kw', 'acct', 'dir', 'amt', 'cat', 'memo'] },
  cards: { pk: 'id', cols: ['id', 'name', 'owner', 'payDay', 'ps', 'pe', 'stmtDay'] },
  goals: { pk: 'id', cols: ['id', 'ty', 'n', 'tg', 'cur', 'cat', 'due', 'note'] },
  formats: { pk: 'sig', cols: ['sig', 'name', 'map'] },
  people: { pk: 'id', cols: ['id', 'name', 'code'] },
  settings: { pk: 'k', cols: ['k', 'v'] },
  overdue: { pk: 'id', cols: ['id', 'kind', 'name', 'orig', 'left', 'due', 'plan'] },
  allocs: { pk: 'periodStart', cols: ['periodStart', 'inc', 'items'] },
  payChecks: { pk: 'payDate', cols: ['payDate', 'bal', 'at'] },
};
const NUM_SET = ['deadlineDay', 'cardRemindDays', 'settleDay'];
const CFG = 'sdb-sync', SNAP = 'sdb-snap';
const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 무시 */ } }, del(k) { try { localStorage.removeItem(k); } catch { /* 무시 */ } } };

export const cfg = {
  get() { return ls.get(CFG, {}); },
  set(v) { ls.set(CFG, { ...this.get(), ...v }); },
  clear() { ls.del(CFG); ls.del(SNAP); },
  get on() { const c = this.get(); return !!(c.url && c.key); },
};

/* 앱 자료 → 표별 행 목록 */
const clean = v => (v === undefined || v === null) ? '' : v;
function project(name, o) { const r = {}; for (const c of TABLES[name].cols) r[c] = clean(o[c]); return r; }
export function tablesOf(db) {
  const t = {};
  for (const name of ['tx', 'uploads', 'cats', 'rules', 'cards', 'goals', 'formats', 'people', 'overdue']) t[name] = (db[name] || []).map(o => project(name, o));
  t.settings = Object.entries(db.settings || {}).map(([k, v]) => ({ k, v: clean(v) }));
  t.allocs = Object.entries(db.allocs || {}).map(([periodStart, a]) => ({ periodStart, inc: clean(a.inc), items: a.items || {} }));
  t.payChecks = Object.entries(db.payChecks || {}).map(([payDate, a]) => ({ payDate, bal: clean(a.bal), at: clean(a.at) }));
  return t;
}
const sig = o => JSON.stringify(o, Object.keys(o).sort());
// snap 한 칸 = {s: 내용 서명, a: 그 줄의 시트 _at(마지막으로 본 시각)}. Rev1.7 이전 snap은 문자열(서명만)
const sOf = e => typeof e === 'string' ? e : e?.s;
const aOf = e => typeof e === 'string' ? '' : (e?.a || '');
function snapOf(tables, atOf = () => '') { const s = {}; for (const [n, rows] of Object.entries(tables)) { s[n] = {}; for (const r of rows) { const id = String(r[TABLES[n].pk]); s[n][id] = { s: sig(r), a: atOf(n, id) }; } } return s; }

/* 바뀐 것: snap에 없거나 다르면 보냄, snap에만 있으면 _del */
export function diff(db, snap) {
  const now = tablesOf(db), changes = {};
  let n = 0;
  for (const [name, rows] of Object.entries(now)) {
    const pk = TABLES[name].pk, old = snap[name] || {}, seen = new Set(), list = [];
    // _base: 이 줄을 마지막으로 본 시트 시각. 시트가 그 뒤에 고쳐졌으면 서버(Rev1.1)가 쓰지 않고 conflict로 돌려줌
    const base = id => aOf(old[id]) ? { _base: aOf(old[id]) } : {};
    for (const r of rows) { const id = String(r[pk]); if (!id) continue; seen.add(id); if (sOf(old[id]) !== sig(r)) list.push({ ...r, ...base(id) }); }
    for (const id of Object.keys(old)) if (!seen.has(id)) list.push({ [pk]: id, _del: 1, ...base(id) });
    if (list.length) { changes[name] = list; n += list.length; }
  }
  return { changes, n, now };
}

/* 시트에서 받은 행을 앱 자료에 넣기 */
function num(v) { return v === '' || v === null || v === undefined || isNaN(+v) ? v : +v; }
export function apply(db, tables, { sheetFirst = false } = {}) {
  let changed = 0;
  for (const [name, rows] of Object.entries(tables || {})) {
    if (!TABLES[name] || !rows?.length) continue;
    const pk = TABLES[name].pk;
    if (name === 'settings') {
      for (const r of rows) { if (r._del) continue; db.settings[r.k] = NUM_SET.includes(r.k) ? num(r.v) : r.v; changed++; }
      continue;
    }
    if (name === 'allocs' || name === 'payChecks') {
      db[name] ||= {};
      for (const r of rows) {
        const id = String(r[pk]);
        if (r._del) { if (db[name][id]) { delete db[name][id]; changed++; } continue; }
        db[name][id] = name === 'allocs' ? { inc: r.inc === '' ? undefined : num(r.inc), items: typeof r.items === 'object' && r.items ? r.items : {} } : { bal: num(r.bal), at: r.at };
        changed++;
      }
      continue;
    }
    const live = rows.filter(r => !r._del);
    if (sheetFirst && (name === 'cats' || name === 'rules') && live.length) { // 처음 연결: 시트 것을 우선
      db[name] = live.map(r => fix(name, r));
      changed += live.length;
      continue;
    }
    const idx = new Map(db[name].map((o, i) => [String(o[pk]), i]));
    const drop = new Set();
    for (const r of rows) {
      const id = String(r[pk]);
      if (r._del) { if (idx.has(id)) { drop.add(id); changed++; } continue; }
      const o = fix(name, r);
      if (idx.has(id)) db[name][idx.get(id)] = { ...db[name][idx.get(id)], ...o };
      else { idx.set(id, db[name].length); db[name].push(o); }
      changed++;
    }
    if (drop.size) db[name] = db[name].filter(o => !drop.has(String(o[pk])));
  }
  return changed;
}
function fix(name, r) {
  const o = {};
  for (const c of TABLES[name].cols) o[c] = r[c] === undefined ? '' : r[c];
  if (name === 'tx') { o.amt = +o.amt || 0; }
  if (name === 'cats') o.b = +o.b || 0;
  if (name === 'rules') { o.ord = +o.ord || 0; o.acct ||= '전체'; o.dir ||= '전체'; }
  if (name === 'cards') { o.payDay = +o.payDay || 1; o.stmtDay = +o.stmtDay || 0; if (typeof o.ps !== 'object' || !o.ps) o.ps = { m: -1, d: 1 }; if (typeof o.pe !== 'object' || !o.pe) o.pe = { m: -1, d: 31 }; }
  if (name === 'goals') { o.tg = +o.tg || 0; o.cur = +o.cur || 0; }
  if (name === 'overdue') { o.orig = +o.orig || 0; o.left = +o.left || 0; o.plan = +o.plan || 0; }
  if (name === 'formats' && typeof o.map !== 'object') o.map = {};
  return o;
}

/* 서버 부르기 */
async function call(body, fetchImpl = globalThis.fetch) {
  const c = cfg.get();
  const r = await fetchImpl(c.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: c.key, ...body }), redirect: 'follow' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  if (!j.ok) throw new Error(j.err === 'key' ? '동기화 키가 맞지 않아요' : '서버 오류: ' + j.err);
  return j;
}
export const ping = (f) => call({ op: 'ping' }, f);
const minus2s = iso => new Date(new Date(iso).getTime() - 2000).toISOString();

/* 한 번 맞추기: (처음이면 pull 먼저) → push → pull → 병합 */
const rowOf = (n, r) => n === 'settings' ? { k: r.k, v: clean(r.v) } : n === 'allocs' ? { periodStart: r.periodStart, inc: clean(r.inc), items: r.items || {} } : n === 'payChecks' ? { payDate: r.payDate, bal: clean(r.bal), at: clean(r.at) } : project(n, fix(n, r));
const atStr = v => v ? String(v) : '';

export async function syncOnce(db, who, { fetchImpl } = {}) {
  const c = cfg.get();
  if (!c.url || !c.key) return { skipped: 'off' };
  if (db.demo) return { skipped: 'demo' };
  let snap = ls.get(SNAP, null), pulled = 0, pushed = 0, dup = [], conflicts = 0;
  if (!c.since || !snap) { // 처음 연결
    const j = await call({ op: 'pull', since: '' }, fetchImpl);
    pulled += apply(db, j.tables, { sheetFirst: true });
    const live = Object.fromEntries(Object.entries(j.tables || {}).filter(([n]) => TABLES[n]).map(([n, rows]) => [n, (rows || []).filter(r => !r._del)]));
    const ats = {}; for (const [n, rows] of Object.entries(live)) { ats[n] = {}; for (const r of rows) ats[n][String(r[TABLES[n].pk])] = atStr(r._at); }
    snap = snapOf(Object.fromEntries(Object.entries(live).map(([n, rows]) => [n, rows.map(r => rowOf(n, r))])), (n, id) => ats[n]?.[id] || '');
    cfg.set({ since: minus2s(j.now) });
  }
  const ns = JSON.parse(JSON.stringify(snap)); // 다음 snap: 지금 것에서 시작해 보낸 줄·받은 줄만 고침
  const d = diff(db, snap);
  let conf = {};
  if (d.n) {
    const j = await call({ op: 'push', who, changes: d.changes }, fetchImpl);
    pushed = j.saved; dup = j.dup || []; conf = j.conflict || {};
    const ds = new Set(dup);
    if (dup.length) db.tx = db.tx.filter(t => !ds.has(t.key)); // 다른 폰이 먼저 올린 같은 거래
    for (const [n, rows] of Object.entries(d.changes)) {
      const pk = TABLES[n].pk, cs = new Set((conf[n] || []).map(String)); ns[n] ||= {};
      conflicts += cs.size;
      for (const r of rows) {
        const id = String(r[pk]);
        if (cs.has(id) || (n === 'tx' && r.key && ds.has(r.key))) continue; // 충돌·중복은 snap을 그대로 두고 시트 것을 받음
        if (r._del) { delete ns[n][id]; continue; }
        const { _base, ...row } = r;
        ns[n][id] = { s: sig(row), a: atStr(j.now) };
      }
    }
  }
  // 충돌이 있으면 시트 전체를 받아 시트 값을 따름 (손으로 고친 줄은 _at이 since보다 이를 수 있음)
  const legacy = Object.values(snap).some(t => Object.values(t || {}).some(e => typeof e === 'string')); // Rev1.7 이전 snap: 한 번 전체를 받아 줄마다 시각을 채움
  const j = await call({ op: 'pull', since: conflicts || legacy ? '' : (cfg.get().since || '') }, fetchImpl);
  pulled += apply(db, j.tables);
  const after = tablesOf(db);
  for (const [n, rows] of Object.entries(j.tables || {})) {
    if (!TABLES[n]) continue;
    const pk = TABLES[n].pk; ns[n] ||= {};
    for (const r of rows || []) {
      const id = String(r[pk]);
      if (r._del) { delete ns[n][id]; continue; }
      const cur = after[n].find(x => String(x[pk]) === id);
      if (cur) ns[n][id] = { s: sig(cur), a: atStr(r._at) || aOf(ns[n][id]) };
    }
  }
  cfg.set({ since: minus2s(j.now), last: new Date().toISOString(), err: '' });
  ls.set(SNAP, ns);
  return { pushed, pulled, dup: dup.length, conflicts };
}
