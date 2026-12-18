// 삼도네 가계부 — 화면 (Rev2.1)
import * as C from './core.js';
import * as P from './parse.js';
import { loadDemo } from './demo.js';
import * as Sync from './sync.js';

const { esc, won, num, md } = C;
const $ = id => document.getElementById(id);
/* Rev1.8 상시 규칙: 확대·축소 막기 (메뉴 고정), 대신 글자 크기 3단 (이 기기만) */
const FS = { get() { try { return localStorage.getItem('sdb-fs') || 'm'; } catch { return 'm'; } }, set(v) { try { localStorage.setItem('sdb-fs', v); } catch { /* 무시 */ } document.documentElement.dataset.fs = v; } };
document.documentElement.dataset.fs = FS.get();
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
let lastTouch = 0;
document.addEventListener('touchend', e => { const n = Date.now(); if (n - lastTouch < 300 && !e.target.closest('input,select,textarea')) e.preventDefault(); lastTouch = n; }, { passive: false });
const db = C.store.load();
C.usePayDb(db); // Rev1.8: 급여월 경계에 실제 급여일 반영 (store.refresh는 같은 객체를 고침)
const st = {
  me: '', tab: 'home', ym: C.monthOf(C.todayStr()), view: 'all', per: null, pmode: 'pay', allocPer: null,
  pend: null,      // 올린 파일 미리보기
  editCard: null, ruleQ: '', gty: 'save', cashSign: -1, busy: false,
};
// 저장된 로그인 확인
{ const w = C.store.who; if (db.people.some(p => p.id === w)) st.me = w; }

let tt;
function toast(m) { const e = $('toast'); e.textContent = m; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 1800); }
function save() { if (!C.store.save()) toast('저장 공간이 부족해요. 설정에서 백업 후 정리해 주세요'); scheduleSync(); }

/* ---------- 시트 동기화 (Rev1.8) ---------- */
let syncTimer = null, syncing = false, syncAgain = false;
function scheduleSync(ms = 3000) { if (!Sync.cfg.on || !st.me) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => doSync(), ms); }
async function doSync(manual = false) {
  if (!Sync.cfg.on || !st.me) { if (manual) toast('설정에서 웹앱 주소와 동기화 키를 먼저 넣어 주세요'); return; }
  if (syncing) { syncAgain = true; return; }
  if (db.demo) { if (manual) toast('예시 데이터가 들어 있어 동기화하지 않아요. 먼저 모두 지워 주세요'); return; }
  if (!navigator.onLine) { if (manual) toast('인터넷이 끊겨 있어요. 연결되면 다시 맞춰요'); return; }
  syncing = true; st.syncState = '맞추는 중…'; if (st.tab === 'set') render();
  try {
    if (C.store.refresh()) render(); // Rev1.8: 다른 창이 저장한 최신 자료로 먼저 맞춤 (옛 사본을 보내지 않음)
    const r = await Sync.syncOnce(db, st.me);
    C.store.save();
    st.syncState = '';
    if (manual || r.conflicts) toast(`맞췄어요 · 보냄 ${r.pushed || 0} · 받음 ${r.pulled || 0}${r.dup ? ` · 겹침 ${r.dup}` : ''}${r.conflicts ? ` · 시트에서 먼저 고친 ${r.conflicts}건은 시트 값으로` : ''}`);
    const a = document.activeElement;
    if (!(a && /INPUT|SELECT|TEXTAREA/.test(a.tagName) && a.id !== 'code')) render();
  } catch (e) {
    Sync.cfg.set({ err: String(e.message || e), errAt: new Date().toISOString() });
    st.syncState = '';
    if (manual) toast('동기화 실패: ' + (e.message || e)); else if (st.tab === 'set') render();
  } finally {
    syncing = false;
    if (syncAgain) { syncAgain = false; scheduleSync(1000); }
  }
}
addEventListener('online', () => scheduleSync(500));
// Rev1.8: 다른 창이 저장하면 이 창도 바로 새 자료로 바꿈
addEventListener('storage', e => {
  if (e.key !== C.store.WN && e.key !== C.store.KEY) return;
  if (!C.store.refresh()) return;
  if (st.me && !db.people.some(p => p.id === st.me)) st.me = '';
  const a = document.activeElement;
  if (!(a && /INPUT|SELECT|TEXTAREA/.test(a.tagName))) render();
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (C.store.refresh()) render(); scheduleSync(500); } });

const ICONS = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z', up: 'M12 16V4m0 0l-5 5m5-5l5 5M4 20h16', sp: 'M5 20V10m7 10V4m7 16v-7',
  goal: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zm0-5a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm0-3a1 1 0 1 0 0-2',
  set: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-1-3-2 .3-1.5-1.5L17 5l-3-1-1 2h-2l-1-2-3 1 .5 2L6 8.5 4 8l-1 3 2 1v1l-2 1 1 3 2-.3 1.5 1.5L7 19l3 1 1-2h2l1 2 3-1-.5-2 1.5-1.5 2 .3 1-3-2-1z',
};
const SD = () => db.settings.settleDay || 15;
// Rev2.0: 이모지 대신 선 아이콘 (하단 탭과 같은 굵기 1.8)
const IC = {
  clip: 'M9 3h6v3H9zM8 4.5H5V21h14V4.5h-3M8 11h8M8 15h8M8 19h5', tag: 'M3 3h8l10 10-8 8L3 11zM7.5 7.5h.01',
  card: 'M3 6h18v12H3zM3 10h18M7 15h3', target: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zm0-5a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm0-3a1 1 0 1 0 0-2',
  alert: 'M12 3l10 18H2zM12 10v5M12 18h.01', wallet: 'M3 7h17v13H3zM3 7l13-4v4M16 14h.01', cut: 'M6 9a3 3 0 1 0 0-.01M6 21a3 3 0 1 0 0-.01M8.5 7.5L20 18M8.5 16.5L20 6',
  save: 'M4 10h16v10H4zM2 6h20v4H2zM12 6v14', bank: 'M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18', lock: 'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3',
  sync: 'M20 12a8 8 0 0 1-14.5 4.5M4 12A8 8 0 0 1 18.5 7.5M19 3v5h-5M5 21v-5h5', up: 'M12 16V4m0 0l-5 5m5-5l5 5M4 20h16', check: 'M5 12l5 5 9-10',
};
const ic = k => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
const TABS = [['home', '홈'], ['up', '올리기'], ['sp', '지출'], ['goal', '목표'], ['set', '설정']];
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const barc = p => p >= 1 ? 'var(--hd)' : 'var(--ac)'; // Rev2.0: 넘으면 짙은 네이비, 아니면 파랑 (신호등 색 없음)
const meter = (label, s, b, sub = '') => {
  const p = b ? s / b : 0;
  return `<div class="ln"><span>${esc(label)}${sub}</span><span class="n">${won(s)}${b ? ' / ' + won(b) : ''}</span></div><div class="bar"><i style="width:${b ? Math.min(100, p * 100).toFixed(0) : 0}%;background:${barc(p)}"></i></div>`;
};
const catOpts = (sel, withNone = true) => (withNone ? `<option value="">미분류 ▾</option>` : '') +
  C.groups(db).map(g => { const cs = db.cats.filter(c => c.g === g); return cs.length ? `<optgroup label="${esc(g)}">${cs.map(c => `<option value="${esc(c.k)}" ${c.k === sel ? 'selected' : ''}>${esc(c.n)}</option>`).join('')}</optgroup>` : ''; }).join('');
const whoName = id => C.personName(db, id);
const ymLabel = ym => `${+ym.slice(5, 7)}월`;
const amtCls = a => a > 0 ? 'pos' : '';
const signed = a => (a > 0 ? '+' : '') + num(a);

/* ================= 로그인 ================= */
function loginView() {
  const demo = db.people.some(p => !p.code);
  return `<div class="login"><div class="logo big">삼도네<b>가계부</b></div>
  <p class="hs">사람마다 정한 코드로 들어와요</p>
  <form id="login" class="card form"><label>내 코드<input id="code" type="password" inputmode="numeric" autocomplete="current-password" placeholder="코드 입력" required></label>
  <button class="btn" type="submit">들어가기</button></form>
  ${demo ? `<div class="note center">아직 코드를 안 정했으면 시험용 코드: 차장님 <b>1111</b> · 아내 <b>2222</b><br>들어가서 설정 → 사람과 코드에서 바꿔 주세요</div>` : ''}
  <div class="ver">삼도네 가계부 ${C.VER}</div></div>`;
}

