// 출조: 매 턴 카드를 새로 뽑아 물고기와 겨루는 규칙. engine.js 의 카드와 장비를 그대로 쓴다
if (typeof module !== 'undefined') Object.assign(globalThis, require('./engine.js'));

const BASE_DECK = ['reel', 'reel', 'reel', 'reel', 'slack', 'slack', 'shake', 'shake', 'haul', 'hold'];
const REWARDS = ['haul', 'slack', 'snap', 'hold', 'drag', 'wave', 'greed', 'breath', 'reel', 'brace', 'tide', 'oil'];
// 성격별 행동 비율: 달아나기, 버둥치기, 파고들기, 숨 돌리기
const MOODS = {
  run: { name: '멀리 달아나는 성격', w: [5, 2, 1, 2] },
  tug: { name: '거칠게 버둥대는 성격', w: [2, 5, 1, 2] },
  dig: { name: '바위로 파고드는 성격', w: [2, 2, 4, 2] },
};
const FISH = [['볼락', 'dig', 8], ['노래미', 'dig', 10], ['광어', 'tug', 12], ['숭어', 'run', 13],
              ['감성돔', 'tug', 16], ['농어', 'run', 16], ['돌돔', 'dig', 19], ['부시리', 'run', 21]];
// 미스터리 어종: 보통 물고기 대신 드물게 나타난다. 버릇은 싸우는 내내 화면에 보이고, 알고 두면 피할 수 있다
const MYST = {
  oar:    { name: '산갈치',    mood: 'run', short: '바다가 쉬지 않고 변함', text: '바다의 변화가 쉬지 않고 이어집니다.' },
  angler: { name: '심해 아귀', mood: 'tug', short: '남은 힘 1마다 장력 +1', text: '턴을 끝낼 때 남은 힘 1마다 장력이 1 오릅니다.' },
  pale:   { name: '흰 돗돔',   mood: 'dig', short: '장력 2 이하면 거리 +2', text: '턴을 끝낼 때 장력이 2 이하면 거리가 2 멀어집니다.' },
};
const MYST_RATE = .14;
const rollMyst = (r, rate = MYST_RATE) => { const l = Object.keys(MYST); return r() < rate ? l[r() * l.length | 0] : null; };
// 복병: 무작위로 나타나지만 턴이 끝나기 전에 막을 방법이 있다. left 는 덮치기까지 남은 턴
const FOES = {
  shark:  { name: '상어',   left: 2, short: '장력 4 이상이면 줄이 끊어집니다.', text: '덮치는 턴을 끝낼 때 장력이 4 이상이면 줄을 물어 끊습니다. 3 이하로 늦추거나 그 전에 낚으세요.' },
  jelly:  { name: '해파리', left: 1, short: '남은 카드 1장마다 장력 +1', text: '턴이 끝날 때 손에 남은 카드 1장마다 장력이 1 오릅니다. 카드를 털어내세요.' },
  puffer: { name: '복어',   left: 1, short: '카드를 3장 이상 써야 쫓아냅니다.', text: '이번 턴에 카드를 3장 이상 쓰지 않으면 다음 턴에 카드를 2장 덜 뽑습니다.' },
};
// 바다의 변화: 몇 턴 뒤에 무엇이 올지 미리 보여준다. 시작되면 2턴 이어진다. 지금 걸린 변화는 st.sea, 다음 변화는 b.next
const SEA = {
  gust:  { name: '강풍', text: '버둥치기 장력 +2', tug: 2, d: 0 },
  lull:  { name: '무풍', text: '버둥치기 장력 −2', tug: -2, d: 0 },
  ebb:   { name: '썰물', text: '턴 끝에 거리 +1', tug: 0, d: 1 },
  flood: { name: '밀물', text: '턴 끝에 거리 −1', tug: 0, d: -1 },
};
const SEA_TURNS = 2;
function forecast(now, wait, r) { const l = Object.keys(SEA).filter(k => k !== now); return { type: l[r() * l.length | 0], left: wait + (r() * 2 | 0) }; }

// 무한모드는 여덟 마리 뒤로 물고기가 되풀이되며 조금씩 강해진다
const fishAt = i => { const f = FISH[i < 8 ? i : (i * 5 + 3) % 8]; return { name: f[0], mood: f[1], d: i < 8 ? f[2] : Math.min(26, 18 + (i >> 2)) }; };
const MAXD = 30, RELAX = 1, RAGE_MAX = 3; // 끝없이 거칠어지면 줄은 안 끊어져도 감을 틈이 없어 싸움이 끝나지 않는다
const TIRED = 12; // 이 턴부터 물고기가 지친다. 더 파고들지 못하고 밑걸림이 턴마다 1 풀린다. 어떤 덱으로도 싸움이 끝나게 한다

const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

