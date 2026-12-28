// 규칙 엔진과 자동 풀이기. 화면과 분리되어 있어 테마만 바꿔 다시 쓸 수 있다.
// 지속 스킬: brace 낮은 자세(남은 턴), tide 물때 읽기(남은 턴), oil 릴 길들이기(낚을 때까지). 옛 저장 데이터에는 없으므로 없으면 0 으로 본다
// 상태: d 거리, t 장력, s 밑걸림, e 힘, hold 다음 감기 장력 0, dbl 다음 감기 2배, n 이번 턴에 쓴 카드 수
const LIMIT = 10;

const CARDS = {
  reel:  { name: '감기',        cost: 1, reel: [2, 3], text: '거리 −2\n장력 +3' },
  haul:  { name: '힘껏 감기',   cost: 2, reel: [5, 6], text: '거리 −5\n장력 +6' },
  slack: { name: '줄 풀기',     cost: 0, text: '장력 −4\n거리 +1' },
  shake: { name: '대 흔들기',   cost: 1, text: '밑걸림 −1\n장력 +2' },
  snap:  { name: '줄 튕기기',   cost: 1, text: '장력 7 이상일 때\n밑걸림 모두 해제\n장력 −3' },
  hold:  { name: '버티기',      cost: 1, text: '다음 감기의\n장력 증가 없음' },
  drag:  { name: '드랙 조이기', cost: 0, text: '다음 감기의\n거리·장력 2배' },
  wave:  { name: '파도 타기',   cost: 1, wave: true, text: '앞서 쓴 카드\n1장당 거리 −1\n장력 +1' },
  greed: { name: '욕심내기',    cost: 0, text: '힘 +2\n밑걸림 +1' },
  breath:{ name: '숨 고르기',   cost: 0, text: '카드 2장 뽑기\n장력 −1', battle: true },
  brace: { name: '낮은 자세',   cost: 1, text: '버둥치기 −3\n2턴 동안', battle: true, skill: true },
  tide:  { name: '물때 읽기',   cost: 0, text: '매 턴 카드 +1장\n3턴 동안', battle: true, skill: true },
  oil:   { name: '릴 길들이기', cost: 0, text: '감기 장력 −1\n낚을 때까지', battle: true, skill: true },
  tangle:{ name: '엉킨 줄',     cost: 1, text: '아무 효과 없음', battle: true },
  kelp:  { name: '해초 뭉치',   cost: 1, text: '쓰면 이번 싸움\n에서 사라짐', battle: true, junk: true, gone: true },
  rust:  { name: '녹슨 바늘',   cost: 1, text: '턴 끝에 손에\n있으면 장력 +1', battle: true, junk: true },
};

// 장비: 출조 모드에서 모으는 지속 효과. 상태의 g 배열에 id로 들어간다
const GEAR = {
  braid:  { name: '합사 줄',          text: '장력 한도가 10에서 12로 늘어납니다.' },
  rod:    { name: '연질 낚싯대',      text: '턴마다 첫 번째 감기의 장력 증가가 2 줄어듭니다.' },
  sinker: { name: '구멍 봉돌',        text: '장력이 0이 되면 밑걸림이 생기는 대신 힘이 1 늘어납니다.' },
  spool:  { name: '고속 릴',          text: '감기 카드가 거리를 1 더 줄입니다.' },
  hook:   { name: '밑걸림 방지 바늘', text: '물고기마다 처음 생기는 밑걸림을 한 번 막습니다.' },
  shoes:  { name: '갯바위 신발',      text: '대 흔들기를 써도 장력이 오르지 않습니다.' },
  bar:    { name: '에너지바',         text: '물고기마다 첫 턴에 힘이 2 많습니다.' },
  net:    { name: '뜰채',             text: '밑걸림이 없고 거리가 2 이하면 바로 낚습니다.' },
  bait:   { name: '집어제',           text: '줄 풀기를 써도 물고기가 멀어지지 않습니다.' },
  leader: { name: '쇼크 리더',        text: '줄 튕기기를 장력 4부터 쓸 수 있습니다.' },
  hat:    { name: '행운의 모자',      text: '파도 타기가 거리를 2 더 줄입니다.' },
  big:    { name: '대물용 릴',        text: '힘껏 감기가 거리를 3 더 줄이지만, 장력 한도는 1 줄어듭니다.' },
  cooler: { name: '아이스박스',       text: '턴마다 카드를 1장 더 뽑습니다.' },
  storm:  { name: '폭풍 릴',          text: '강풍이 부는 동안 감기 카드와 힘껏 감기가 거리를 2 더 줄입니다.' },
  ratchet:{ name: '역회전 방지 릴',   text: '물고기가 달아나는 거리가 1 줄어듭니다.' },
  vest:   { name: '구명조끼',         text: '고르는 즉시 여분 줄이 1개 늘어납니다.' },
};
// 도구 강화: 3단계까지 쌓인다. 물고기마다 싸움을 시작할 때 적용된다
const UPS = {
  reel:  { name: '릴',   text: '물고기마다 첫 감기의 거리가 단계마다 2 더 줄어듭니다.' },
  float: { name: '찌',   text: '싸움을 시작할 때 장력이 단계마다 1 낮습니다.' },
  bait:  { name: '미끼', text: '싸움을 시작할 때 거리가 단계마다 1 가깝습니다.' },
};
const UP_MAX = 3;
const canUp = run => Object.keys(UPS).filter(k => (run.up?.[k] || 0) < UP_MAX);
// 다음 싸움 한 번에만 쓰는 특별한 미끼
const BAITS = {
  krill: { name: '크릴',      text: '다음 물고기의 거리가 3 가깝습니다.' },
  glow:  { name: '발광 미끼', text: '다음 보통 물고기 자리에 미스터리 어종이 나옵니다.' },
  rot:   { name: '상한 미끼', text: '다음 물고기의 거리가 2 멉니다.' },
};
// 감는 카드가 하나도 없으면 낚을 수 없으므로 마지막 한 장은 뺄 수 없다
const PULLS = ['reel', 'haul'];
const canCut = (deck, id) => !PULLS.includes(id) || deck.filter(c => PULLS.includes(c)).length > 1;
const has = (st, g) => !!st.g && st.g.includes(g);
const limit = st => LIMIT + (has(st, 'braid') ? 2 : 0) - (has(st, 'big') ? 1 : 0);
// 장비와 강화로 감기에 더해지는 거리
const extra = st => (has(st, 'storm') && st.sea?.type === 'gust' ? 2 : 0) + (st.first || 0);
const snapAt = st => has(st, 'leader') ? 4 : 7;