/* ================= 홈 ================= */
function home() {
  const now = new Date(), today = C.todayStr(), ym = C.payPeriod(today, SD());
  const y = now.getFullYear(), m = now.getMonth() + 1, day = now.getDate(), days = C.daysLeft(ym, today);
  const L = C.living(db, ym), s = L.s;
  const unc = db.tx.filter(t => !t.cat).length;
  const top = L.cats.map(c => ({ c, v: s.byCat[c.k] || 0 })).filter(x => x.c.b || x.v).sort((a, b) => (b.v / (b.c.b || 1e9)) - (a.v / (a.c.b || 1e9))).slice(0, 4);
  const due = C.cardDue(db, now);
  const ws = C.weekStatus(db, now);
  const goals = db.goals.slice(0, 3);
  const saveRate = s.inc ? Math.round(s.sur / s.inc * 100) : 0;
  return `<h1>${ym.label} 가계 상황</h1><div class="hs">${C.perLabel(ym)} · 남은 날 ${days}일 · ${esc(whoName(st.me))} 접속</div>
  ${settleCard(now)}${payCheckCard(now)}${allocCard(now)}
  ${!db.tx.length ? `<div class="card hint"><b>처음이시죠?</b> 아래 올리기 탭에서 은행·카드 파일을 올리거나 현금 지출을 적으면 여기 숫자가 채워져요.<div class="rowx" style="margin-top:8px"><button class="btn" data-tab="up">올리기로 가기</button><button class="btn s" data-act="demo">예시로 둘러보기</button></div></div>` : ''}
  ${unc ? `<button class="card banner" data-tab="up"><span class="cti">${ic('tag')}<span>미분류 <b>${unc}건</b>이 있어요</span></span><span>정리하기 ›</span></button>` : ''}
  <div class="card"><div class="ct">이번 급여월 수지 <span>들어온 돈 − 나간 돈</span></div>
  <div class="kpi"><div><small>수입${s.irr ? ` <em class="mu">+비정기 ${won(s.irr)}</em>` : ''}</small><span class="n">${won(s.inc)}</span></div><div><small>지출</small><span class="n">${won(s.exp)}</span></div><div><small>잉여 <em class="mu">지금까지</em></small><span class="n ${s.sur >= 0 ? 'pos' : 'neg'}">${s.sur >= 0 ? '+' : ''}${won(s.sur)}</span></div></div>
  <div class="ln"><span>고정비 ${s.inc ? Math.round(s.fixed / s.inc * 100) : 0}% · 생활비 ${won(L.sp)}</span><span class="chip ${saveRate >= 10 ? 'ok' : 'wait'}">저축률 ${saveRate}%</span></div>
  ${(() => { const f = C.forecast(db, ym); return f.fc ? `<div class="ln fcl"><span>예상 잉여 <em class="mu">급여월 끝 기준</em></span><b class="n navy">${f.sur >= 0 ? '+' : '−'}${won(Math.abs(f.sur))}</b></div>
  <div class="note m0">예상 수입 ${won(f.fc)} − 지금까지 지출 ${won(f.spent)} − 남은 예산 ${won(f.remain)}</div>` : ''; })()}</div>
  ${incomeCard(ym)}
  <div class="card"><div class="ct">생활비 남은 돈 <span>예산 ${won(L.bud)}</span></div>
  <div class="split"><span class="n big ${L.left < 0 && L.bud ? 'navy' : ''}">${L.bud ? won(L.left) : '사용 ' + won(L.sp)}</span><span class="mu">${!L.bud ? '설정에서 생활비 예산을 넣어 주세요' : L.left > 0 ? `하루 ${won(Math.max(0, Math.floor(L.left / days / 1000) * 1000))}씩 쓸 수 있어요` : '예산을 넘었어요'}</span></div>
  <div class="bar"><i style="width:${L.bud ? Math.min(100, L.sp / L.bud * 100).toFixed(0) : 0}%;background:${barc(L.bud ? L.sp / L.bud : 0)}"></i></div>
  ${top.map(x => meter(x.c.n, x.v, x.c.b)).join('')}</div>
  <div class="card"><div class="ct"><span class="cti">${ic('card')}다음 카드 결제</span> <span>${due.lines.length ? `${due.lines[0].pay.m}/${due.lines[0].pay.d}(${DOW[new Date(due.lines[0].pay.y, due.lines[0].pay.m - 1, due.lines[0].pay.d).getDay()]})` : '매월 1일'}</span></div>
  ${due.lines.length ? `<div class="split"><span class="n big">${won(due.total)}</span><span class="mu">${due.lines.some(l => l.open) ? '이용기간 진행 중 · 더 늘 수 있어요' : '이용기간 끝남 · 확정'}</span></div>
  ${due.lines.map(l => `<div class="ln"><span>${esc(l.c.name || '이름 없는 카드')} <em class="mu">${esc(whoName(l.c.owner))} · ${md(l.per.start)}~${md(l.per.end)}</em></span><span class="n">${won(l.amt)}</span></div>`).join('')}`
    : `<div class="mu" style="font-size:13px">카드를 등록하면 1일에 나갈 금액을 미리 보여 드려요.</div><button class="btn s" style="margin-top:8px" data-act="goCards">카드 등록하기</button>`}</div>
  <div class="card"><div class="ct">이번 주 올리기 <span>마감 ${DOW[db.settings.deadlineDay]}요일 ${esc(db.settings.deadlineTime)}</span></div><div class="up">
  ${ws.map(w => `<b>${esc(w.p.name)}</b><span>${w.last ? esc(w.last.src || w.last.file) + (w.n > 1 ? ` 외 ${w.n - 1}` : '') : '아직 안 올렸어요'}</span><span class="chip ${w.st}">${w.st === 'ok' ? md(C.localYmd(w.last.at)) + ' 올림' : w.st === 'wait' ? '대기' : '지남'}</span>`).join('')}</div>
  <div class="note">안 올린 사람에게만 ${DOW[(db.settings.deadlineDay + 1) % 7]}요일 ${esc(db.settings.notifyTime)} 알림 · 알림 연결은 5단계</div></div>
  <div class="card"><div class="ct"><span class="cti">${ic('target')}목표</span><span>${db.goals.length}개</span></div>
  ${odLine()}${goals.length ? goals.map(g => gline(g, ym)).join('') : db.overdue.length ? '' : `<div class="mu" style="font-size:13px">목표 탭에서 모으기·줄이기·갚기 목표를 추가해 보세요.</div>`}</div>`;
}
function odLine() {
  if (!db.overdue.length) return '';
  const o = C.odSum(db);
  return `<div class="ln"><span>연체 0 만들기</span><span class="n">${o.left ? won(o.left) + ' 남음' : '완료'}</span></div><div class="bar"><i style="width:${(o.p * 100).toFixed(0)}%;background:var(--hd)"></i></div>`;
}
/* 14일 결산 · 15일 급여 배분 · 말일 결제 점검 (홈 카드) */
function settleCard(now) {
  const sd = SD(), today = C.todayStr(), cur = C.payPeriod(today, sd);
  const last = today === cur.end; // 급여월 마지막 날(14일) = 결산
  const justStarted = C.daysLeft({ start: cur.start, end: today }, cur.start) <= 3 && !last; // 15~17일: 지난 급여월
  if (!last && !justStarted) return '';
  const per = last ? cur : C.shiftPeriod(cur, -1, sd), L = C.living(db, per), s = L.s, o = C.odSum(db);
  const over = L.cats.filter(c => c.b && (s.byCat[c.k] || 0) > c.b).map(c => c.n);
  return `<div class="card settle"><div class="ct"><span class="cti">${ic('clip')}${per.label} 결산</span> <span>${C.perLabel(per)}</span></div>
  <div class="kpi"><div><small>수입</small><span class="n">${won(s.inc)}</span></div><div><small>지출</small><span class="n">${won(s.exp)}</span></div><div><small>잉여</small><span class="n ${s.sur >= 0 ? 'pos' : 'neg'}">${s.sur >= 0 ? '+' : ''}${won(s.sur)}</span></div></div>
  <div class="ln"><span>생활비 ${won(L.sp)} / ${won(L.bud)}</span><span class="chip ${L.sp > L.bud ? 'late' : 'ok'}">${L.bud ? Math.round(L.sp / L.bud * 100) : 0}%</span></div>
  ${(() => { const ip = C.incomePlan(db, per); if (ip.budSur === null) return ''; const g = ip.sur - ip.budSur; return `<div class="ln"><span>예산 기준 잉여 ${ip.budSur >= 0 ? '+' : ''}${won(ip.budSur)} 대비</span><b class="n navy">${g >= 0 ? '+' : '−'}${won(Math.abs(g))}</b></div>`; })()}
  ${over.length ? `<div class="note">예산 넘은 곳: ${esc(over.join(', '))}</div>` : ''}
  ${db.overdue.length ? `<div class="ln"><span>연체 남은 것</span><b class="n navy">${o.left ? won(o.left) + ` · ${o.n}건` : '0원'}</b></div>` : ''}
  <button class="btn s sm" style="margin-top:10px" data-act="seePer" data-ps="${per.start}">지출에서 자세히</button></div>`;
}
function payCheckCard(now) {
  if (!db.cards.length) return '';
  const y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate(), last = C.dim(y, m);
  if (!(d >= last - 2 || d === 1)) return '';
  const pay = C.nextPayDate(1, now), key = C.ymd(pay.y, pay.m, pay.d);
  const due = C.cardDue(db, now).total, bal = db.payChecks[key]?.bal;
  const r = bal !== undefined && due ? bal / due : null;
  return `<div class="card ${r !== null && r < 1 ? 'warnc' : ''}"><div class="ct"><span class="cti">${ic('card')}${pay.m}/${pay.d} 카드 결제 점검</span> <span>${d === 1 ? '오늘 결제' : '결제 통장 잔액 확인'}</span></div>
  <div class="ln m2"><span>결제 예정</span><span class="n">${won(due)}</span></div>
  <form class="rowx" id="paychk" data-key="${key}" style="margin-top:8px"><input id="pc-bal" inputmode="numeric" placeholder="결제 통장 잔액" value="${bal ?? ''}" class="f1"><button class="btn sm" type="submit">확인</button></form>
  ${r !== null ? `<div class="ln"><span>준비율</span><span class="chip ${r >= 1 ? 'ok' : 'late'}">${Math.round(r * 100)}% ${r >= 1 ? '충분해요' : '· ' + won(due - bal) + ' 부족'}</span></div>` : ''}</div>`;
}
function allocCard(now) {
  const sd = SD(), per = C.payPeriod(C.todayStr(), sd), a = C.allocPlan(db, per);
  const dd = C.daysLeft({ start: per.start, end: C.todayStr() }, per.start);
  if (dd > 10) return ''; // 급여월 첫 열흘만 홈에 (목표·지출에서 언제든 열 수 있음)
  return `<button class="card alloc" data-act="openAlloc"><div class="ct"><span class="cti">${ic('wallet')}${per.label} 급여 배분</span> <span>${a.items.length ? `${a.done}/${a.items.length} 완료` : '열기'}</span></div>
  <div class="split"><span class="mu">① 연체 → ② 카드 → ③ 고정 → ④ 생활비</span><span class="n ${a.left < 0 ? 'navy' : ''}">생활비 ${won(a.left)}</span></div></button>`;
}
/* Rev1.9: 수입 카드 — 항목별 예상/실제/차이. 강조는 네이비 하나만 (신호등 색·이모지 없음) */
function incomeCard(per) {
  const ip = C.incomePlan(db, per);
  if (!ip.rows.length && !ip.irr) return '';
  const diffTxt = r => r.b === 0 ? '<span class="mu">예산 없음</span>' : r.wait ? '<span class="mu">입금 전</span>' : r.diff < 0 ? `<b class="navy">−${won(-r.diff)} 적게 들어옴</b>` : r.diff > 0 ? `<span class="navy">+${won(r.diff)} 더 들어옴</span>` : '<span class="mu">예상대로</span>';
  return `<div class="card inc"><div class="ct">수입 예산 대비 <span>예상 ${won(ip.exp)} · 실제 ${won(ip.act)}</span></div>
  <div class="scroll"><table class="itab"><tr><th>항목</th><th class="r">예상</th><th class="r">실제</th><th>차이</th></tr>
  ${ip.rows.map(r => `<tr><td>${esc(r.n)}</td><td class="m">${r.b ? num(r.b) : '-'}</td><td class="m">${r.a ? num(r.a) : '-'}</td><td>${diffTxt(r)}</td></tr>`).join('')}
  <tr class="tot"><td>합계</td><td class="m">${num(ip.exp)}</td><td class="m">${num(ip.act)}</td><td>${ip.short < 0 ? `<b class="navy">−${won(-ip.short)} 적게 들어옴</b>` : ip.short > 0 ? `<span class="navy">+${won(ip.short)} 더 들어옴</span>` : '<span class="mu">들어온 건 예상대로</span>'}</td></tr></table></div>
  ${ip.irr ? `<div class="note">+비정기 ${won(ip.irr)} (보험급여 등, 예산 비교에서 뺌)</div>` : ''}
  ${ip.waitN ? `<div class="ln"><span>입금 전 ${ip.waitN}건</span><span class="n">예상 ${won(ip.waitAmt)}</span></div><div class="note m0">입금 전 항목은 '적게 들어옴'에 넣지 않아요. 들어오면 저절로 바뀌어요</div>` : ''}</div>`;
}
function gline(g, ym) {
  const { cur, p } = C.goalProgress(db, g, ym);
  if (g.ty === 'cut') return `<div class="ln"><span class="cti">${ic('cut')}${esc(g.n)}</span><span class="n">${won(cur)} / ${won(g.tg)}</span></div><div class="bar"><i style="width:${Math.min(100, p * 100)}%;background:${barc(p)}"></i></div>`;
  return `<div class="ln"><span class="cti">${ic(g.ty === 'save' ? 'save' : 'bank')}${esc(g.n)}</span><span class="n">${Math.round(p * 100)}%</span></div><div class="bar"><i style="width:${Math.min(100, p * 100)}%;background:var(--ac)"></i></div>`;
}

