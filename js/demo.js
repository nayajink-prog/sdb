// 삼도네 가계부 — 예시 데이터 (Rev2.0). 화면 시험용 가짜 숫자다. 실제 가계 숫자와 무관하게 둥근 값만 쓴다.
import { uid, ymd, addMonth, dim, txKey } from './core.js';

// 예시용 월 예산 (가짜)
const DEMO_BUDGET = { shop: 200000, eat: 150000, mart: 200000, jeonju: 300000, med: 50000, kid: 50000, snack: 50000, gimhae: 100000, meet: 100000, fun: 50000, etc: 100000 };

export function loadDemo(db, now = new Date()) {
  const y = now.getFullYear(), m = now.getMonth() + 1, today = now.getDate();
  for (const c of db.cats) if (DEMO_BUDGET[c.k] !== undefined) c.b = DEMO_BUDGET[c.k];
  // Rev1.9 예시 수입 항목 (가짜 둥근 숫자)
  for (const [k, n, b] of [['salary', '급여(본인)', 3000000], ['salary2', '급여(아내)', 600000], ['rent', '월세', 300000], ['child', '아동수당', 100000]]) {
    const c = db.cats.find(x => x.k === k); if (c) { c.n = n; c.b = b; } else db.cats.splice(1, 0, { k, n, g: '수입', b });
  }
  db.cards = [
    { id: 'demo-c1', name: '예시카드A', owner: 'p1', payDay: 1, ps: { m: -1, d: 1 }, pe: { m: -1, d: 31 }, stmtDay: 8 },
    { id: 'demo-c2', name: '예시카드B', owner: 'p2', payDay: 1, ps: { m: -1, d: 1 }, pe: { m: -1, d: 31 }, stmtDay: 8 },
  ];
  const tx = [];
  const put = (mm, d, desc, who, cat, amt, card = '') => {
    const date = ymd(mm.y, mm.m, Math.min(d, dim(mm.y, mm.m)));
    tx.push({ id: uid(), date, time: '', desc, memo: '', amt, cat, who, card, src: card ? '카드' : '통장', file: '예시', at: new Date().toISOString(), key: txKey(who, card, date, '', amt, desc) + '#demo' + tx.length });
  };
  for (let k = -2; k <= 0; k++) {
    const mm = addMonth(y, m, k), last = k === 0 ? today : 31, f = k === 0 ? 1 : 1 + (k + 2) * 0.3;
    const P = [
      [15, '급여(예시)', 'p1', 'salary', 3000000], [15, '급여(예시)', 'p2', 'salary2', 500000], [15, '아동수당(예시)', 'p2', 'child', 100000], [16, '보험금(예시)', 'p2', 'inspay', 200000],
      [1, '관리비(예시)', 'p1', 'house', -200000], [3, '통신요금(예시)', 'p1', 'tel', -80000], [5, '보험료(예시)', 'p2', 'ins', -150000],
      [10, '할부금(예시)', 'p1', 'loan', -300000], [12, '학원비(예시)', 'p2', 'edu', -200000],
      [2, '쿠팡', 'p2', 'shop', -50000 * f, 'demo-c2'], [3, '예시소아과', 'p2', 'med', -10000, 'demo-c2'], [4, '배달의민족', 'p2', 'eat', -30000 * f, 'demo-c2'],
      [5, '이마트', 'p2', 'mart', -60000, 'demo-c2'], [5, '다이소', 'p1', 'shop', -10000, 'demo-c1'], [6, '회사 앞 식당', 'p1', 'gimhae', -10000, 'demo-c1'],
      [7, '스타벅스', 'p1', 'eat', -10000, 'demo-c1'], [7, '쿠팡', 'p2', 'shop', -40000 * f, 'demo-c2'], [8, '가족 외식', 'p1', 'eat', -50000, 'demo-c1'],
      [9, '가족 생활비 이체', 'p2', 'jeonju', -100000], [11, 'GS25', 'p1', 'snack', -5000, 'demo-c1'], [13, '△△상회', 'p2', '', -10000, 'demo-c2'],
      [15, '홈플러스', 'p1', 'mart', -40000, 'demo-c1'], [16, '교보문고', 'p2', 'fun', -20000, 'demo-c2'], [18, '친구 축의금', 'p1', 'meet', -50000],
      [20, '올리브영', 'p2', 'shop', -20000, 'demo-c2'], [22, '하이패스', 'p1', 'etc', -10000, 'demo-c1'], [24, '가족 생활비 이체', 'p2', 'jeonju', -100000],
      [26, '회사 앞 국밥', 'p1', 'gimhae', -10000, 'demo-c1'], [27, '예시카드A 대금', 'p1', 'xfer', -300000],
    ];
    for (const [d, desc, who, cat, amt, card] of P) if (d <= last) put(mm, d, desc, who, cat, Math.round(amt / 1000) * 1000, card);
  }
  db.tx = tx;
  const mon = new Date(now); mon.setDate(now.getDate() - ((now.getDay() + 6) % 7)); mon.setHours(10, 0, 0, 0);
  db.uploads = [{ id: uid(), who: 'p1', at: (mon > now ? now : mon).toISOString(), file: '예시_통장.xlsx', src: '토스', n: 6, dup: 1 }];
  db.goals = [
    { id: uid(), ty: 'save', n: '가족여행 300만 모으기', due: ymd(y + 1, 8, 1).slice(0, 7), cur: 900000, tg: 3000000, note: '예시 목표' },
    { id: uid(), ty: 'cut', n: '쇼핑 월 20만 이하', cat: 'shop', tg: 200000, note: '' },
    { id: uid(), ty: 'cut', n: '외식·배달 월 15만 이하', cat: 'eat', tg: 150000, note: '' },
    { id: uid(), ty: 'pay', n: '예시 대출 다 갚기', due: ymd(y + 2, 1, 1).slice(0, 7), cur: 2000000, tg: 10000000, note: '예시 숫자' },
  ];
  const n1 = addMonth(y, m, 1);
  db.overdue = [
    { id: uid(), kind: '담보대출', name: '예시 대출 연체분', orig: 500000, left: 500000, due: ymd(y, m, Math.min(20, dim(y, m))), plan: 500000 },
    { id: uid(), kind: '카드', name: '예시카드B 연체분', orig: 300000, left: 200000, due: ymd(n1.y, n1.m, 15), plan: 100000 },
    { id: uid(), kind: '체납', name: '예시 통신요금', orig: 100000, left: 0, due: '', plan: 0 },
  ];
  db.allocs = {}; db.payChecks = {};
  db.demo = true;
}