// 지금 장비가 반영된 카드 설명
function cardText(st, id) {
  const less = (has(st, 'rod') && !st.reeled ? 2 : 0) + (st.oil ? 1 : 0);
  if (id === 'reel') return `거리 −${(has(st, 'spool') ? 3 : 2) + extra(st)}\n장력 +${3 - less}`;
  if (id === 'haul') return `거리 −${(has(st, 'big') ? 8 : 5) + extra(st)}\n장력 +${6 - less}`;
  if (id === 'slack' && has(st, 'bait')) return '장력 −4';
  if (id === 'shake' && has(st, 'shoes')) return '밑걸림 −1';
  if (id === 'snap') return `장력 ${snapAt(st)} 이상일 때\n밑걸림 모두 해제\n장력 −3`;
  if (id === 'wave') return `거리 −${st.n + (has(st, 'hat') ? 2 : 0)}\n(쓴 카드 수${has(st, 'hat') ? ' +2' : ''})\n장력 +1`;
  return CARDS[id].text;
}

function canPlay(st, id) {
  if (CARDS[id].cost > st.e) return false;
  if (id === 'snap' && st.t < snapAt(st)) return false;
  if (id === 'oil' && st.oil) return false; // 겹쳐 쓸 수 없다
  return true;
}

// 반환: 새 상태. over 는 'win' | 'snap' | undefined
function play(st, id) {
  const c = CARDS[id], x = { ...st, e: st.e - c.cost, n: st.n + 1, note: '' };
  let pull = 0, ten = 0;
  if (c.reel) {
    [pull, ten] = c.reel;
    if (x.dbl) { pull *= 2; ten *= 2; }
    if (id === 'reel' && has(st, 'spool')) pull += 1;
    if (id === 'haul' && has(st, 'big')) pull += 3;
    pull += extra(st); if (!st.s) x.first = 0; // 헛감으면 릴 강화를 쓰지 않은 것으로 친다
    if (has(st, 'rod') && !st.reeled) ten = Math.max(0, ten - 2);
    if (st.oil) ten = Math.max(0, ten - 1);
    x.reeled = true;
    if (x.hold) ten = 0;
    x.dbl = false; x.hold = false;
  } else if (c.wave) { pull = st.n + (has(st, 'hat') ? 2 : 0); ten = 1; }
  else if (id === 'slack') { ten = -4; if (!has(st, 'bait')) x.d += 1; }
  else if (id === 'shake') { x.s = Math.max(0, x.s - 1); ten = has(st, 'shoes') ? 0 : 2; }
  else if (id === 'snap') { x.s = 0; ten = -3; }
  else if (id === 'hold') x.hold = true;
  else if (id === 'drag') x.dbl = true;
  else if (id === 'greed') { x.e += 2; x.s += 1; }
  else if (id === 'breath') ten = -1;
  else if (id === 'brace') x.brace = (st.brace || 0) + 2;
  else if (id === 'tide') x.tide = (st.tide || 0) + 3;
  else if (id === 'oil') x.oil = 1;

  if (pull && st.s > 0) { x.note = 'stuck'; pull = 0; }
  x.d = Math.max(0, x.d - pull);
  x.t += ten;
  if (x.t > limit(st)) { x.over = 'snap'; return x; }
  if (x.t <= 0) { x.t = 0; if (ten < 0 && has(st, 'sinker')) { x.e += 1; x.note = 'rest'; } else if (ten < 0) { x.s += 1; x.note = 'sank'; } }
  if (x.d <= 2 && !x.s && has(st, 'net')) x.d = 0;
  if (x.d === 0) x.over = 'win';
  return x;
}