/* ================= 올리기 ================= */
function srcOpts(sel) {
  const mine = db.cards.filter(c => c.owner === st.me), other = db.cards.filter(c => c.owner !== st.me);
  return `<option value="" ${!sel ? 'selected' : ''}>통장 (은행 거래내역)</option>` +
    [...mine, ...other].map(c => `<option value="${esc(c.id)}" ${c.id === sel ? 'selected' : ''}>카드 · ${esc(c.name || '이름 없는 카드')} (${esc(whoName(c.owner))})</option>`).join('');
}
function up() {
  const p = st.pend;
  const unc = db.tx.filter(t => !t.cat).sort((a, b) => b.date.localeCompare(a.date));
  const myUps = db.uploads.filter(u => u.who === st.me).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
  return `<h1>내역 올리기</h1><div class="hs">${esc(whoName(st.me))} 이름으로 올라가요 · 엑셀·CSV·PDF 받은 그대로</div>
  <label class="drop" id="drop"><input type="file" id="file" accept=".xlsx,.xls,.csv,.txt,.pdf" multiple hidden>
  <b class="cti">${ic('up')}파일 선택</b>토스 · KB국민 · 카카오뱅크 먼저 맞춰 두었어요<br>처음 보는 형식은 칸을 한 번만 짚어 주면 기억해요
  <span class="btn" style="margin-top:10px">${st.busy ? '읽는 중…' : '파일 고르기'}</span></label>
  ${p ? pendView(p) : ''}
  ${unc.length ? `<div class="card"><div class="ct"><span class="cti">${ic('tag')}미분류 정리</span> <span>${unc.length}건 · 고르면 규칙이 생겨요</span></div>
  <div class="scroll"><table><tr><th>날짜</th><th>내용</th><th class="r">금액</th><th>분류</th></tr>
  ${unc.slice(0, 40).map(t => `<tr><td>${md(t.date)}</td><td class="wrap">${esc(t.desc)}<div class="note m0">${esc(whoName(t.who))}${t.card ? ' · ' + esc(C.cardName(db, t.card)) : ''}</div></td><td class="m ${amtCls(t.amt)}">${signed(t.amt)}</td><td><select class="q" data-unc="${esc(t.id)}">${catOpts('')}</select></td></tr>`).join('')}</table></div>
  ${unc.length > 40 ? `<div class="note">앞의 40건만 보여요. 고르면 같은 내용은 한꺼번에 정리돼요</div>` : ''}</div>` : ''}
  <div class="card"><div class="ct">현금·직접 입력 <span>은행에 안 남는 돈</span></div>
  <form class="form" id="manual">
  <div class="seg m0">${[[-1, '지출'], [1, '수입']].map(([v, l]) => `<button type="button" data-cash="${v}" class="${st.cashSign === v ? 'on' : ''}">${l}</button>`).join('')}</div>
  <div class="rowx"><input id="m-amt" inputmode="numeric" placeholder="금액" class="f1" autocomplete="off"><input id="m-date" type="date" value="${C.todayStr()}" class="f1"></div>
  <div class="rowx"><select id="m-cat" class="f1">${catOpts(st.cashSign > 0 ? 'inc' : 'shop', false)}</select><select id="m-card" class="f1"><option value="">현금</option>${db.cards.map(c => `<option value="${esc(c.id)}">카드 · ${esc(c.name || '카드')}</option>`).join('')}</select></div>
  <input id="m-memo" placeholder="내용 (예: 시장 반찬)" maxlength="60"><button class="btn" type="submit">저장</button></form></div>
  <div class="card"><div class="ct">내가 올린 기록 <span>최근 5개</span></div>
  ${myUps.length ? `<div class="cols3">${myUps.map(u => `<span class="wrap">${esc(u.file)}</span><span class="mu">${md(C.localYmd(u.at))}</span><span class="n">${u.n}건</span>`).join('')}</div>` : `<div class="mu" style="font-size:13px">아직 없어요</div>`}</div>`;
}
function pendView(p) {
  if (p.needPw) return `<div class="card"><div class="ct"><span class="cti">${ic('lock')}${esc(p.file.name)}</span></div>
    <form class="form" id="pwform"><label>${p.pwWrong ? '<b class="navy">비밀번호가 틀렸어요.</b> 다시 넣어 주세요' : '이 파일은 비밀번호가 걸려 있어요. 저장하지 않고 이번에만 써요'}<input id="pw" type="password" autocomplete="off" required></label>
    <div class="rowx"><button class="btn" type="submit">열기</button><button class="btn s" type="button" data-act="cancel">취소</button></div></form></div>`;
  if (p.mapping) return mapView(p);
  const rows = p.rows, sel = rows.filter(r => r.on);
  const xf = rows.filter(r => r.cat === 'xfer').length, unc = sel.filter(r => !r.cat).length;
  return `<div class="card"><div class="ct wrap">${esc(p.file.name)} ${p.read.bank ? `<span class="chip ok">${esc(p.read.bank)}</span>` : ''}</div>
  <div class="grid2"><label class="lbl">어디 자료인가요?<select id="p-src">${srcOpts(p.card)}</select></label>
  <label class="lbl">계좌 이름 (규칙용)<input id="p-acct" value="${esc(p.acct || '')}" list="acct-list" placeholder="예: 토스" maxlength="20"></label></div>
  <datalist id="acct-list">${accts().map(a => `<option value="${esc(a)}">`).join('')}</datalist>
  <div class="sum">${p.total}건 읽음 · <b>새 거래 ${rows.length}건</b> · 겹친 ${p.dup}건 제외${xf ? ` · 카드대금 ${xf}건은 손익에서 빼요` : ''}${unc ? ` · <span class="warnt">미분류 ${unc}</span>` : ''}</div>
  ${p.check ? `<div class="sum ${p.check.bad ? 'warnt' : 'navy'}">${p.check.bad ? `잔액 검산 ${p.check.pairs}곳 중 ${p.check.bad}곳이 안 맞아요 · 빠진 거래가 있는지 봐 주세요` : `잔액 검산 ${p.check.pairs}곳 모두 맞아요`}</div>` : ''}
  ${rows.length ? `<div class="scroll"><table><tr><th><input type="checkbox" id="p-all" ${sel.length === rows.length ? 'checked' : ''} aria-label="모두"></th><th>날짜</th><th>내용</th><th class="r">금액</th><th>분류</th></tr>
  ${rows.map((r, i) => `<tr class="${r.on ? '' : 'off'}"><td><input type="checkbox" data-pon="${i}" ${r.on ? 'checked' : ''} aria-label="포함"></td><td>${md(r.date)}</td><td class="wrap">${esc(r.desc)}${r.memo ? `<div class="note m0">${esc(r.memo)}</div>` : ''}</td><td class="m ${amtCls(r.amt)}">${signed(r.amt)}</td><td><select data-pcat="${i}" class="${r.cat ? '' : 'q'}">${catOpts(r.cat)}</select></td></tr>`).join('')}</table></div>
  <div class="note">미분류를 고르면 다음부터 같은 곳은 자동으로 분류돼요 · 미분류로 저장해도 나중에 정리할 수 있어요</div>` : `<div class="mu" style="margin:6px 0">새로 넣을 거래가 없어요. 이미 다 올라가 있어요.</div>`}
  <div class="rowx" style="margin-top:10px">${sel.length ? `<button class="btn" data-act="savePend">${sel.length}건 저장하기</button>` : rows.length ? '' : `<button class="btn" data-act="savePend">올린 기록만 남기기</button>`}<button class="btn s" data-act="cancel">취소</button>${p.read.kind === 'table' ? `<button class="btn s" data-act="remap">칸 다시 짚기</button>` : ''}</div>
  ${p.queue?.length ? `<div class="note">다음 파일 ${p.queue.length}개가 기다려요</div>` : ''}</div>`;
}
function mapView(p) {
  const rows = p.read.rows, mp = p.mapping;
  const hdr = rows[mp.hi] || [], ncol = Math.min(14, Math.max(...rows.slice(0, 40).map(r => r.length), 1));
  const colOpts = f => `<option value="">${f === 'date' || f === 'desc' ? '고르기' : '없음'}</option>` + Array.from({ length: ncol }, (_, j) => `<option value="${j}" ${mp.map[f] === j ? 'selected' : ''}>${String.fromCharCode(65 + j)}칸 ${esc(String(hdr[j] ?? '').slice(0, 10))}</option>`).join('');
  return `<div class="card"><div class="ct wrap">${esc(p.file.name)} <span class="chip wait">처음 보는 형식</span></div>
  <div class="sum">날짜·내용·금액이 어느 칸인지 한 번만 짚어 주세요. 다음부터는 기억해요.</div>
  <div class="scroll prev"><table><tr><th>줄</th>${Array.from({ length: ncol }, (_, j) => `<th>${String.fromCharCode(65 + j)}</th>`).join('')}</tr>
  ${rows.slice(0, 14).map((r, i) => `<tr class="${i === mp.hi ? 'hl' : ''}"><td>${i + 1}</td>${Array.from({ length: ncol }, (_, j) => `<td>${esc(String(r[j] instanceof Date ? r[j].toISOString().slice(0, 10) : r[j] ?? '').slice(0, 14))}</td>`).join('')}</tr>`).join('')}</table></div>
  <div class="form" style="margin-top:10px">
  <label class="lbl">칸 이름이 있는 줄<select id="mp-hi">${rows.slice(0, 30).map((r, i) => `<option value="${i}" ${i === mp.hi ? 'selected' : ''}>${i + 1}줄: ${esc(r.filter(Boolean).slice(0, 3).join(' · ').slice(0, 30))}</option>`).join('')}</select></label>
  <div class="grid2">${['date', 'desc', 'amt', 'out', 'in', 'time', 'memo'].map(f => `<label class="lbl">${P.FIELD_LABEL[f]}<select data-mp="${f}">${colOpts(f)}</select></label>`).join('')}</div>
  <div class="note m0">금액이 한 칸(+/−)이면 '금액', 출금·입금이 나뉘어 있으면 그 두 칸을 골라 주세요</div>
  <div class="rowx"><button class="btn" data-act="mapOk">이 형식 기억하고 읽기</button><button class="btn s" data-act="cancel">취소</button></div></div></div>`;
}

