if (typeof module !== 'undefined') globalThis.rollMyst = require('./battle.js').rollMyst;

// power 는 버둥치기에 더해지는 세기, rate 는 턴마다 복병이 나타날 확률
// 어장과 해도. 줄마다 갈림길이 있고 마지막 줄에는 어장의 주인이 있다
const MAPS = {
  cove: { name: '검은 만', hard: '쉬움', rows: 7, lv: 0, step: .8, power: 2, rate: .2, foes: ['jelly', 'puffer', 'shark'], pool: ['볼락', '노래미', '광어', '숭어'],
    text: '바람이 덜 드는 만. 처음이라면 여기서 시작하세요.', boss: { name: '늙은 감성돔', sp: '감성돔', mood: 'tug', lv: 6, d: 19 } },
  reef: { name: '이빨 암초', hard: '보통', rows: 8, lv: .4, step: .75, power: 5, rate: .26, snag: 1, foes: ['jelly', 'puffer', 'puffer', 'shark'], pool: ['볼락', '노래미', '감성돔', '돌돔'],
    text: '모든 물고기와 밑걸림 1인 채로 싸움을 시작합니다.', boss: { name: '외눈 돌돔', sp: '돌돔', mood: 'dig', lv: 7, d: 20 } },
  deep: { name: '상어골', hard: '어려움', rows: 9, lv: .8, step: .74, power: 5, rate: .6, foes: ['shark', 'shark', 'shark', 'jelly', 'puffer'], pool: ['숭어', '감성돔', '농어', '부시리'],
    text: '복병이 자주 나타나고, 대부분 상어입니다.', boss: { name: '심해의 부시리', sp: '부시리', mood: 'run', lv: 7.6, d: 23 } },
};
const NODE = {
  fish:  { name: '물고기', text: '낚으면 카드를 얻습니다.' },
  elite: { name: '대물', text: '더 강하지만, 낚으면 카드와 장비를 함께 얻습니다.' },
  camp:  { name: '대피소', text: '여분 줄을 얻거나 덱에서 카드를 뺍니다.' },
  wreck: { name: '난파선', text: '여분 줄을 걸고 장비를 건져 올릴 수 있습니다.' },
  mystery: { name: '알 수 없는 곳', text: '무엇이 있을지 가보기 전에는 모릅니다.' },
  boss:  { name: '어장의 주인', text: '낚으면 출조가 끝납니다.' },
};

function makeChart(id, r) {
  const R = MAPS[id].rows, C = 4, g = Array.from({ length: R - 1 }, () => ({})), starts = [];
  for (let p = 0; p < 4; p++) {
    let c = r() * C | 0; if (p === 1 && c === starts[0]) c = (c + 1 + (r() * 3 | 0)) % C; starts.push(c);
    for (let y = 0; y < R - 1; y++) {
      const n = g[y][c] ||= { c, to: new Set(), x: (r() - .5) * .5, y: (r() - .5) * .3 };
      if (y === R - 2) break;
      let m = Math.max(0, Math.min(C - 1, c + (r() * 3 | 0) - 1));
      const side = g[y][m]; if (m !== c && side && side.to.has(c)) m = c; // 길이 엇갈리지 않게
      n.to.add(m); c = m;
    }
  }
  const rows = g.map(o => Object.values(o).sort((a, b) => a.c - b.c));
  const from = (y, c) => y ? rows[y - 1].filter(n => n.to.has(c)).map(n => n.type) : [];
  rows.forEach((row, y) => row.forEach(n => {
    let t = 'fish';
    if (y === R - 2) t = 'camp';
    else if (y > 0) {
      const k = r(); t = k < .18 && y > 1 ? 'elite' : k < .28 && y > 1 && y < R - 3 ? 'camp' : k < .4 ? 'wreck' : k < .62 ? 'mystery' : 'fish';
      if (t !== 'fish' && from(y, n.c).includes(t)) t = 'fish';
    }
    n.type = t;
  }));
  const out = rows.map((row, y) => row.map(n => ({ ...n, to: y === R - 2 ? [0] : [...n.to].map(c => rows[y + 1].findIndex(m => m.c === c)).sort() })));
  out.push([{ c: 1.5, x: 0, y: 0, type: 'boss', to: [] }]);
  return out;
}