const start = (p, g = []) => ({ d: p.d, t: p.t, s: p.s, e: p.e,
  hold: false, dbl: false, reeled: false, n: 0, note: '', g });

// 가능한 모든 순서를 따라가 이기는 순서를 센다
function solve(st, hand) {
  let wins = 0, lines = 0, best = null;
  const path = [];
  (function go(s, h) {
    if (s.over === 'win') { wins++; lines++; if (!best || path.length < best.length) best = [...path]; return; }
    if (s.over) { lines++; return; }
    let moved = false;
    for (const id of new Set(h)) {
      if (!canPlay(s, id)) continue;
      moved = true;
      const r = h.slice(); r.splice(h.indexOf(id), 1);
      path.push(id); go(play(s, id), r); path.pop();
    }
    if (!moved) lines++;
  })(st, hand);
  return { wins, lines, best };
}

function rng(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// level 0~3. 답이 있고, 우연히 풀릴 확률이 정해진 범위인 문제만 통과시킨다
const BANDS = [[.10, .30, 4, 3], [.04, .12, 5, 3], [.012, .05, 5, 4], [.002, .015, 6, 5]];
function generate(seed, level) {
  const r = rng(seed), pick = (a, b) => a + Math.floor(r() * (b - a + 1)), ids = Object.keys(CARDS).filter(c => !CARDS[c].battle);
  const [lo, hi, size, minLen] = BANDS[level];
  for (let i = 0; i < 20000; i++) {
    const hand = [];
    while (hand.length < size) {
      const id = ids[pick(0, ids.length - 1)];
      if (hand.filter(h => h === id).length < 2) hand.push(id);
    }
    const p = { d: pick(4, 6 + level * 2), t: pick(2, 8), s: pick(level ? 1 : 0, level > 1 ? 2 : 1), e: pick(2, 4), hand };
    if (!hand.some(h => CARDS[h].reel)) continue;
    const a = solve(start(p), hand);
    if (!a.wins || a.best.length < minLen) continue;
    const q = a.wins / a.lines;
    if (q < lo || q > hi) continue;
    return { ...p, best: a.best, rate: q };
  }
  return null;
}

// 직접 만든 퍼즐: 거리, 장력, 밑걸림, 힘, 카드, 물고기, 도움말. 답이 있는지는 tests/ 에서 확인한다
const PUZZLES = [
[4,2,0,2,'reel reel slack','볼락','감기 카드로 거리를 0으로 만드세요. 장력이 10을 넘으면 줄이 끊어집니다.'],
[2,3,1,2,'reel shake slack','노래미','바늘이 바위에 걸렸어요. 걸린 채로 감으면 물고기는 오지 않고 장력만 오릅니다.'],
[3,6,0,2,'reel reel slack','우럭','두 번 감기에는 줄이 너무 팽팽해요. 언제 풀어줄까요?'],
[5,7,2,3,'snap haul slack shake','도다리','줄이 팽팽할 때 튕기면 깊은 밑걸림도 한 번에 빠집니다.'],
[4,6,1,4,'hold shake shake haul','광어'],[7,4,1,4,'wave reel drag hold shake','숭어'],
[5,4,1,3,'haul drag wave wave shake','감성돔'],[4,3,1,4,'snap wave reel drag greed','참돔'],
[6,7,2,2,'reel greed haul snap slack','농어'],[6,2,1,2,'wave reel shake greed snap','돌돔'],
[9,4,1,4,'slack wave reel haul snap greed','방어'],[5,6,1,3,'drag hold shake reel slack wave','부시리']
].map(([d,t,s,e,h,fish,tip])=>({d,t,s,e,hand:h.split(' '),fish,tip}));

if (typeof module !== 'undefined') module.exports = { CARDS, GEAR, UPS, canUp, canCut, BAITS, LIMIT, limit, cardText, canPlay, play, start, solve, generate, PUZZLES };