function pickIntent(b, r) {
  const w = MOODS[b.mood].w, k = b.i < 8 || b.cfg ? b.i : 7 + (b.i - 7) / 4, rage = Math.min(RAGE_MAX, Math.floor(b.turn / 5)), power = b.cfg ? b.cfg.power || 0 : b.i >> 1; // 오래 끌면 덜 달아나는 대신 더 거칠어진다. 무한모드는 두 마리마다 세진다
  let x = r() * 10, j = 0; while (x >= w[j]) x -= w[j++];
  if (j === 2 && b.turn >= TIRED) j = 3;
  if (j === 3 && b.intent && b.intent.type === 'rest') j = 0;
  return [{ type: 'run', v: Math.max(1, 2 + Math.floor(k / 2.5) - rage) }, { type: 'tug', v: 3 + Math.floor(k / 1.3) + rage + power },
          { type: 'dig', v: 1 }, { type: 'rest', v: 2 }][j];
}

function ambush(b, r) {
  if (b.foe || b.i < 1 || b.met >= 2 || r() > (b.cfg ? b.cfg.rate : .3)) return;
  const l = b.cfg ? b.cfg.foes : ['shark', 'jelly', 'puffer'], type = l[r() * l.length | 0];
  b.foe = { type, left: FOES[type].left }; b.met++;
}

function drawCards(b, n, r) {
  while (n-- > 0) {
    if (!b.draw.length) { if (!b.disc.length) return; b.draw = shuffle(b.disc, r); b.disc = []; }
    b.hand.push(b.draw.pop());
  }
}
const handSize = g => 5 + (g.includes('cooler') ? 1 : 0);

// cfg 를 주면 해도의 만남, 없으면 무한모드의 i번째 물고기
// myst 를 주면 그 미스터리 어종이 대신 나온다. up 은 도구 강화 단계, bait 는 이번 싸움에 쓰는 미끼
function newFight(i, deck, gear, r, cfg, myst, up = {}, bait = null) {
  const f = cfg || fishAt(i), M = MYST[myst], mood = M ? M.mood : f.mood || FISH.find(x => x[0] === f.sp)[1];
  const st = { ...start({ d: Math.max(4, f.d - (up.bait || 0) - (bait === 'krill' ? 3 : bait === 'rot' ? -2 : 0)), t: 3 - (up.float || 0), s: cfg ? cfg.snag : 0, e: 3 + (gear.includes('bar') ? 2 : 0) }, gear), guard: gear.includes('hook'), first: 2 * (up.reel || 0) };
  const b = { i: cfg ? cfg.lv : i, cfg: cfg || null, mood, name: M ? M.name : f.name, myst: M ? myst : null, st, draw: shuffle(deck, r), disc: [], hand: [], turn: 1, intent: null, foe: null, met: 0 };
  if (b.i >= 1) b.next = forecast(null, 2, r); if (b.myst === 'oar') b.next = { ...forecast(null, 1, r), left: 1 }; // 첫 싸움은 기본 규칙만 익히게 둔다
  b.intent = pickIntent(b, r);
  drawCards(b, handSize(gear), r);
  guarantee(b, r);
  return b;
}

// 줄이 끊어지는 카드는 낼 수 없다. 끊어지는 일은 물고기 차례에만 생긴다
const canUse = (b, id) => canPlay(b.st, id) && play(b.st, id).over !== 'snap';

function useCard(b, k, r) {
  const id = b.hand[k];
  b.st = play(b.st, id);
  b.hand.splice(k, 1); if (!CARDS[id].gone) b.disc.push(id);
  if (id === 'breath' && !b.st.over) drawCards(b, 2, r);
}

// 스킬과 바다까지 반영한 실제 행동
function actual(st, it) {
  let v = it.v;
  if (it.type === 'tug') v += (st.brace ? -3 : 0) + (st.sea ? SEA[st.sea.type].tug : 0);
  if (it.type === 'run' && st.g?.includes('ratchet')) v--;
  return v === it.v ? it : { ...it, v: Math.max(0, v) };
}

// 물고기 행동 뒤의 모습. 화면의 예고에도 같은 함수를 쓴다
function foeAct(st, it) {
  it = actual(st, it);
  const x = { ...st };
  if (it.type === 'run') x.d = Math.min(MAXD, x.d + it.v);
  if (it.type === 'tug') x.t += it.v;
  if (it.type === 'dig') { let v = it.v; if (x.guard) { v--; x.guard = false; } x.s += v; }
  if (it.type === 'rest') x.t = Math.max(0, x.t - it.v);
  return x;
}

// 지금 턴을 끝내면 벌어질 일. 화면 예고와 실제 진행이 같은 계산을 쓴다
function outcome(b, st = b.st, left = b.hand.length, hand = b.hand) {
  const x = foeAct(st, b.intent), f = b.foe, now = f && f.left === 1, o = { less: 0 };
  if (st.sea) x.d = Math.max(1, Math.min(MAXD, x.d + SEA[st.sea.type].d)); // 밀물만으로 낚이지는 않는다
  if (now && f.type === 'jelly') { x.t += left; o.sting = left; }
  if (now && f.type === 'puffer' && st.n < 3) o.less = 2;
  if (b.turn >= TIRED && x.s > 0) x.s--;
  const rust = hand.filter(c => c === 'rust').length; if (rust) { o.rust = rust; x.t += rust; }
  if (b.myst === 'angler') { o.lure = st.e; x.t += st.e; }
  if (b.myst === 'pale' && st.t <= 2) { o.slip = 2; x.d = Math.min(MAXD, x.d + 2); }
  o.snapped = x.t > limit(x);
  // 상어는 물고기가 움직이기 전의 장력을 본다. 버둥치기와 겹쳐도 미리 늦춰 두면 막을 수 있다
  o.bitten = !o.snapped && !!now && f.type === 'shark' && st.t > 3;
  o.st = x;
  return o;
}