/* ================= 지출 ================= */
function sp() {
  if (!st.per || st.per.mode !== st.pmode) st.per = C.periodOf(C.todayStr(), st.pmode, SD());
  const ym = st.per, v = st.view, s = C.monthSum(db, ym, v);
  const exCats = db.cats.filter(c => !['수입', '제외'].includes(c.g));
  const rows = [...exCats.map(c => ({ n: c.n, g: c.g, s: s.byCat[c.k] || 0, b: v === 'all' ? +c.b || 0 : 0 })), { n: '미분류', g: '', s: s.byCat[''] || 0, b: 0 }]
    .filter(r => r.s || r.b).sort((a, b) => b.s - a.s);
  const max = Math.max(1, ...rows.map(r => r.s));
  const list = db.tx.filter(t => C.inPer(t, ym) && (v === 'all' || t.who === v)).sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));
  const months = [-2, -1, 0].map(k => { const pp = C.shiftPeriod(ym, k, SD()); return { per: pp, v: C.living(db, pp).sp }; });
  const curPer = C.periodOf(C.todayStr(), ym.mode, SD());
  const lb = C.living(db, ym).bud, mx = Math.max(lb, ...months.map(x => x.v), 1);
  const per = db.people.map(p => ({ p, s: C.monthSum(db, ym, p.id) }));
  return `<h1>지출</h1>
  <div class="seg m0 center2">${[['pay', '급여월 ' + SD() + '일~'], ['cal', '달력월 1일~']].map(([k, l]) => `<button data-pmode="${k}" class="${st.pmode === k ? 'on' : ''}">${l}</button>`).join('')}</div>
  <div class="mnav"><button class="btn s sm" data-mon="-1" aria-label="이전">‹</button><div class="center"><b>${ym.label}</b><div class="note m0">${C.perLabel(ym)}</div></div><button class="btn s sm" data-mon="1" aria-label="다음">›</button></div>
  <div class="seg">${[['all', '둘 다'], ...db.people.map(p => [p.id, p.name])].map(([k, l]) => `<button data-v="${esc(k)}" class="${v === k ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>
  <div class="card"><div class="kpi"><div><small>수입</small><span class="n">${won(s.inc)}</span></div><div><small>지출</small><span class="n">${won(s.exp)}</span></div><div><small>잉여</small><span class="n ${s.sur >= 0 ? 'pos' : 'neg'}">${s.sur >= 0 ? '+' : ''}${won(s.sur)}</span></div></div></div>
  <div class="card"><div class="ct">카테고리별 <span>${v === 'all' ? '예산 대비' : '사람별은 예산 없이'}</span></div>
  ${rows.length ? rows.map(r => r.b ? meter(r.n, r.s, r.b) : `<div class="ln"><span>${esc(r.n)}${r.g === '고정비' ? ' <em class="mu">고정</em>' : ''}</span><span class="n">${won(r.s)}</span></div><div class="bar"><i style="width:${(r.s / max * 100).toFixed(0)}%;background:${r.n === '미분류' ? 'var(--hd)' : 'var(--mu2)'}"></i></div>`).join('') : `<div class="mu" style="font-size:13px">이 달 지출이 없어요</div>`}</div>
  ${v === 'all' ? `<div class="card"><div class="ct">사람별 <span>올린 사람 기준</span></div>${per.map(x => `<div class="ln"><span>${esc(x.p.name)}</span><span class="n">지출 ${won(x.s.exp)} · 수입 ${won(x.s.inc)}</span></div>`).join('')}</div>` : ''}
  <div class="card"><div class="ct">최근 3번 생활비 <span>예산 ${won(lb)}</span></div>
  ${months.map(x => `<div class="ln"><span>${x.per.label}${x.per.start === curPer.start ? '(진행)' : ''}</span><span class="n">${won(x.v)}</span></div><div class="bar"><i style="width:${(x.v / mx * 100).toFixed(0)}%;background:${lb && x.v > lb ? 'var(--bad)' : 'var(--ac)'}"></i></div>`).join('')}</div>
  <div class="card"><div class="ct">거래 내역 <span>${list.length}건</span></div>
  ${list.length ? `<div class="scroll"><table><tr><th>날짜</th><th>내용 · 분류</th><th>누가</th><th class="r">금액</th><th></th></tr>
  ${list.slice(0, 300).map(t => `<tr><td>${md(t.date)}</td><td class="wrap">${esc(t.desc)}<div><select class="mini ${t.cat ? '' : 'q'}" data-tcat="${esc(t.id)}">${catOpts(t.cat)}</select></div></td><td>${esc(whoName(t.who))}${t.card ? `<div class="note m0">${esc(C.cardName(db, t.card))}</div>` : ''}</td><td class="m ${amtCls(t.amt)}">${signed(t.amt)}</td><td><button class="x" data-del="${esc(t.id)}" aria-label="삭제">✕</button></td></tr>`).join('')}</table></div>` : `<div class="mu" style="font-size:13px">거래가 없어요</div>`}</div>`;
}

/* ================= 목표 ================= */
function goal() {
  const ym = C.payPeriod(C.todayStr(), SD()), t = st.gty;
  return `<h1>목표</h1><div class="hs">연체 0이 먼저 · 모으기 · 줄이기 · 갚기</div>
  ${odCard()}<button class="btn s" style="width:100%;margin-bottom:12px" data-act="openAlloc"><span class="cti">${ic('wallet')}이번 급여월 급여 배분 열기</span></button>
  <div class="card"><div class="ct">＋ 새 목표</div>
  <form class="form" id="gform"><div class="seg m0">${[['save', '모으기'], ['cut', '줄이기'], ['pay', '갚기']].map(([v, l]) => `<button type="button" data-gty="${v}" class="${t === v ? 'on' : ''}">${l}</button>`).join('')}</div>
  <label class="lbl">이름<input id="g-n" placeholder="${t === 'cut' ? '예: 배달 월 10만 이하' : t === 'pay' ? '예: 마이너스통장 갚기' : '예: 가족여행 200만'}" maxlength="40"></label>
  <div class="rowx"><label class="lbl f1">${t === 'cut' ? '한 달 한도' : t === 'pay' ? '갚을 전체 금액' : '목표 금액'}<input id="g-amt" inputmode="numeric"></label>
  ${t === 'cut' ? `<label class="lbl f1">카테고리<select id="g-cat">${catOpts('shop', false)}</select></label>` : `<label class="lbl f1">언제까지<input id="g-due" type="month"></label>`}</div>
  ${t !== 'cut' ? `<label class="lbl">지금까지 ${t === 'pay' ? '갚은' : '모은'} 금액<input id="g-cur" inputmode="numeric" placeholder="0"></label>` : ''}
  <button class="btn" type="submit">목표 추가</button></form></div>
  <div class="card">${db.goals.length ? db.goals.map(g => {
    const { cur, p } = C.goalProgress(db, g, ym);
    if (g.ty === 'cut') return `<div class="goal" style="border-color:${barc(p)}"><h4><span class="cti">${ic('cut')}${esc(g.n)}</span><span>매달 · ${esc(C.catName(db, g.cat))}</span></h4><div class="bar"><i style="width:${Math.min(100, p * 100)}%;background:${barc(p)}"></i></div>
    <div class="ln m2"><span>이번 급여월 ${won(cur)} / ${won(g.tg)}</span><span class="chip ${p >= 1 ? 'late' : p >= .8 ? 'wait' : 'ok'}">${p >= 1 ? '넘었어요' : '남은 ' + won(g.tg - cur)}</span></div>
    <div class="rowx gact"><button class="btn s sm" data-gdel="${esc(g.id)}">삭제</button></div></div>`;
    const c2 = 'var(--ac)';
    let pace = '';
    if (g.due && g.tg > cur) { const [dy, dm] = g.due.split('-').map(Number), now = new Date(); const months = (dy - now.getFullYear()) * 12 + dm - (now.getMonth() + 1); pace = months > 0 ? `매달 ${won(Math.ceil((g.tg - cur) / months / 1000) * 1000)}씩` : '기한이 지났어요'; }
    return `<div class="goal" style="border-color:${c2}"><h4><span class="cti">${ic(g.ty === 'save' ? 'save' : 'bank')}${esc(g.n)}</span><span>${g.due ? '~' + esc(g.due) : ''}</span></h4><div class="bar"><i style="width:${Math.min(100, p * 100)}%;background:${c2}"></i></div>
    <div class="ln m2"><span>${won(cur)} / ${won(g.tg)}${g.ty === 'pay' ? ` · ${won(g.tg - cur)} 남음` : ''}</span><span class="chip ${p >= 1 ? 'ok' : 'wait'}">${p >= 1 ? '달성' : Math.round(p * 100) + '%'}</span></div>
    ${pace || g.note ? `<div class="note">${esc([pace, g.note].filter(Boolean).join(' · '))}</div>` : ''}
    <div class="rowx gact"><input inputmode="numeric" placeholder="${g.ty === 'pay' ? '이번에 갚은 돈' : '이번에 모은 돈'}" data-gin="${esc(g.id)}" class="f1"><button class="btn sm" data-gadd="${esc(g.id)}">더하기</button><button class="btn s sm" data-gdel="${esc(g.id)}">삭제</button></div></div>`;
  }).join('') : `<div class="mu" style="font-size:13px">아직 목표가 없어요</div>`}</div>`;
}

/* ================= 연체 0 만들기 ================= */
function odCard() {
  const o = C.odSum(db), list = C.odSorted(db);
  return `<div class="card odc"><div class="ct"><span class="cti">${ic('alert')}연체 0 만들기</span><span>맨 위 고정 · 담보대출 → 카드 → 체납</span></div>
  ${list.length ? `<div class="split"><b class="n big navy">${o.left ? won(o.left) : '0원'}</b><span class="mu">${o.left ? `${o.n}건 남음 · ${Math.round(o.p * 100)}% 갚음` : '연체 없음'}</span></div>
  <div class="bar"><i style="width:${(o.p * 100).toFixed(0)}%;background:var(--ac)"></i></div>
  ${list.map(x => { const p = x.orig ? 1 - x.left / x.orig : 1; return `<div class="odrow ${x.left ? '' : 'done'}"><div class="ln m2"><span><span class="chip ${x.left ? 'late' : 'ok'}">${esc(x.kind)}</span> ${esc(x.name)}</span><span class="n">${x.left ? won(x.left) : '완료'}</span></div>
    <div class="bar thin"><i style="width:${(p * 100).toFixed(0)}%;background:var(--ac)"></i></div>
    <div class="note m0">${x.due ? `상환 예정 ${md(x.due)}` : '상환일 미정'}${x.plan ? ` · 급여 때 ${won(x.plan)}씩` : ''} · 처음 ${won(x.orig)}</div>
    ${x.left ? `<div class="rowx gact"><input inputmode="numeric" placeholder="이번에 갚은 돈" data-odin="${esc(x.id)}" class="f1"><button class="btn sm" data-odpay="${esc(x.id)}">갚음</button><button class="btn s sm" data-oddel="${esc(x.id)}">삭제</button></div>` : `<div class="rowx gact"><button class="btn s sm" data-oddel="${esc(x.id)}">지우기</button></div>`}</div>`; }).join('')}`
    : `<div class="mu" style="font-size:13px">연체가 없으면 비워 두세요. 생기면 바로 넣어서 0이 될 때까지 봐요.</div>`}
  ${st.odEdit === 'new' ? `<form class="form cform" id="odform"><div class="grid2"><label class="lbl">종류<select id="od-kind">${C.OD_KINDS.map(k => `<option>${k}</option>`).join('')}</select></label>
  <label class="lbl">상환 예정일<input id="od-due" type="date"></label></div>
  <label class="lbl">이름<input id="od-n" placeholder="예: OO카드 11월분" maxlength="30"></label>
  <div class="grid2"><label class="lbl">남은 금액<input id="od-left" inputmode="numeric"></label><label class="lbl">급여 때 갚을 돈<input id="od-plan" inputmode="numeric" placeholder="비우면 전액"></label></div>
  <div class="rowx"><button class="btn" type="submit">넣기</button><button class="btn s" type="button" data-act="odCancel">취소</button></div></form>`
    : `<button class="btn s" style="margin-top:10px" data-act="odAdd">＋ 연체 항목 추가</button>`}</div>`;
}

/* ================= 급여 배분 ================= */
function alloc() {
  const per = st.allocPer || (st.allocPer = C.payPeriod(C.todayStr(), SD())), a = C.allocPlan(db, per);
  const steps = [[1, '① 연체 상환', '연체가 먼저예요. 늦을수록 선택지가 줄어요'], [2, '② 다음 1일 카드 결제액 떼어 두기', '결제 통장으로 미리 옮겨 두고 손대지 않아요'], [3, '③ 고정지출', '대출 원리금·관리비·보험·통신·교육']];
  return `<div class="rowx" style="justify-content:space-between"><button class="btn s sm" data-tab="home">‹ 홈</button><div class="mnav m0"><button class="btn s sm" data-act="allocPrev" aria-label="이전">‹</button><b>${per.label}</b><button class="btn s sm" data-act="allocNext" aria-label="다음">›</button></div></div>
  <h1 style="margin-top:10px">급여 배분</h1><div class="hs">${C.perLabel(per)} · 순서는 바꾸지 않아요 · 끝나면 체크</div>
  <div class="card"><div class="ct">재원 <span>이번 급여월 정기 수입</span></div>
  ${a.src.length ? a.src.map(r => `<div class="ln m2"><span>${esc(r.n)}${r.wait ? ' <em class="mu">입금 전 · 예산</em>' : ''}</span><span class="n">${won(r.amt)}</span></div>`).join('') : `<div class="mu" style="font-size:13px">${a.srcFromPrev ? '이번 기간 수입이 아직 없어 지난 급여월 정기 수입을 썼어요' : '수입 카테고리 예산이나 입금 내역이 없어요'}</div>`}
  <div class="ln"><b>합계</b><b class="n navy">${won(a.incDef)}</b></div>
  <label class="lbl" style="margin-top:8px">직접 넣기 (비우면 위 합계)<input id="al-inc" inputmode="numeric" value="${a.manual ? a.inc : ''}" placeholder="${num(a.incDef)}"></label>
  ${a.manual ? `<div class="rowx" style="margin-top:6px"><span class="note m0 f1">직접 넣은 ${won(a.inc)}으로 배분 중</span><button class="btn s sm" data-act="incAuto">자동으로</button></div>` : ''}
  <div class="note">비정기 수입(보험급여 등)은 재원에 넣지 않아요</div></div>
  ${steps.map(([k, t, sub]) => { const its = a.items.filter(i => i.step === k), sum = its.reduce((x, i) => x + i.amt, 0);
    return `<div class="card"><div class="ct">${t} <span class="n">${won(sum)}</span></div><div class="note m0" style="margin-bottom:6px">${sub}</div>
    ${its.length ? its.map(i => `<div class="alrow ${i.done ? 'done' : ''}"><button class="ck ${i.done ? 'on' : ''}" data-alchk="${esc(i.key)}" aria-label="완료">${i.done ? '✓' : ''}</button><div><b>${esc(i.label)}</b>${i.sub ? `<div class="note m0">${esc(i.sub)}</div>` : ''}</div><input inputmode="numeric" value="${i.amt}" data-alamt="${esc(i.key)}" class="r" aria-label="금액"></div>`).join('')
      : `<div class="mu" style="font-size:13px">${k === 1 ? '연체 없음 (목표 탭에서 관리)' : k === 2 ? '등록된 카드가 없어요' : '고정비 카테고리 예산이나 지난 실적이 없어요'}</div>`}</div>`; }).join('')}
  <div class="card total ${a.left < 0 ? 'warnc' : ''}"><div class="ct">④ 남은 돈 = 생활비</div>
  <div class="split"><b class="n big navy">${won(a.left)}</b><span class="mu">${a.left > 0 ? `주 ${won(Math.floor(a.weekly / 1000) * 1000)}씩 나눠 넣기` : '모자라요. 고정지출부터 다시 봐 주세요'}</span></div>
  <div class="ln"><span>재원 ${won(a.inc)} − 배분 ${won(a.used)}</span><span class="chip ${a.done === a.items.length && a.items.length ? 'ok' : 'wait'}">${a.done}/${a.items.length} 완료</span></div>
  <div class="note">비정기 수입(환급·수당)은 생활비로 쓰지 않고 연체 → 비상금 → 보증금 순으로 넣어요</div></div>`;
}

const accts = () => [...new Set(['토스', 'KB', '카뱅', ...db.cards.map(c => c.name), ...db.rules.map(r => r.acct), ...db.tx.map(t => t.acct)].filter(a => a && a !== '전체'))];
function syncCard() {
  const c = Sync.cfg.get(), on = Sync.cfg.on;
  const when = iso => { if (!iso) return ''; const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()} ${C.pad(d.getHours())}:${C.pad(d.getMinutes())}`; };
  return `<div class="card"><div class="ct"><span class="cti">${ic('sync')}시트 동기화</span><span>${on ? '연결됨' : '아직 연결 안 함'}</span></div>
  <form class="form" id="syncform"><label class="lbl">웹앱 주소<input id="sy-url" type="url" value="${esc(c.url || '')}" placeholder="https://script.google.com/macros/s/…/exec" autocomplete="off" spellcheck="false"></label>
  <label class="lbl">동기화 키 <span class="note m0">시트 meta 탭 B1 · 이 폰에만 저장</span><input id="sy-key" type="password" value="${c.key ? '••••••••' : ''}" placeholder="키 붙여넣기" autocomplete="off"></label>
  <div class="rowx"><button class="btn sm" type="submit">저장하고 연결 확인</button>${on ? `<button class="btn s sm" type="button" data-act="syncNow">지금 맞추기</button><button class="btn s sm dang" type="button" data-act="syncOff">연결 끊기</button>` : ''}</div></form>
  <div class="note">${st.syncState ? esc(st.syncState) : c.last ? `마지막으로 맞춤 ${when(c.last)}` : on ? '아직 맞춘 적 없어요' : '연결하면 두 사람 폰이 같은 자료를 봐요. 열 때·올린 뒤·고친 뒤 저절로 맞춰요'}${c.err && (!c.last || c.errAt > c.last) ? ` · <b class="navy">마지막 오류: ${esc(c.err)}</b>` : ''}</div>
  ${db.demo ? `<div class="note warnt">예시 데이터가 들어 있으면 시트에 올리지 않아요. 아래 '모두 지우기' 뒤에 연결해 주세요</div>` : ''}</div>`;
}