// 물음표에서 벌어지는 일. o 는 [행동, 이름, 설명]
const PASS = ['pass', '그냥 지나간다', '아무 일도 일어나지 않습니다.'];
const EVENTS = {
  crate: { w: 3, name: '떠다니는 상자', text: '밧줄에 감긴 나무 상자가 파도에 떠밀려 옵니다. 안에서 무언가 덜그럭거립니다.', o: [['open', '상자를 연다', '절반은 장비를 얻고, 절반은 엉킨 줄 카드가 덱에 들어옵니다.'], PASS] },
  trade: { w: 2, name: '떠돌이 어부', text: '등불을 든 노인이 배를 붙이고 말없이 장비를 내밉니다.', o: [['trade', '거래한다', '장비를 하나 고르고, 엉킨 줄 카드 1장을 덱에 받습니다.'], PASS] },
  whale: { w: 2, name: '고래의 노래', text: '바다 밑에서 낮은 울림이 올라옵니다. 손끝이 저절로 움직입니다.', o: [['copy', '귀를 기울인다', '덱의 카드 1장을 골라 똑같은 카드를 1장 더 얻습니다.'], PASS] },
  gale: { w: 2, name: '돌풍', text: '순식간에 바람이 뒤집혔습니다. 무언가는 포기해야 합니다.', o: [['cutline', '줄을 끊고 버틴다', '여분 줄 1개를 잃습니다.'], ['endure', '그대로 버틴다', '엉킨 줄 카드 2장이 덱에 들어옵니다.']] },
  letter: { w: 2, name: '병 속의 편지', text: '이 어장을 먼저 다녀간 낚시꾼이 남긴 글입니다.', o: [['letter', '읽는다', '120점을 얻고, 카드 1장을 고릅니다.']] },
  calm: { w: 1, name: '잔잔한 바다', text: '거짓말처럼 바람이 멎었습니다. 채비를 손볼 시간이 생겼습니다.', o: [['life', '채비를 정비한다', '여분 줄 +1']] },
  bait: { w: 2, name: '낡은 미끼통', text: '뚜껑이 녹슨 미끼통이 갯바위 틈에 끼어 있습니다. 무엇이 들었는지는 열어봐야 압니다.', o: [['bait', '바늘에 단다', '절반은 크릴(거리 −3), 나머지는 발광 미끼(미스터리 어종)나 상한 미끼(거리 +2)입니다. 다음 싸움에 씁니다.'], PASS] },
  forge: { w: 2, name: '버려진 작업선', text: '주인 없는 배에 공구가 그대로 남아 있습니다. 바닥에는 녹슨 바늘이 널려 있습니다.', o: [['forge', '도구를 손본다', '릴, 찌, 미끼 가운데 하나를 1단계 강화하고, 녹슨 바늘 카드 1장을 받습니다.'], PASS] },
  shrine: { w: 2, name: '물에 잠긴 사당', text: '썰물에만 드러나는 돌 제단입니다. 누군가 오래전부터 제물을 바쳐 왔습니다.', o: [['pray', '카드를 바친다', '덱에서 무작위 카드 1장이 사라지고, 무작위 도구가 1단계 강화됩니다.'], PASS] },
  wash: { w: 2, name: '떠밀려 온 그물', text: '무언가 묵직하게 걸린 그물이 바위에 감겨 있습니다.', o: [['wash', '끌어올린다', '도구 강화, 카드 고르기, 해초 뭉치 카드 2장 가운데 하나가 같은 확률로 나옵니다.'], PASS] },
  ambush: { w: 3 },
};
function pickEvent(r) { const a = Object.entries(EVENTS); let x = r() * a.reduce((s, e) => s + e[1].w, 0); for (const [k, e] of a) if ((x -= e.w) < 0) return k; return 'crate'; }

// bait 가 발광 미끼면 보통 물고기 자리에 반드시 미스터리 어종이 나온다
function encounter(id, y, type, r, bait) {
  const m = MAPS[id], base = { foes: m.foes, rate: m.rate, snag: m.snag || 0, power: m.power || 0, type };
  if (type === 'boss') return { ...base, ...m.boss, big: 1.32 };
  const lv = m.lv + y * m.step + (type === 'elite' ? 1.6 : 0), sp = m.pool[Math.min(m.pool.length - 1, (y / m.rows * m.pool.length * .7 + r() * 1.7) | 0)];
  // 첫 두 줄 뒤의 보통 물고기 자리에 드물게 미스터리 어종이 나온다
  const myst = type !== 'fish' ? null : bait === 'glow' ? rollMyst(r, 1) : y > 1 ? rollMyst(r) : null;
  return { ...base, myst, lv, sp, name: (type === 'elite' ? '거대한 ' : '') + sp, d: Math.round(8 + lv * 1.6 + (type === 'elite' ? 1 : 0)), big: type === 'elite' ? 1.18 : 1 };
}
const nextNodes = run => { const p = run.path; return p.length ? run.chart[p.length - 1][p[p.length - 1]].to : run.chart[0].map((_, i) => i); };
if (typeof module !== 'undefined') module.exports = { EVENTS, pickEvent, MAPS, NODE, makeChart, encounter, nextNodes };