/* 해법 보장: 패를 보여주기 전에, 줄을 잃지 않고 이번 턴을 넘길 방법이 하나는 있는지 확인한다 */
// 줄을 잃지 않는 카드 순서를 하나 찾는다. 없으면 null.
// 숨 고르기는 무엇을 뽑을지 모르므로 쓰지 않는다. 그래서 찾은 해법은 눈에 보이는 카드만으로 된다
function safeLine(b) {
  const seen = new Set(), path = [];
  const go = (st, hand) => {
    if (st.over === 'win') return true;
    const o = outcome(b, st, hand.length, hand);
    if (!o.snapped && !o.bitten) return true;
    const key = [st.d, st.t, st.s, st.e, st.n, +st.hold, +st.dbl, +st.reeled, st.first | 0, st.brace | 0, st.oil | 0, [...hand].sort()].join();
    if (seen.has(key)) return false;
    seen.add(key);
    for (const id of new Set(hand)) {
      if (id === 'breath' || !canPlay(st, id)) continue;
      const x = play(st, id);
      if (x.over === 'snap') continue;
      const rest = hand.slice(); rest.splice(rest.indexOf(id), 1);
      path.push(id);
      if (go(x, rest)) return true;
      path.pop();
    }
    return false;
  };
  return go(b.st, b.hand) ? path : null;
}

// 해법이 없으면 티가 덜 나는 것부터 바꾼다. 반환: 무엇을 바꿨는지, 바꾸지 않았으면 null
const REDRAWS = 12;
function guarantee(b, r) {
  if (safeLine(b)) return null;
  const n = b.hand.length, all = [...b.hand, ...b.draw, ...b.disc];
  // 1. 패를 다시 뽑는다. 뽑을 카드에서 먼저 찾고, 안 되면 버린 카드까지 섞는다
  for (let i = 0; i < REDRAWS; i++) {
    const deep = i >= REDRAWS / 2, pool = shuffle(deep ? all : [...b.hand, ...b.draw], r);
    b.hand = pool.splice(0, n); b.draw = pool; if (deep) b.disc = [];
    if (safeLine(b)) return 'hand';
  }
  // 2. 버둥치기를 약하게 하고, 그래도 안 되면 숨을 돌리게 한다
  while (b.intent.type === 'tug' && b.intent.v > 1) { b.intent = { ...b.intent, v: b.intent.v - 1 }; if (safeLine(b)) return 'intent'; }
  b.intent = { type: 'rest', v: 2 };
  if (safeLine(b)) return 'intent';
  // 3. 복병이 물러간다
  b.foe = null;
  if (safeLine(b)) return 'foe';
  // 4. 마지막 수단. 장력을 낮춘다
  b.st = { ...b.st }; while (b.st.t > 0 && !safeLine(b)) b.st.t--;
  return 'tension';
}

function endTurn(b, r) {
  const o = outcome(b), x = { ...o.st };
  o.did = actual(b.st, b.intent); o.foe = b.foe && b.foe.left === 1 ? b.foe.type : null;
  if (o.snapped || o.bitten) { x.t = 5; x.s = 0; x.d = Math.min(MAXD, x.d + 2); }
  b.st = { ...x, t: Math.max(0, x.t - RELAX), e: 3, n: 0, reeled: false, note: '', brace: Math.max(0, (x.brace || 0) - 1), tide: Math.max(0, (x.tide || 0) - 1) };
  if (x.sea) b.st.sea = x.sea.left > 1 ? { ...x.sea, left: x.sea.left - 1 } : null;
  if (b.next && --b.next.left < 1) {
    o.turned = b.next.type; b.st.sea = { type: o.turned, left: SEA_TURNS };
    b.next = forecast(o.turned, 3, r); if (b.myst === 'oar') b.next.left = SEA_TURNS;
  }
  b.turn++;
  b.disc.push(...b.hand); b.hand = [];
  if (b.foe && --b.foe.left < 1) b.foe = null;
  b.intent = pickIntent(b, r);
  ambush(b, r);
  drawCards(b, handSize(b.st.g) + (x.tide ? 1 : 0) - o.less, r);
  const foe = b.foe; o.fixed = guarantee(b, r); o.fled = foe && !b.foe ? foe.type : null;
  return o;
}

if (typeof module !== 'undefined') module.exports = { BASE_DECK, REWARDS, FISH, fishAt, MOODS, newFight, canUse, useCard, actual, outcome, safeLine, guarantee, FOES, SEA, TIRED, MYST, rollMyst, endTurn };