/* ================= 설정 ================= */
function set() {
  const S = db.settings;
  const rq = C.norm(st.ruleQ), rules = db.rules.filter(r => !rq || C.norm(r.kw).includes(rq) || C.norm(C.catName(db, r.cat)).includes(rq) || C.norm(r.acct).includes(rq)).sort((a, b) => (+b.ord || 0) - (+a.ord || 0));
  return `<h1>설정</h1><div class="hs">사람 · 카드 · 카테고리 · 규칙 · 알림</div>
  <div class="card"><div class="ct">사람과 코드 <span>둘 다 전체를 봐요</span></div>
  ${db.people.map(p => `<div class="prow"><input value="${esc(p.name)}" data-pname="${esc(p.id)}" maxlength="10" aria-label="이름"><span class="chip ${p.code ? 'ok' : 'wait'}">${p.code ? '코드 설정됨' : '시험 코드'}</span><button class="btn s sm" data-pcode="${esc(p.id)}">코드 바꾸기</button></div>`).join('')}
  <div class="rowx" style="margin-top:8px"><span class="mu f1" style="font-size:13px">지금 ${esc(whoName(st.me))}(으)로 접속 중</span><button class="btn s sm" data-act="logout">나가기</button></div></div>

  <div class="card"><div class="ct"><span class="cti">${ic('card')}카드</span><span>모든 카드 결제일 기본 1일</span></div>
  ${db.cards.length ? db.cards.map(c => st.editCard === c.id ? cardForm(c) : `<div class="crow"><div><b>${esc(c.name || '이름 없는 카드')}</b> <span class="mu">${esc(whoName(c.owner))}</span><div class="note m0">결제 매월 ${c.payDay}일 · 이용기간 ${esc(C.periodLabel(c))}${c.stmtDay ? ` · 명세서 ${c.stmtDay}일` : ''}</div></div><button class="btn s sm" data-cedit="${esc(c.id)}">고치기</button></div>`).join('') : `<div class="mu" style="font-size:13px">아직 등록된 카드가 없어요</div>`}
  ${st.editCard === 'new' ? cardForm(st.newCard) : `<button class="btn s" style="margin-top:10px" data-act="addCard">＋ 카드 추가</button>`}</div>

  <div class="card"><div class="ct">카테고리와 월 예산 <span>생활비·개인 합계 ${won(C.living(db, st.ym).bud)}</span></div>
  <div class="catg">${db.cats.map(c => `<input value="${esc(c.n)}" data-cn="${esc(c.k)}" maxlength="14" aria-label="이름"><select data-cg="${esc(c.k)}" aria-label="묶음">${C.groups(db).map(g => `<option ${g === c.g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select><input value="${c.b || ''}" data-cb="${esc(c.k)}" inputmode="numeric" placeholder="0" class="r" aria-label="예산"><button class="x" data-cdel="${esc(c.k)}" aria-label="삭제">✕</button>`).join('')}</div>
  <form class="rowx" id="catadd" style="margin-top:10px"><input id="cat-n" placeholder="새 카테고리" class="f1" maxlength="14"><select id="cat-g">${C.groups(db).filter(g => g !== '제외').map(g => `<option ${g === '생활비' ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select><button class="btn s sm" type="submit">추가</button></form>
  <div class="note">'제외' 묶음(이체·카드대금)은 수입·지출 계산에서 빠져요</div></div>

  <div class="card"><div class="ct">분류 규칙 <span>${db.rules.length}개 · 아래(번호 큰) 규칙이 이겨요</span></div>
  <form class="form" id="ruleadd"><div class="rowx"><input id="r-kw" placeholder="내용에 이 말이 있으면 (예: 시장)" class="f1" maxlength="30"><select id="r-cat" class="f1">${catOpts('shop', false)}</select></div>
  <div class="rowx"><input id="r-acct" list="acct-list2" placeholder="계좌 (비우면 전체)" class="f1" maxlength="20"><select id="r-dir"><option>전체</option><option>입금</option><option>출금</option></select><input id="r-amt" inputmode="numeric" placeholder="금액(선택)" style="width:96px"><button class="btn s sm" type="submit">추가</button></div>
  <datalist id="acct-list2">${accts().map(a => `<option value="${esc(a)}">`).join('')}</datalist></form>
  <input id="r-q" placeholder="규칙 찾기" value="${esc(st.ruleQ)}" style="margin-top:8px;width:100%">
  <div class="rlist">${rules.slice(0, 80).map(r => `<div class="rrow"><span class="n mu">${esc(r.ord)}</span><span class="wrap"><b>${esc(r.kw)}</b>${r.acct && r.acct !== '전체' ? ` <em class="tag">${esc(r.acct)}</em>` : ''}${r.dir && r.dir !== '전체' ? ` <em class="tag">${esc(r.dir)}</em>` : ''}${r.amt !== '' && r.amt !== undefined ? ` <em class="tag">${num(+r.amt)}원</em>` : ''} → ${esc(C.catName(db, r.cat))}</span><button class="x" data-rdel="${esc(r.id)}" aria-label="삭제">✕</button></div>`).join('')}${rules.length > 80 ? `<div class="mu">… ${rules.length - 80}개 더 (찾기로 좁혀 보세요)</div>` : ''}</div></div>

  <div class="card"><div class="ct">결산 일정 <span>급여월 기준</span></div>
  <div class="grid2"><label class="lbl">결산 시작일 (급여일)<select data-s="settleDay">${Array.from({ length: 28 }, (_, i) => i + 1).map(d => `<option value="${d}" ${+S.settleDay === d ? 'selected' : ''}>매월 ${d}일</option>`).join('')}</select></label>
  <label class="lbl">결산 알림 (전날)<input type="time" value="${esc(S.settleTime)}" data-s="settleTime"></label>
  <label class="lbl">말일 카드 결제 점검<input type="time" value="${esc(S.payCheckTime)}" data-s="payCheckTime"></label></div>
  <div class="sched">${[
    [`매월 ${(+S.settleDay || 15) - 1 || '말'}일 ${S.settleTime}`, '지난 급여월 결산 (지출·예산 대비·연체)'],
    [`매월 ${S.settleDay}일`, '급여 배분 ① 연체 ② 카드 ③ 고정 ④ 생활비'],
    [`${DOW[S.deadlineDay]}요일 ${S.deadlineTime}`, '각자 은행·카드 내역 올리기'],
    [`말일 ${S.payCheckTime}`, '1일 카드 결제 점검 (결제 통장 잔액)'],
  ].map(([a, b]) => `<span class="n">${esc(a)}</span><span>${esc(b)}</span>`).join('')}</div>
  <div class="note">알림을 폰·캘린더로 보내는 연결은 5단계에서 해요. 지금은 해당 날짜에 홈에 카드로 떠요</div></div>
  <div class="card"><div class="ct">올리기 일정·알림 <span>알림 연결은 5단계</span></div>
  <div class="grid2"><label class="lbl">마감 요일<select data-s="deadlineDay">${DOW.map((d, i) => `<option value="${i}" ${+S.deadlineDay === i ? 'selected' : ''}>${d}요일</option>`).join('')}</select></label>
  <label class="lbl">마감 시각<input type="time" value="${esc(S.deadlineTime)}" data-s="deadlineTime"></label>
  <label class="lbl">안 올리면 다음날 알림<input type="time" value="${esc(S.notifyTime)}" data-s="notifyTime"></label>
  <label class="lbl">카드 명세서 알림<select data-s="cardRemindDays">${[0, 1, 2, 3, 5].map(n => `<option value="${n}" ${+S.cardRemindDays === n ? 'selected' : ''}>명세서일 +${n}일</option>`).join('')}</select></label></div></div>

  <div class="card"><div class="ct">화면 <span>이 폰에만 적용</span></div>
  <div class="lbl">글자 크기</div><div class="seg m0 fsseg">${[['s', '작게'], ['m', '보통'], ['l', '크게']].map(([k, l]) => `<button data-fs="${k}" class="${FS.get() === k ? 'on' : ''}">${l}</button>`).join('')}</div>
  <div class="note">화면 확대·축소는 막아 두었어요 (위·아래 메뉴가 움직이지 않게). 글씨가 작으면 여기서 키워 주세요</div></div>
  ${syncCard()}
  <div class="card"><div class="ct">자료 관리 <span>${Sync.cfg.on ? '시트와 맞춤' : '지금은 이 폰 안에만 저장'}</span></div>
  <div class="note m0" style="margin-bottom:8px">${Sync.cfg.on ? '시트와 연결돼 있어요. 백업 파일은 만일을 위한 사본이에요 (동기화 키는 들어가지 않아요).' : '위 시트 동기화를 연결하면 두 사람 폰이 같은 자료를 봐요. 그 전까지는 백업 파일로 옮길 수 있어요.'}</div>
  <div class="rowx"><button class="btn s sm" data-act="backup">백업 내려받기</button><label class="btn s sm">백업 불러오기<input type="file" id="restore" accept=".json" hidden></label><button class="btn s sm" data-act="demo">예시 데이터 넣기</button><button class="btn s sm dang" data-act="wipe">모두 지우기</button></div>
  ${db.demo ? `<div class="note warnt">지금 예시 데이터가 들어 있어요. 실제로 쓰기 전에 '모두 지우기'를 눌러 주세요</div>` : ''}</div>
  <div class="ver">삼도네 가계부 ${C.VER} · ${C.VER_DATE}</div>`;
}
function cardForm(c) {
  const mo = (p, k) => `<select data-cf="${k}m">${[[0, '당월'], [-1, '전월'], [-2, '전전월']].map(([v, l]) => `<option value="${v}" ${p.m === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const dd = (p, k) => `<select data-cf="${k}d">${Array.from({ length: 31 }, (_, i) => i + 1).map(d => `<option value="${d}" ${p.d === d ? 'selected' : ''}>${d === 31 ? '말일' : d + '일'}</option>`).join('')}</select>`;
  return `<form class="form cform" id="cardform"><label class="lbl">카드 이름<input id="cf-name" value="${esc(c.name)}" placeholder="예: 우리카드" maxlength="20" required></label>
  <div class="grid2"><label class="lbl">주인<select id="cf-owner">${db.people.map(p => `<option value="${esc(p.id)}" ${p.id === c.owner ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
  <label class="lbl">결제일<select id="cf-pay">${Array.from({ length: 28 }, (_, i) => i + 1).map(d => `<option value="${d}" ${c.payDay === d ? 'selected' : ''}>매월 ${d}일</option>`).join('')}</select></label></div>
  <div class="lbl">이용기간 <span class="note m0">명세서에 적힌 '이용기간' 그대로</span></div>
  <div class="rowx per">${mo(c.ps, 's')}${dd(c.ps, 's')}<span>~</span>${mo(c.pe, 'e')}${dd(c.pe, 'e')}</div>
  <label class="lbl">명세서 나오는 날 (알림용)<select id="cf-stmt"><option value="0">모름</option>${Array.from({ length: 28 }, (_, i) => i + 1).map(d => `<option value="${d}" ${c.stmtDay === d ? 'selected' : ''}>매월 ${d}일</option>`).join('')}</select></label>
  <div class="rowx"><button class="btn" type="submit">저장</button><button class="btn s" type="button" data-act="cardCancel">취소</button>${st.editCard !== 'new' ? `<button class="btn s dang" type="button" data-act="cardDel">삭제</button>` : ''}</div></form>`;
}

/* ================= 그리기 ================= */
const V = { home, up, sp, goal, set, alloc };
function render() {
  document.body.classList.toggle('in', !!st.me);
  if (!st.me) { $('app').innerHTML = loginView(); return; }
  $('app').innerHTML = `<header class="top"><div class="logo">삼도네<b>가계부</b></div><div class="who"><span>${esc(whoName(st.me))}</span></div></header>
  <main id="main">${V[st.tab]()}</main>${db.demo ? `<div class="sample">예시 숫자가 들어 있어요 · 설정에서 지울 수 있어요</div>` : ''}
  <nav class="tabs">${TABS.map(([k, l]) => `<button data-tab="${k}" class="${(st.tab === 'alloc' ? 'home' : st.tab) === k ? 'on' : ''}" ${st.tab === k ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[k]}"/></svg>${l}</button>`).join('')}</nav>`;
}
const amtIn = v => parseInt(String(v || '').replace(/[^\d]/g, ''), 10) || 0;

/* ================= 파일 처리 ================= */
async function startFiles(files) {
  const list = [...files];
  if (!list.length) return;
  st.busy = true; render();
  await openFile(list.shift(), list);
}
async function openFile(file, queue, password) {
  st.busy = true;
  try {
    const read = await P.readFile(file, password);
    const card = guessCard(read);
    st.pend = { file, read, card, queue, total: 0, dup: 0, rows: [] };
    buildPend();
  } catch (e) {
    if (e instanceof P.NeedPassword) st.pend = { file, queue, needPw: true, pwWrong: e.wrong };
    else { toast(e.message || '파일을 읽지 못했어요'); st.pend = null; if (queue.length) { st.busy = false; return openFile(queue.shift(), queue); } }
  }
  st.busy = false; render();
}
function guessCard(read) {
  if (!P.looksLikeCard(read, db.formats)) return '';
  const txt = read.kind === 'pdf' ? read.pdfRows.slice(0, 30).map(r => r.map(c => c.s).join(' ')).join(' ') : read.rows.slice(0, 12).flat().join(' ');
  const mine = db.cards.filter(c => c.owner === st.me);
  const hit = db.cards.find(c => c.name && (read.name + txt).includes(c.name.replace(/카드$/, '')));
  return hit?.id || (mine.length === 1 ? mine[0].id : '');
}
function buildPend(manual) {
  const p = st.pend, isCard = !!p.card;
  const { rows, det, check } = P.toRows(p.read, { isCard, formats: db.formats, manual });
  p.check = check || null;
  if (p.acct === undefined || p.acctAuto) { p.acct = p.card ? C.cardName(db, p.card) : (p.read.bank || ''); p.acctAuto = true; }
  if (!rows) { p.mapping = { hi: 0, map: {} }; return; }
  p.det = det; p.mapping = null;
  const keyed = C.withKeys(rows, st.me, p.card);
  const { fresh, dup } = C.splitDup(db, keyed);
  p.total = rows.length; p.dup = dup.length;
  p.rows = fresh.map(r => ({ ...r, cat: C.classify(db, r.desc, r.amt, p.card, p.acct, r.memo), on: true }));
  if (!rows.length) toast('거래를 찾지 못했어요. 칸을 직접 짚어 주세요');
  if (!rows.length && p.read.kind === 'table') p.mapping = { hi: det ? det.hi : 0, map: det ? { ...det.map } : {} };
}
function savePend() {
  const p = st.pend, sel = p.rows.filter(r => r.on);
  for (const r of sel) C.addTx(db, { date: r.date, time: r.time, desc: r.desc, memo: r.memo, amt: r.amt, cat: r.cat, who: st.me, card: p.card, acct: p.acct || '', src: p.card ? '카드' : '통장', file: p.file.name, key: r.key });
  // 미리보기에서 고른 분류는 규칙으로
  for (const r of sel) if (r.learn && r.cat) C.learnRule(db, r.desc, r.cat);
  db.uploads.push({ id: C.uid(), who: st.me, at: new Date().toISOString(), file: p.file.name, src: p.card ? C.cardName(db, p.card) : (p.read.bank || '통장'), n: sel.length, dup: p.dup });
  save();
  const q = p.queue || [];
  toast(`${sel.length}건 저장했어요`);
  st.pend = null;
  if (q.length) openFile(q.shift(), q); else { render(); }
}

/* ================= 이벤트 ================= */
document.addEventListener('click', async e => {
  const t = e.target.closest('button');
  if (!t) return;
  const d = t.dataset;
  if (d.tab) { st.tab = d.tab; render(); scrollTo(0, 0); return; }
  if (d.fs) { FS.set(d.fs); render(); toast({ s: '작은', m: '보통', l: '큰' }[d.fs] + ' 글자로 바꿨어요'); return; }
  if (d.cash) { st.cashSign = +d.cash; render(); return; }
  if (d.gty) { st.gty = d.gty; render(); return; }
  if (d.v !== undefined) { st.view = d.v; render(); return; }
  if (d.mon) { st.per = C.shiftPeriod(st.per, +d.mon, SD()); render(); return; }
  if (d.pmode) { st.pmode = d.pmode; st.per = null; render(); return; }
  if (d.odpay) { const inp = document.querySelector(`[data-odin="${CSS.escape(d.odpay)}"]`), a = amtIn(inp?.value); if (!a) { toast('갚은 금액을 넣어 주세요'); return; } const o = db.overdue.find(x => x.id === d.odpay); o.left = Math.max(0, o.left - a); save(); render(); toast(o.left ? `${won(a)} 갚음 · ${won(o.left)} 남음` : '이 연체는 다 갚았어요'); return; }
  if (d.oddel) { if (!confirm('이 연체 항목을 지울까요?')) return; db.overdue = db.overdue.filter(x => x.id !== d.oddel); save(); render(); return; }
  if (d.alchk) { const per = st.allocPer, a = (db.allocs[per.start] ||= { items: {} }); const it = C.allocPlan(db, per).items.find(i => i.key === d.alchk); a.items[d.alchk] = { ...(a.items[d.alchk] || {}), amt: it.amt, done: !it.done }; save(); render(); return; }
  if (d.del) { if (!confirm('이 거래를 지울까요?')) return; db.tx = db.tx.filter(x => x.id !== d.del); save(); render(); toast('지웠어요'); return; }
  if (d.gdel) { if (!confirm('이 목표를 지울까요?')) return; db.goals = db.goals.filter(g => g.id !== d.gdel); save(); render(); return; }
  if (d.gadd) { const inp = document.querySelector(`[data-gin="${CSS.escape(d.gadd)}"]`), a = amtIn(inp?.value); if (!a) { toast('금액을 넣어 주세요'); return; } const g = db.goals.find(x => x.id === d.gadd); g.cur = (+g.cur || 0) + a; save(); render(); toast(`${won(a)} 더했어요`); return; }
  if (d.rdel !== undefined) { db.rules = db.rules.filter(r => r.id !== d.rdel); save(); render(); return; }
  if (d.cdel) {
    const k = d.cdel, used = db.tx.filter(x => x.cat === k).length;
    if (['xfer', 'inc'].includes(k)) { toast('이 카테고리는 계산에 필요해서 못 지워요'); return; }
    if (!confirm(used ? `거래 ${used}건이 미분류로 바뀌어요. 지울까요?` : '이 카테고리를 지울까요?')) return;
    db.tx.forEach(x => { if (x.cat === k) x.cat = ''; }); db.rules = db.rules.filter(r => r.cat !== k); db.cats = db.cats.filter(c => c.k !== k); save(); render(); return;
  }
  if (d.cedit) { st.editCard = d.cedit; render(); return; }
  if (d.pcode) {
    const c1 = prompt(`${whoName(d.pcode)} 새 코드 (숫자 4자리 이상)`); if (c1 === null) return;
    if (!/^\d{4,12}$/.test(c1.trim())) { toast('숫자 4~12자리로 넣어 주세요'); return; }
    const other = db.people.find(p => p.id !== d.pcode), h = await C.hashCode(c1);
    if (other && (other.code || await C.hashCode(C.DEMO_CODES[other.id])) === h) { toast('다른 사람과 같은 코드는 못 써요'); return; }
    db.people.find(p => p.id === d.pcode).code = h; save(); render(); toast('코드를 바꿨어요'); return;
  }
  switch (d.act) {
    case 'demo': if (db.tx.length && !confirm('지금 자료를 지우고 예시 데이터를 넣을까요?')) return; if (Sync.cfg.on) { if (!confirm('예시를 넣으면 이 폰의 시트 연결을 끊어요 (시트 자료는 그대로). 계속할까요?')) return; Sync.cfg.clear(); } loadDemo(db); save(); st.tab = 'home'; render(); toast('예시 데이터를 넣었어요'); break;
    case 'wipe': if (!confirm(Sync.cfg.on ? '이 폰의 자료를 모두 지우고 시트 연결도 끊어요. 시트 자료는 지우지 않아요. 계속할까요?' : '모든 거래·목표·카드를 지울까요? (백업을 먼저 받아 두세요)')) return; Sync.cfg.clear(); { const keep = db.people; C.store.reset(); Object.assign(db, C.store.db); db.people = keep; C.store.db = db; save(); } st.pend = null; render(); toast('모두 지웠어요'); break;
    case 'syncNow': doSync(true); break;
    case 'syncOff': if (!confirm('이 폰의 시트 연결을 끊을까요? (이 폰 자료와 시트 자료는 그대로 남아요)')) return; Sync.cfg.clear(); render(); toast('연결을 끊었어요'); break;
    case 'logout': C.store.who = ''; st.me = ''; st.pend = null; render(); break;
    case 'goCards': st.tab = 'set'; st.editCard = 'new'; st.newCard = C.newCard(st.me); render(); scrollTo(0, document.body.scrollHeight / 4); break;
    case 'addCard': st.editCard = 'new'; st.newCard = C.newCard(st.me); render(); break;
    case 'cardCancel': st.editCard = null; render(); break;
    case 'cardDel': { const used = db.tx.filter(x => x.card === st.editCard).length; if (!confirm(used ? `이 카드 거래 ${used}건은 남고 카드 표시만 빠져요. 지울까요?` : '이 카드를 지울까요?')) return; db.tx.forEach(x => { if (x.card === st.editCard) x.card = ''; }); db.cards = db.cards.filter(c => c.id !== st.editCard); st.editCard = null; save(); render(); break; }
    case 'cancel': { const q = st.pend?.queue || []; st.pend = null; if (q.length) openFile(q.shift(), q); else render(); break; }
    case 'savePend': savePend(); break;
    case 'openAlloc': st.allocPer = C.payPeriod(C.todayStr(), SD()); st.tab = 'alloc'; render(); scrollTo(0, 0); break;
    case 'incAuto': { const a = db.allocs[st.allocPer.start]; if (a) delete a.inc; save(); render(); break; }
    case 'allocPrev': st.allocPer = C.shiftPeriod(st.allocPer, -1, SD()); render(); break;
    case 'allocNext': st.allocPer = C.shiftPeriod(st.allocPer, 1, SD()); render(); break;
    case 'seePer': st.pmode = 'pay'; st.per = C.payPeriod(t.dataset.ps, SD()); st.tab = 'sp'; render(); scrollTo(0, 0); break;
    case 'odAdd': st.odEdit = 'new'; render(); break;
    case 'odCancel': st.odEdit = null; render(); break;
    case 'remap': st.pend.mapping = { hi: st.pend.det?.hi || 0, map: { ...(st.pend.det?.map || {}) } }; render(); break;
    case 'mapOk': {
      const p = st.pend, mp = p.mapping;
      if (mp.map.date === undefined || mp.map.desc === undefined || (mp.map.amt === undefined && mp.map.out === undefined && mp.map.in === undefined)) { toast('날짜·내용·금액(또는 출금/입금)은 꼭 골라 주세요'); return; }
      const sig = P.headerSig(p.read.rows[mp.hi] || []);
      const det = { hi: mp.hi, map: mp.map, sig };
      if (sig) { db.formats = db.formats.filter(f => f.sig !== sig); db.formats.push({ sig, name: p.read.bank || p.file.name.replace(/\.[^.]+$/, ''), map: mp.map }); save(); }
      buildPend(det); if (!p.mapping) toast('형식을 기억했어요'); render(); break;
    }
    case 'backup': {
      const blob = new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `가계부백업_${C.todayStr()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); break;
    }
  }
});

document.addEventListener('change', async e => {
  const s = e.target, d = s.dataset;
  if (s.id === 'file') { await startFiles(s.files); s.value = ''; return; }
  if (s.id === 'restore') {
    const f = s.files[0]; s.value = ''; if (!f) return;
    try { const j = JSON.parse(await f.text()); if (j.ver !== 1 || !Array.isArray(j.tx)) throw 0; if (!confirm(`백업(거래 ${j.tx.length}건)으로 바꿀까요? 지금 자료는 사라져요${Sync.cfg.on ? ' (시트 연결도 끊어요)' : ''}`)) return; Sync.cfg.clear(); C.store.db = j; C.store.save(); location.reload(); }
    catch { toast('백업 파일이 아니에요'); } return;
  }
  if (s.id === 'p-acct') { st.pend.acct = s.value.trim(); st.pend.acctAuto = false; buildPend(); render(); return; }
  if (s.id === 'p-src') { st.pend.card = s.value; buildPend(); render(); return; }
  if (s.id === 'p-all') { st.pend.rows.forEach(r => r.on = s.checked); render(); return; }
  if (d.pon !== undefined) { st.pend.rows[+d.pon].on = s.checked; render(); return; }
  if (d.pcat !== undefined) {
    const p = st.pend, r = p.rows[+d.pcat]; r.cat = s.value; r.learn = true;
    // 같은 내용인 다른 줄도 같이
    let n = 0; for (const o of p.rows) if (o !== r && !o.cat && C.norm(o.desc) === C.norm(r.desc)) { o.cat = s.value; n++; }
    render(); if (s.value) toast(`「${r.desc.slice(0, 12)}」 → ${C.catName(db, s.value)}${n ? ` · 같은 ${n}건도` : ''}`); return;
  }
  if (d.unc) {
    const t = db.tx.find(x => x.id === d.unc); if (!t || !s.value) return;
    t.cat = s.value; const n = C.learnRule(db, t.desc, s.value); save(); render(); toast(`규칙 추가 · ${C.catName(db, s.value)}${n ? ` · 같은 ${n}건도 정리` : ''}`); return;
  }
  if (d.tcat) { const t = db.tx.find(x => x.id === d.tcat); if (!t) return; const was = t.cat; t.cat = s.value; if (!was && s.value) C.learnRule(db, t.desc, s.value); save(); render(); return; }
  if (d.mp) { const v = s.value === '' ? undefined : +s.value; if (v === undefined) delete st.pend.mapping.map[d.mp]; else st.pend.mapping.map[d.mp] = v; return; }
  if (s.id === 'mp-hi') {
    const p = st.pend; p.mapping.hi = +s.value;
    const auto = P.detect(p.read.rows.slice(+s.value, +s.value + 1));
    if (auto) p.mapping.map = auto.map;
    render(); return;
  }
  if (d.alamt) { const per = st.allocPer, a = (db.allocs[per.start] ||= { items: {} }); a.items[d.alamt] = { ...(a.items[d.alamt] || {}), amt: amtIn(s.value) }; save(); render(); return; }
  if (s.id === 'al-inc') { const a = (db.allocs[st.allocPer.start] ||= { items: {} }); if (s.value.trim() === '') delete a.inc; else a.inc = amtIn(s.value); save(); render(); return; }
  if (d.pname) { const v = s.value.trim(); if (v) { db.people.find(p => p.id === d.pname).name = v; save(); render(); } return; }
  if (d.cn) { const v = s.value.trim(); if (v) { C.catOf(db, d.cn).n = v; save(); } return; }
  if (d.cg) { C.catOf(db, d.cg).g = s.value; save(); render(); return; }
  if (d.cb) { C.catOf(db, d.cb).b = amtIn(s.value); save(); render(); return; }
  if (d.s) { db.settings[d.s] = ['deadlineDay', 'cardRemindDays', 'settleDay'].includes(d.s) ? +s.value : s.value; save(); if (d.s === 'settleDay') { st.per = null; render(); } return; }
  if (d.cf) { const c = st.editCard === 'new' ? st.newCard : db.cards.find(x => x.id === st.editCard); const k = d.cf[0] === 's' ? 'ps' : 'pe'; c[k] = { ...c[k], [d.cf[1]]: +s.value }; return; }
});
document.addEventListener('input', e => {
  if (e.target.id === 'r-q') { st.ruleQ = e.target.value; const pos = e.target.selectionStart; render(); const n = $('r-q'); n.focus(); n.setSelectionRange(pos, pos); }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target;
  if (f.id === 'syncform') {
    const url = $('sy-url').value.trim(), kin = $('sy-key').value.trim(), old = Sync.cfg.get();
    const key = kin && !/^•+$/.test(kin) ? kin : old.key;
    if (!/^https:\/\//.test(url) || !key) { toast('https로 시작하는 웹앱 주소와 키를 넣어 주세요'); return; }
    const changed = url !== old.url || key !== old.key;
    const keep = Sync.cfg.get(); Sync.cfg.set({ url, key });
    try { const r = await Sync.ping(); if (changed) { Sync.cfg.clear(); Sync.cfg.set({ url, key }); } toast(`연결됐어요 (서버 ${r.ver})`); render(); doSync(true); }
    catch (err) { Sync.cfg.clear(); if (keep.url) Sync.cfg.set(keep); toast('연결 실패: ' + (err.message || err)); render(); }
    return;
  }
  if (f.id === 'login') {
    const p = await C.login(db, $('code').value);
    if (!p) { toast('코드가 맞지 않아요'); $('code').select(); return; }
    st.me = p.id; C.store.who = p.id; st.tab = 'home'; render(); toast(`${p.name}, 반가워요`); scheduleSync(300); return;
  }
  if (f.id === 'pwform') { const p = st.pend, pw = $('pw').value; st.pend = null; await openFile(p.file, p.queue || [], pw); return; }
  if (f.id === 'manual') {
    const a = amtIn($('m-amt').value); if (!a) { toast('금액을 넣어 주세요'); return; }
    const card = $('m-card').value, desc = $('m-memo').value.trim() || (card ? '카드 직접 입력' : '현금'), date = $('m-date').value || C.todayStr(), amt = st.cashSign * a;
    C.addTx(db, { date, desc, amt, cat: $('m-cat').value, who: st.me, card, acct: card ? C.cardName(db, card) : '현금', src: card ? '카드' : '현금', file: '직접 입력', key: C.txKey(st.me, card, date, '', amt, desc) + '#m' + C.uid() });
    save(); render(); toast(`${won(a)} 저장 · ${C.catName(db, $('m-cat')?.value || '')}`); return;
  }
  if (f.id === 'gform') {
    const n = $('g-n').value.trim(), a = amtIn($('g-amt').value);
    if (!n || !a) { toast('이름과 금액을 넣어 주세요'); return; }
    const g = { id: C.uid(), ty: st.gty, n, tg: a, note: '' };
    if (st.gty === 'cut') g.cat = $('g-cat').value; else { g.due = $('g-due').value; g.cur = amtIn($('g-cur').value); }
    db.goals.push(g); save(); render(); toast('목표를 추가했어요'); return;
  }
  if (f.id === 'cardform') {
    const c = st.editCard === 'new' ? st.newCard : db.cards.find(x => x.id === st.editCard);
    c.name = $('cf-name').value.trim(); c.owner = $('cf-owner').value; c.payDay = +$('cf-pay').value; c.stmtDay = +$('cf-stmt').value;
    if (!c.name) { toast('카드 이름을 넣어 주세요'); return; }
    if (st.editCard === 'new') db.cards.push(c);
    st.editCard = null; save(); render(); toast('카드를 저장했어요'); return;
  }
  if (f.id === 'paychk') { db.payChecks[f.dataset.key] = { bal: amtIn($('pc-bal').value), at: new Date().toISOString() }; save(); render(); return; }
  if (f.id === 'odform') {
    const name = $('od-n').value.trim(), left = amtIn($('od-left').value);
    if (!name || !left) { toast('이름과 남은 금액을 넣어 주세요'); return; }
    db.overdue.push({ id: C.uid(), kind: $('od-kind').value, name, orig: left, left, due: $('od-due').value, plan: amtIn($('od-plan').value) });
    st.odEdit = null; save(); render(); toast('연체 항목을 넣었어요'); return;
  }
  if (f.id === 'catadd') {
    const n = $('cat-n').value.trim(); if (!n) return;
    db.cats.push({ k: 'c' + C.uid().slice(-6), n, g: $('cat-g').value, b: 0 }); save(); render(); toast('카테고리를 추가했어요'); return;
  }
  if (f.id === 'ruleadd') {
    const kw = $('r-kw').value.trim(); if (!kw) return;
    const amtv = $('r-amt').value.trim(), rule = C.addRule(db, { kw, cat: $('r-cat').value, acct: $('r-acct').value.trim() || '전체', dir: $('r-dir').value, amt: amtv ? amtIn(amtv) : '' });
    let n = 0; for (const t of db.tx) if (!t.cat && C.ruleHit(rule, C.norm(t.desc) + '|' + C.norm(t.memo), t.amt, t.acct)) { t.cat = rule.cat; n++; }
    save(); render(); toast(`규칙 추가${n ? ` · 미분류 ${n}건 정리` : ''}`); return;
  }
});
// 끌어다 놓기
document.addEventListener('dragover', e => { if (e.target.closest?.('#drop')) { e.preventDefault(); } });
document.addEventListener('drop', e => { if (e.target.closest?.('#drop')) { e.preventDefault(); startFiles(e.dataTransfer.files); } });

render();
if (st.me) scheduleSync(800);
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__sdb = { db, st, render }; // 시험용
