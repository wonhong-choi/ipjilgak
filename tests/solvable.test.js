// 해법이 항상 하나 이상 있는지 확인한다.  실행: node --test
const test = require('node:test'), assert = require('node:assert/strict');
const { CARDS, GEAR, PUZZLES, canPlay, play, start, solve, generate, canCut } = require('../engine.js');
const { BASE_DECK, FISH, MYST, FOES, SEA, newFight, canUse, useCard, outcome, safeLine, guarantee, endTurn } = require('../battle.js');
const { MAPS, makeChart, encounter } = require('../map.js');
const { sail } = require('../tools/simulate.js');

// 같은 시드는 같은 결과를 낸다. 실패하면 메시지의 시드로 다시 돌려볼 수 있다
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x9E3779B9) >>> 0; let t = s ^ (s >>> 16); t = Math.imul(t, 0x21F0AAAD); t ^= t >>> 15; t = Math.imul(t, 0x735A2D97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; }; }
const one = (a, r) => a[r() * a.length | 0], copy = x => structuredClone(x);

function replayPuzzle(p, name) {
  const best = solve(start(p), p.hand).best;
  assert.ok(best, `${name}: 답이 없다`);
  let st = start(p); const hand = [...p.hand];
  for (const id of best) {
    assert.ok(hand.includes(id) && canPlay(st, id), `${name}: 답에 낼 수 없는 카드 ${id}`);
    hand.splice(hand.indexOf(id), 1); st = play(st, id);
  }
  assert.equal(st.over, 'win', `${name}: 답대로 해도 낚이지 않는다`);
}

// 찾은 해법을 실제 게임 함수로 그대로 해보고 줄이 남는지 본다
function replayEscape(b, r, name) {
  const path = safeLine(b);
  assert.ok(path, `${name}: 줄을 지킬 방법이 없다`);
  const c = copy(b);
  for (const id of path) { assert.ok(canUse(c, id), `${name}: 낼 수 없는 카드 ${id}`); useCard(c, c.hand.indexOf(id), r); }
  if (c.st.over === 'win') return;
  const o = endTurn(c, r);
  assert.ok(!o.snapped && !o.bitten, `${name}: 해법 ${path} 대로 해도 줄이 끊어진다`);
}

function randomFight(seed) {
  const r = rng(seed), map = one([...Object.keys(MAPS), 'endless'], r), gear = Object.keys(GEAR).filter(() => r() < .3);
  const deck = [...BASE_DECK]; for (let n = r() * 14 | 0; n > 0; n--) deck.push(one(Object.keys(CARDS), r));
  while (r() < .5 && deck.length > 5) { const id = one(deck, r); if (canCut(deck, id)) deck.splice(deck.indexOf(id), 1); }
  const up = { reel: r() * 4 | 0, float: r() * 4 | 0, bait: r() * 4 | 0 }, myst = r() < .4 ? one(Object.keys(MYST), r) : null;
  const y = map === 'endless' ? 0 : r() * MAPS[map].rows | 0, boss = map !== 'endless' && y === MAPS[map].rows - 1;
  const cfg = map === 'endless' ? null : encounter(map, y, boss ? 'boss' : one(['fish', 'elite'], r), r);
  return { b: newFight(r() * 60 | 0, deck, gear, r, cfg, boss ? null : myst, up), r, map };
}

test('직접 만든 퍼즐은 모두 풀린다', () => PUZZLES.forEach((p, i) => replayPuzzle(p, `퍼즐 ${i + 1}`)));

test('자동으로 만든 퍼즐은 모두 풀린다', () => {
  for (let level = 0; level < 4; level++) for (let seed = 1; seed <= 25; seed++) {
    const p = generate(seed * 7717, level);
    assert.ok(p, `단계 ${level}, 시드 ${seed * 7717}: 문제를 만들지 못했다`);
    replayPuzzle(p, `단계 ${level}, 시드 ${seed * 7717}`);
  }
});

