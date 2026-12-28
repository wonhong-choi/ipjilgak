// 난이도 시뮬레이션: 봇이 출조를 여러 번 자동으로 플레이해 어장별 완주율을 잰다.
//   node tools/simulate.js                     세 어장, 1000번씩
//   node tools/simulate.js --runs 3000 --mistake 0 --map deep --seed 7
//
// 싸움과 해도 규칙은 battle.js, map.js 를 그대로 불러 쓴다.
// 출조 진행(여분 줄, 보상, 대피소, 사건)은 index.html 안에 있어 불러올 수 없다.
// 그래서 아래 "출조 진행" 부분에 옮겨 적었다. index.html 의 choose, deed, caught, fin 을 고치면 여기도 고쳐야 한다.
const { CARDS, GEAR, UPS, canUp, canCut, canPlay, play } = require('../engine.js');
const { BASE_DECK, REWARDS, newFight, canUse, useCard, outcome, endTurn } = require('../battle.js');
const { MAPS, EVENTS, makeChart, pickEvent, encounter, nextNodes } = require('../map.js');

/* 봇의 취향. 앞에 있을수록 먼저 고른다 */
const GEAR_RANK = ['rod', 'spool', 'braid', 'cooler', 'shoes', 'big', 'ratchet', 'net', 'vest', 'sinker', 'hook', 'bait', 'leader', 'bar', 'storm', 'hat'];
const CARD_RANK = ['oil', 'haul', 'hold', 'brace', 'tide', 'breath', 'snap', 'drag', 'greed', 'wave', 'slack', 'reel'];
const CUT_RANK = ['tangle', 'rust', 'kelp', 'shake', 'slack', 'reel'];
const UP_RANK = ['reel', 'bait', 'float'];
const NODE_VALUE = { fish: 1, elite: 2, wreck: 1.5, mystery: 1.2, camp: 1.5, boss: 0 };
const MAX_LIFE_CAMP = 3;   // 여분 줄이 이보다 적으면 대피소에서 줄을 챙긴다
const MAX_TURNS = 200;     // 끝나지 않는 싸움을 막는 안전장치

// 새 카드나 장비를 넣고 봇에 알려주지 않으면 조용히 틀린 결과가 나오므로 바로 멈춘다
for (const [name, rank, all] of [['GEAR_RANK', GEAR_RANK, Object.keys(GEAR)], ['CARD_RANK', CARD_RANK, REWARDS], ['UP_RANK', UP_RANK, Object.keys(UPS)]]) {
  const miss = all.filter(x => !rank.includes(x));
  if (miss.length) throw new Error(`${name} 에 없는 항목: ${miss.join(', ')}`);
}
for (const e of Object.keys(EVENTS)) if (!['crate', 'trade', 'whale', 'gale', 'letter', 'calm', 'bait', 'forge', 'shrine', 'wash', 'ambush'].includes(e)) throw new Error(`봇이 모르는 사건: ${e}`);

function rng(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const byRank = (list, rank) => [...list].sort((a, b) => rank.indexOf(a) - rank.indexOf(b))[0];

/* 싸움 */
// 이번 턴에 카드를 내는 모든 순서를 살펴 서로 다른 끝 모습만 모은다.
// 숨 고르기로 뽑을 카드는 사람도 모르므로 미리 보지 않고, 2장이 더 생긴다고만 센다
function plans(b) {
  const out = [], done = new Set();
  (function go(st, hand, path, extra) {
    const key = [st.d, st.t, st.s, st.e, st.n, +st.hold, +st.dbl, +st.reeled, st.brace | 0, st.tide | 0, st.oil | 0, st.first | 0, extra, [...hand].sort().join()].join('|');
    if (done.has(key)) return;
    done.add(key);
    out.push({ path, st, left: hand.length + extra, hand, breath: extra > 0 });
    if (st.over) return;
    for (const id of new Set(hand)) {
      if (!canPlay(st, id)) continue;
      const x = play(st, id);
      if (x.over === 'snap') continue; // 게임에서도 줄이 끊어지는 카드는 낼 수 없다
      const rest = hand.slice(); rest.splice(rest.indexOf(id), 1);
      go(x, rest, [...path, id], extra + (id === 'breath' ? 2 : 0));
    }
  })(b.st, b.hand, [], 0);
  return out;
}

const loses = (b, p) => { if (p.st.over === 'win') return false; const o = outcome(b, p.st, p.left, p.hand); return o.snapped || o.bitten; };

// 어떻게 둬도 줄이 끊어지는 턴인지. 숨 고르기가 있으면 뽑을 카드에 달렸으므로 세지 않는다
const doomed = (b, all) => all.every(p => !p.breath && loses(b, p));

// 턴이 끝난 뒤의 모습이 얼마나 좋은지. 클수록 좋다
function value(b, p) {
  if (p.st.over === 'win') return 1000 - p.path.length;
  const o = outcome(b, p.st, p.left, p.hand), x = o.st;
  if (o.snapped || o.bitten) return -100 - x.d;
  const t = Math.max(0, x.t - 1);
  return -x.d - 3 * x.s - .4 * t - .5 * Math.max(0, t - 4) ** 1.5 - 1.5 * o.less
    + (x.hold ? 2 : 0) + (x.dbl ? .5 : 0) + (p.breath ? 1 : 0) + 1.2 * (x.brace || 0) + .8 * (x.tide || 0) + (x.oil ? 3 : 0) - .01 * p.path.length;
}

// 실수: 그 턴에는 예고도 결과도 따지지 않고 낼 수 있는 수 가운데 아무거나 고른다
function fightFish(b, run, r, bot, stat) {
  while (true) {
    if (b.turn > MAX_TURNS) { stat.stuck++; run.life = 0; return false; }
    const slip = bot() < run.mistake;
    let first = true;
    while (true) {
      const all = plans(b);
      if (first && doomed(b, all)) {
        stat.forced++;
        const calm = { ...b, st: { ...b.st, t: 0 } };
        if (doomed(calm, plans(calm))) stat.hopeless++;
      }
      first = false;
      const pick = slip ? all[bot() * all.length | 0] : all.reduce((a, p) => { p.v = value(b, p); return p.v > a.v ? p : a; }, { v: -Infinity });
      let again = false;
      for (const id of pick.path) {
        const k = b.hand.indexOf(id);
        if (!canUse(b, id)) throw new Error(`낼 수 없는 카드: ${id}`);
        useCard(b, k, r);
        if (b.st.over === 'win') { stat.turns += b.turn; stat.fish++; return true; }
        if (id === 'breath') { again = true; break; } // 새로 뽑은 카드를 보고 다시 생각한다
      }
      if (!again) break;
    }
    const o = endTurn(b, r);
    stat.all++; if (o.fixed) { stat.fixed++; stat.by[o.fixed] = (stat.by[o.fixed] || 0) + 1; }
    if (o.snapped || o.bitten) {
      stat.lost++; stat[o.bitten ? 'shark' : o.sting ? 'jelly' : 'tug']++;
      if (--run.life < 1) return false;
    }
  }
}

/* 출조 진행. index.html 에서 옮겨 적은 부분 */
const pickN = (a, n, r) => { a = [...a]; const o = []; while (o.length < n && a.length) o.push(a.splice(r() * a.length | 0, 1)[0]); return o; };
const moreGear = run => run.gear.length < Object.keys(GEAR).length;
function takeGear(run, r) {
  const g = byRank(pickN(Object.keys(GEAR).filter(x => !run.gear.includes(x)), 3, r), GEAR_RANK);
  run.gear.push(g); if (g === 'vest') run.life++;
}
function takeCard(run, r) {
  const c = byRank(pickN(REWARDS, 3, r), CARD_RANK);
  if (CARD_RANK.indexOf(c) < CARD_RANK.indexOf('greed') + 1 || run.deck.length < 12) run.deck.push(c); // 덱이 크면 약한 카드는 받지 않는다
}
function camp(run) {
  if (run.life < MAX_LIFE_CAMP) run.life++;
  else { const c = CUT_RANK.find(x => run.deck.includes(x) && canCut(run.deck, x)); if (c) run.deck.splice(run.deck.indexOf(c), 1); else run.life++; }
}
function takeUp(run) { const k = byRank(canUp(run), UP_RANK); if (k) run.up[k] = (run.up[k] || 0) + 1; }
function event(run, r) {
  if (run.ev === 'bait') { const x = r(); run.bait = x < .5 ? 'krill' : x < .75 ? 'glow' : 'rot'; }
  if (run.ev === 'forge' && canUp(run).length) { run.deck.push('rust'); takeUp(run); }
  if (run.ev === 'shrine' && canUp(run).length && run.deck.length > 5) { const k = pickN(canUp(run), 1, r)[0]; run.deck.splice(run.deck.indexOf(pickN(run.deck.filter(c => canCut(run.deck, c)), 1, r)[0]), 1); run.up[k] = (run.up[k] || 0) + 1; }
  if (run.ev === 'wash') { const x = r() * 3 | 0; if (x === 0 && canUp(run).length) takeUp(run); else if (x === 1) takeCard(run, r); else run.deck.push('kelp', 'kelp'); }
  if (run.ev === 'crate') { if (moreGear(run) && r() < .5) takeGear(run, r); else run.deck.push('tangle'); }
  if (run.ev === 'trade' && moreGear(run)) { run.deck.push('tangle'); takeGear(run, r); }
  if (run.ev === 'whale') run.deck.push(byRank(new Set(run.deck.filter(c => CARD_RANK.includes(c))), CARD_RANK));
  if (run.ev === 'gale') { if (run.life > 2) run.life--; else run.deck.push('tangle', 'tangle'); }
  if (run.ev === 'letter') takeCard(run, r);
  if (run.ev === 'calm') run.life++;
}

// 남은 길 전체의 값을 더해 가장 나은 갈림길을 고른다
function chooseNode(run) {
  const val = t => run.life < 2 && t === 'elite' ? -3 : run.life < 2 && t === 'camp' ? 4 : NODE_VALUE[t];
  const path = (y, k) => { const n = run.chart[y][k]; return val(n.type) + (n.to.length ? Math.max(...n.to.map(j => path(y + 1, j))) : 0); };
  return nextNodes(run).reduce((a, k) => path(run.path.length, k) > path(run.path.length, a) ? k : a);
}

function sail(map, seed, mistake) {
  const r = rng(seed), bot = rng(seed ^ 0x5bd1e995); // 봇의 실수가 바다의 운을 바꾸지 않게 따로 굴린다
  const run = { map, mistake, life: 2, up: {}, bait: null, gear: [], deck: [...BASE_DECK], path: [], chart: makeChart(map, r) };
  const stat = { won: false, row: 0, turns: 0, fish: 0, lost: 0, tug: 0, shark: 0, jelly: 0, forced: 0, hopeless: 0, stuck: 0, all: 0, fixed: 0, by: {} };
  takeGear(run, r);
  while (true) {
    const y = run.path.length, k = chooseNode(run);
    run.path.push(k); stat.row = y;
    let type = run.chart[y][k].type;
    if (type === 'camp') { camp(run); continue; }
    if (type === 'wreck') { if (run.life > 2 && moreGear(run)) { run.life--; takeGear(run, r); } continue; }
    if (type === 'mystery') { run.ev = pickEvent(r); if (run.ev !== 'ambush') { event(run, r); continue; } type = 'fish'; }
    const cfg = encounter(map, y, type, r, run.bait), b = newFight(0, run.deck, run.gear, r, cfg, cfg.myst, run.up, run.bait);
    if (run.bait !== 'glow' || b.myst) run.bait = null;
    if (!fightFish(b, run, r, bot, stat)) return stat;
    if (type === 'boss') { stat.won = true; return stat; }
    takeCard(run, r);
    if (b.myst) takeUp(run);
    if (type === 'elite' && moreGear(run)) takeGear(run, r);
  }
}

/* 실행 */
function report(map, runs, mistake, seed) {
  const s = Array.from({ length: runs }, (_, i) => sail(map, seed + i * 7919, mistake)), sum = k => s.reduce((a, x) => a + x[k], 0);
  const p = s.filter(x => x.won).length / runs, last = MAPS[map].rows - 1, dead = s.filter(x => !x.won);
  return { p, err: 1.96 * Math.sqrt(p * (1 - p) / runs), boss: dead.filter(x => x.row === last).length / (dead.length || 1),
    turns: sum('turns') / (sum('fish') || 1), lost: sum('lost') / runs, tug: sum('tug') / runs, shark: sum('shark') / runs, jelly: sum('jelly') / runs, forced: sum('forced') / runs, hopeless: sum('hopeless') / runs, stuck: sum('stuck') };
}

function main(argv) {
  const opt = { runs: 1000, mistake: .15, seed: 1, map: 'all' };
  for (let i = 0; i < argv.length; i += 2) {
    const k = argv[i].replace(/^--/, ''), v = argv[i + 1];
    if (!(k in opt) || v === undefined) throw new Error('쓰는 법: node tools/simulate.js [--runs 1000] [--mistake 0.15] [--seed 1] [--map cove|reef|deep|all]');
    opt[k] = k === 'map' ? v : Number(v);
  }
  if (opt.map !== 'all' && !MAPS[opt.map]) throw new Error(`없는 어장: ${opt.map}`);
  if (!(opt.runs >= 1) || !Number.isInteger(opt.runs) || !(opt.mistake >= 0 && opt.mistake <= 1) || !Number.isInteger(opt.seed)) throw new Error('runs 는 1 이상의 정수, mistake 는 0~1, seed 는 정수여야 합니다.');
  console.log(`어장마다 ${opt.runs}번, 턴마다 실수할 확률 ${opt.mistake * 100}%, 시드 ${opt.seed}\n`);
  for (const id of opt.map === 'all' ? Object.keys(MAPS) : [opt.map]) {
    const x = report(id, opt.runs, opt.mistake, opt.seed), pc = v => (v * 100).toFixed(1) + '%', n = v => v.toFixed(2);
    console.log(`${MAPS[id].name} (${MAPS[id].hard})`);
    console.log(`  완주율 ${pc(x.p)} (오차 ±${pc(x.err)}), 실패 중 어장의 주인에게 진 비율 ${pc(x.boss)}`);
    console.log(`  물고기 한 마리에 ${n(x.turns)}턴`);
    console.log(`  출조 한 번에 끊어진 줄 ${n(x.lost)}개: 버둥치기 ${n(x.tug)}, 상어 ${n(x.shark)}, 해파리 ${n(x.jelly)}`);
    console.log(`  어떻게 둬도 줄이 끊어지는 턴 ${n(x.forced)}번, 그중 장력 0으로 시작했어도 끊어질 턴 ${n(x.hopeless)}번`);
    if (x.stuck) console.log(`  주의: ${MAX_TURNS}턴 안에 끝나지 않은 싸움 ${x.stuck}번`);
  }
}
if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; } }
module.exports = { sail, report };