test('아무렇게나 두어도 매 턴 줄을 지킬 방법이 있고, 예고대로 된다', () => {
  const met = new Set();
  for (let seed = 1; seed <= 600; seed++) {
    const { b, r, map } = randomFight(seed);
    for (let turn = 1; turn <= 25; turn++) {
      const name = `시드 ${seed}, ${map}, ${turn}턴`;
      replayEscape(b, r, name);
      if (b.foe) met.add(b.foe.type); if (b.st.sea) met.add(b.st.sea.type); if (b.myst) met.add(b.myst);
      while (r() < .7) { const k = b.hand.findIndex(id => canUse(b, id)); if (k < 0 || b.st.over) break; const l = b.hand.map((_, i) => i).filter(i => canUse(b, b.hand[i])); useCard(b, one(l, r), r); }
      if (b.st.over) break;
      const seen = outcome(b), did = endTurn(b, r);
      assert.deepEqual([did.snapped, did.bitten, did.st.d, did.st.t, did.st.s], [seen.snapped, seen.bitten, seen.st.d, seen.st.t, seen.st.s], `${name}: 예고와 다르다`);
    }
  }
  for (const k of [...Object.keys(FOES), ...Object.keys(SEA), ...Object.keys(MYST)]) assert.ok(met.has(k), `시험에 ${k} 가 한 번도 나오지 않았다`);
});

test('최악의 상황에서도 방법이 생기고, 카드는 늘거나 줄지 않는다', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const { b, r } = randomFight(seed), junk = one(['rust', 'tangle', 'haul'], r);
    b.hand = Array(5).fill(junk); b.st = { ...b.st, t: 9, s: 3 }; b.intent = { type: 'tug', v: 20 }; b.foe = { type: one(Object.keys(FOES), r), left: 1 };
    const cards = () => [...b.hand, ...b.draw, ...b.disc].sort().join(), before = cards(), n = b.hand.length;
    guarantee(b, r);
    assert.equal(cards(), before, `시드 ${seed}: 카드가 바뀌었다`); assert.equal(b.hand.length, n);
    replayEscape(b, r, `시드 ${seed}`);
  }
});

test('실수하지 않으면 모든 출조를 완주한다', () => {
  for (const map of Object.keys(MAPS)) for (let i = 0; i < 80; i++) {
    const s = sail(map, 101 + i * 7919, 0);
    assert.equal(s.stuck, 0, `${map} ${i}: 끝나지 않는 싸움`);
    assert.equal(s.forced, 0, `${map} ${i}: 막을 수 없는 턴`);
    assert.ok(s.won, `${map} ${i}: 완주하지 못했다`);
  }
});

test('해도의 모든 곳은 출발점에서 닿고 어장의 주인까지 이어진다', () => {
  for (const map of Object.keys(MAPS)) for (let seed = 1; seed <= 300; seed++) {
    const chart = makeChart(map, rng(seed)); let reach = new Set(chart[0].map((_, i) => i));
    for (let y = 0; y < chart.length - 1; y++) {
      const next = new Set();
      chart[y].forEach((n, k) => { assert.ok(reach.has(k), `${map} ${seed}: ${y}줄 ${k} 에 갈 수 없다`); assert.ok(n.to.length && n.to.every(j => chart[y + 1][j]), `${map} ${seed}: 막힌 길`); n.to.forEach(j => next.add(j)); });
      reach = next;
    }
    assert.ok(reach.has(0));
  }
});

test('감는 카드의 마지막 한 장은 뺄 수 없다', () => {
  assert.equal(canCut(['reel', 'slack'], 'reel'), false);
  assert.equal(canCut(['reel', 'haul'], 'reel'), true);
  assert.equal(canCut(['reel', 'slack'], 'slack'), true);
});

test('새 항목이 없는 옛 저장 데이터의 싸움도 이어진다', () => {
  for (let i = 0; i < FISH.length; i++) {
    const r = rng(i + 1), b = JSON.parse(JSON.stringify(newFight(i, BASE_DECK, [], r)));
    delete b.next; delete b.myst; delete b.st.sea; delete b.st.first;
    for (let t = 0; t < 10; t++) { endTurn(b, r); assert.ok(Number.isFinite(b.st.d) && Number.isFinite(b.st.t) && Number.isFinite(b.st.s)); replayEscape(b, r, `물고기 ${i}`); }
  }
});
