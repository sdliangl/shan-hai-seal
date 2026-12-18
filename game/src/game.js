// 山海印 SHAN HAI SEAL — 72 beasts · 45 nodes · 1 seal (v1.1 polish)
// 封妖师登五岳，异兽斗牌，落印定乾坤。离线单文件逻辑与渲染。
// Play a beast card, then stamp a five-element seal: generating seals chain
// into damage multipliers, clashing seals backfire on the player.
import { BEASTS, OPPONENTS, TALISMANS, EVENTS, PEAKS } from './data.js';

const SAVE_KEY = 'shanhai-seal-save-v1';
const ELEMENTS = ['金', '木', '水', '火', '土'];
const ELEMENT_EN = { '金': 'Metal', '木': 'Wood', '水': 'Water', '火': 'Fire', '土': 'Earth' };
const ELEMENT_KEY = { '金': 'metal', '木': 'wood', '水': 'water', '火': 'fire', '土': 'earth' };
const RARITY_LABEL = {
  1: '普通 Common', 2: '稀有 Rare', 3: '传说 Legend',
  common: '普通 Common', rare: '稀有 Rare', epic: '史诗 Epic', legend: '传说 Legend',
};
// ?shot=duel|title|victory|map stages a deterministic scene for screenshots
// and demos; it never writes to the player's save.
const SHOT = new URLSearchParams(location.search).get('shot');
const GENERATES = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
const CONTROLS = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };
const RANKS = [
  { name: '学徒', en: 'Apprentice', fame: 0 },
  { name: '封妖师', en: 'Beast Sealer', fame: 60 },
  { name: '镇岳使', en: 'Peak Warden', fame: 160 },
  { name: '山海行者', en: 'Shanhai Walker', fame: 320 },
  { name: '一代宗师', en: 'Grand Master', fame: 560 },
];
const CHAIN_MULT = [1, 1, 1.5, 2, 3];

const app = () => document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ---- 数据归一化：容忍 data.js 字段命名差异 ----
function normBeast(b, i) {
  const el = ELEMENTS.includes(b.element) ? b.element
    : ELEMENTS.includes(b.wuxing) ? b.wuxing
    : ELEMENTS.includes(b.seal) ? b.seal : ELEMENTS[i % 5];
  return {
    id: b.id ?? i,
    name: b.name || b.title || ('异兽' + (i + 1)),
    pinyin: b.pinyin || '',
    element: el,
    power: num(b.power ?? b.atk ?? b.strength, 8 + (i % 9)),
    cost: num(b.cost, 3),
    rarity: RARITY_LABEL[b.rarity ?? b.tier] || String(b.rarity || b.tier || ''),
    stars: '★'.repeat(Math.max(1, Math.min(3, num(b.rarity, 1)))),
    desc: b.desc || b.description || b.lore || '',
    skill: b.skill || '',
    quote: b.quote || b.original || b.text || '',
    source: b.source || b.origin || '《山海经》',
    emoji: b.emoji || b.icon || '印',
  };
}
function normOpponent(o, i) {
  return {
    id: o.id ?? i,
    name: o.name || o.title || ('守岳者' + (i + 1)),
    title: o.title && o.title !== o.name ? o.title : (o.role || ''),
    hp: num(o.hp ?? o.health, 70 + i * 18),
    power: num(o.power ?? o.atk ?? o.deckPower, 9 + i * 2),
    desc: o.desc || o.description || o.intro || o.quote || '',
    reward: num(o.reward ?? o.coins, 40 + i * 15),
    fame: num(o.fame, 20 + i * 8),
    emoji: o.emoji || o.icon || '妖',
  };
}
function normTalisman(t, i) {
  return {
    id: t.id ?? i,
    name: t.name || t.title || ('护符' + (i + 1)),
    desc: t.desc || t.description || t.effect || '',
    emoji: t.emoji || t.icon || '符',
    kind: t.kind || t.type || '',
    value: num(t.value ?? t.amount, 0),
  };
}
function normEvent(e, i) {
  return {
    id: e.id ?? i,
    name: e.name || e.title || ('奇遇' + (i + 1)),
    desc: e.desc || e.description || e.text || '',
    choices: Array.isArray(e.choices) ? e.choices : null,
  };
}
function normPeak(p, i) {
  const nodes = Array.isArray(p.nodes) ? p.nodes : null;
  return {
    id: p.id ?? i,
    name: p.name || p.title || ('第' + (i + 1) + '岳'),
    desc: p.desc || p.description || '',
    opponentIdx: Number.isFinite(Number(p.opponentIdx)) ? Number(p.opponentIdx) : null,
    nodes,
  };
}

const beasts = (BEASTS || []).map(normBeast);
const opponents = (OPPONENTS || []).map(normOpponent);
const talismans = (TALISMANS || []).map(normTalisman);
const events = (EVENTS || []).map(normEvent);
const peaks = (PEAKS || []).map(normPeak);

// 五岳 15 节点：优先用 PEAKS.nodes，否则每岳 3 节点均分对手
const NODES = [];
peaks.forEach((peak, pi) => {
  const count = peak.nodes ? peak.nodes.length : 3;
  for (let ni = 0; ni < count; ni++) {
    const idx = NODES.length;
    const raw = peak.nodes ? peak.nodes[ni] : null;
    const oppIdx = raw && Number.isFinite(Number(raw.opponent ?? raw.opponentId))
      ? Number(raw.opponent ?? raw.opponentId) % Math.max(opponents.length, 1)
      : peak.opponentIdx !== null
        ? peak.opponentIdx % Math.max(opponents.length, 1)
        : Math.min(idx, Math.max(opponents.length - 1, 0));
    NODES.push({
      idx,
      peak: peak.name,
      peakIdx: pi,
      name: (raw && (raw.name || raw.title)) || (peak.name + ' · ' + ['山门', '云阶', '绝顶'][ni % 3]),
      desc: (raw && (raw.desc || raw.description)) || peak.desc,
      opponent: opponents[oppIdx] || normOpponent({}, idx),
      boss: /烛龙/.test((opponents[oppIdx] || {}).name || ''),
    });
  }
});
while (NODES.length < 15) {
  const idx = NODES.length;
  NODES.push({
    idx, peak: '五岳', peakIdx: Math.floor(idx / 3),
    name: '节点 ' + (idx + 1), desc: '',
    opponent: opponents[Math.min(idx, opponents.length - 1)] || normOpponent({}, idx),
    boss: idx === 14,
  });
}

// ---- 存档 ----
function defaultSave() {
  return { coins: 100, fame: 0, cleared: [], seen: [], talismans: [], wins: 0, losses: 0 };
}
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    return { ...defaultSave(), ...JSON.parse(raw) };
  } catch { return defaultSave(); }
}
let save = loadSave();
function persist() {
  if (SHOT) return; // staged screenshot scenes must not touch the real save
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* 离线容错 */ }
}
function rankOf(fame) {
  let r = RANKS[0];
  for (const item of RANKS) if (fame >= item.fame) r = item;
  return r;
}
function nextRank(fame) {
  return RANKS.find((r) => fame < r.fame) || null;
}

// ---- 运行时状态 ----
let screen = 'title'; // title | map | battle | result | codex
let battle = null;
let modal = null; // {type:'event'|'talisman'|'codex'|'help', ...}
let lastResult = null;
let codexFilter = '全部';

function hudHTML() {
  const rank = rankOf(save.fame);
  const next = nextRank(save.fame);
  return `<div class="hud">
    <span class="hud-brand"><span class="seal-square">印</span><span class="gold-text">山海印</span></span>
    <span class="hud-rank">印 ${esc(rank.name)} <small>${esc(rank.en)}</small></span>
    <span>铜钱 Coins <b>${save.coins}</b></span>
    <span>声望 Fame <b>${save.fame}</b>${next ? ' / ' + next.fame : ' · 极境 Max'}</span>
    <span>胜 Wins ${save.wins} · 负 Losses ${save.losses}</span>
    <span>图鉴 Codex ${save.seen.length}/${beasts.length}</span>
    <span class="spacer"></span>
    <button class="btn" data-action="goto-codex">图鉴 Codex</button>
    <button class="btn" data-action="goto-map">五岳 Map</button>
    <button class="btn" data-action="help">玩法 Help</button>
  </div>`;
}

function cardHTML(beast, opts = {}) {
  const cls = 'card' + (opts.enemy ? ' enemy' : '') + (opts.selected ? ' selected' : '')
    + (opts.disabled ? ' disabled' : '') + (opts.unseen ? ' unseen' : '');
  const attrs = opts.action
    ? ` data-action="${opts.action}" data-index="${opts.index}" role="button" tabindex="0"` : '';
  const elEn = ELEMENT_EN[beast.element] || '';
  // Portrait-first card face (design shot 1/3): the beast illustration fills
  // the card, name / pinyin / skill sit on the bottom ink gradient, cost and
  // power are corner badges. Missing art falls back to the element gradient
  // plus a big glyph -- the img removes itself on error, never a broken icon.
  const img = opts.unseen ? ''
    : `<img class="card-img" src="assets/beast-${esc(beast.id)}.jpg" alt="" loading="lazy" onerror="this.remove()">`;
  return `<div class="${cls}" data-element="${ELEMENT_KEY[beast.element] || ''}"${attrs} aria-label="${esc(beast.name)} ${esc(elEn)}">
    <div class="card-fallback" aria-hidden="true"><span>${esc(String(beast.name || '印').slice(0, 1))}</span></div>
    ${img}
    <div class="card-shade" aria-hidden="true"></div>
    <div class="card-cost" title="费用 Cost">${beast.cost ?? 3}</div>
    <div class="card-element">${esc(beast.element)} ${esc(elEn)}</div>
    ${beast.rarity ? `<div class="card-rarity"><span class="card-stars">${esc(beast.stars || '')}</span> ${esc(beast.rarity)}</div>` : ''}
    <div class="card-seal-corner seal-square" aria-hidden="true">印</div>
    <div class="card-info">
      <div class="card-name">${esc(beast.name)}</div>
      ${beast.pinyin ? `<div class="card-pinyin">${esc(beast.pinyin)}</div>` : ''}
      ${beast.skill ? `<div class="card-skill">${esc(beast.skill)}</div>` : '<div class="card-skill"></div>'}
      <div class="card-foot"><span>力量 Power</span><span class="power-num">${beast.power}</span></div>
    </div>
    ${opts.keyHint ? `<div class="card-key">${opts.keyHint}</div>` : ''}
  </div>`;
}

function hpBarHTML(label, hp, max) {
  const pct = Math.max(0, Math.min(100, Math.round((hp / Math.max(max, 1)) * 100)));
  return `<div class="hp-wrap"><span class="hp-label">${esc(label)} ${Math.max(0, Math.ceil(hp))}/${max}</span>
    <div class="hp-bar"><div class="hp-fill" style="width:${pct}%"></div></div></div>`;
}

// ---- 标题屏 ----
function renderTitle() {
  screen = 'title';
  const rank = rankOf(save.fame);
  app().innerHTML = `<div class="screen title-screen">
    <div class="title-vertical">
      <h1 class="gold-text">山海印</h1>
      <div class="title-seal seal-square">山海</div>
    </div>
    <div class="title-side">
      <p class="title-en">SHAN HAI SEAL</p>
      <p class="title-hook">${beasts.length} beasts · ${NODES.length} nodes · 1 seal</p>
      <div class="title-rule"></div>
      <p class="title-story">封妖师登五岳，以山海经 ${beasts.length} 只异兽斗牌。
      出牌之后落一枚五行印——相生连环，倍率递增；相克反噬，自伤其身。
      赢铜钱，攒声望，从学徒一路晋至一代宗师，终战烛龙。</p>
      <p class="title-story-en">Play a beast, then stamp a seal — chain seals multiply
      damage, clash seals backfire. Climb the Five Peaks and face Zhulong.</p>
      <div class="title-stats">${esc(rank.name)} ${esc(rank.en)} · 铜钱 Coins ${save.coins} · 声望 Fame ${save.fame}
        · 节点 Nodes ${save.cleared.length}/${NODES.length} · 图鉴 Codex ${save.seen.length}/${beasts.length}</div>
      <div class="title-actions">
        <button class="btn primary" data-action="goto-map">登五岳 Play</button>
        <button class="btn" data-action="goto-codex">异兽图鉴 Codex</button>
        <button class="btn" data-action="help">玩法说明 How to Play</button>
        <button class="btn" data-action="reset">重开存档 Reset</button>
      </div>
      <p class="title-keys">键盘 Keys：数字键选牌 / 落印 Pick &amp; Seal，Esc 返回 Back。鼠标点选亦可。</p>
    </div>
    ${modalHTML()}
  </div>`;
  bind();
}

// ---- 五岳地图 ----
function nodeUnlocked(idx) {
  return idx === 0 || save.cleared.includes(idx - 1) || save.cleared.includes(idx);
}
function renderMap() {
  screen = 'map';
  let lastPeak = '';
  const nodesHTML = NODES.map((node) => {
    const cleared = save.cleared.includes(node.idx);
    const unlocked = nodeUnlocked(node.idx);
    const head = node.peak !== lastPeak
      ? `<h2 class="peak-name">${esc(node.peak)}</h2>` : '';
    lastPeak = node.peak;
    const ring = cleared ? '印' : node.boss ? '烛' : esc(String(node.peak || '岳').slice(0, 1));
    return `${head}<div class="node${cleared ? ' cleared' : unlocked ? ' available' : ' locked'}${node.boss ? ' boss' : ''}"
      ${unlocked ? `data-action="start-battle" data-index="${node.idx}" role="button" tabindex="0"` : ''}>
      <div class="node-ring">${ring}</div>
      <div class="node-body">
        <div class="node-title">${node.boss ? '烛龙决战 Final Boss · ' : ''}${esc(node.name)}</div>
        <div class="node-opp">${esc(node.opponent.name)}${node.opponent.title ? ' · ' + esc(node.opponent.title) : ''}</div>
        <div class="node-meta">气血 HP ${node.opponent.hp} · 牌力 Power ${node.opponent.power}
          · 胜得 Reward 铜钱 Coins ${node.opponent.reward} · 声望 Fame ${node.opponent.fame}</div>
        <div class="node-state">${cleared ? '已镇封 Cleared（可重战）' : unlocked ? '点击斗牌 Duel →' : '未解锁 Locked'}</div>
      </div>
    </div>`;
  }).join('');
  app().innerHTML = `<div class="screen map-screen">
    ${hudHTML()}
    <h1 class="screen-title">五岳行图 <small>Five Peaks Map</small></h1>
    <p class="screen-sub">${NODES.length} 节点 Nodes · 逐节点镇封守岳者，绝顶之上，烛龙候印。
    Seal each peak keeper node by node — Zhulong waits at the summit.</p>
    <div class="map">${nodesHTML}</div>
    <div class="screen-foot"><button class="btn" data-action="goto-title">回标题 Title</button></div>
    ${modalHTML()}
  </div>`;
  bind();
}

// ---- 斗牌 ----
function drawHand(deck, n) {
  const hand = [];
  while (hand.length < n) {
    if (!deck.length) deck.push(...shuffle(beasts));
    hand.push(deck.pop());
  }
  return hand;
}
function markSeen(beast) {
  if (!save.seen.includes(beast.id)) save.seen.push(beast.id);
}
function startBattle(nodeIdx) {
  const node = NODES[nodeIdx];
  const opp = node.opponent;
  const deck = shuffle(beasts);
  const hand = drawHand(deck, 5);
  hand.forEach(markSeen);
  persist();
  battle = {
    node, opp, deck, hand,
    playerHp: 120, playerMax: 120,
    enemyHp: opp.hp, enemyMax: opp.hp,
    enemyCard: enemyDraw(opp),
    selected: null, phase: 'pick', // pick | seal | done
    lastSeal: null, chain: 0,
    turn: 1,
    powerBuff: save.talismans.length, // 每枚护符 +1 牌力
    log: [`${node.name}：${opp.name} 现身。选一张异兽牌出战。`],
  };
  renderBattle();
}
function enemyDraw(opp) {
  // 对手牌从图鉴池抽取，牌力向对手基准靠拢
  let best = pick(beasts);
  for (let i = 0; i < 6; i++) {
    const c = pick(beasts);
    if (Math.abs(c.power - opp.power) < Math.abs(best.power - opp.power)) best = c;
  }
  return best;
}
function chainMult(chain) {
  return CHAIN_MULT[Math.min(chain, CHAIN_MULT.length - 1)];
}
function renderBattle() {
  screen = 'battle';
  const b = battle;
  const mult = chainMult(b.chain + 1);
  const handHTML = b.hand.map((beast, i) => cardHTML(beast, {
    action: b.phase === 'pick' ? 'pick-card' : '',
    index: i,
    selected: b.selected === i,
    disabled: b.phase !== 'pick',
    keyHint: String(i + 1),
  })).join('');
  // Five-element seal wheel (design shot 1, right side): always on the table
  // so one frame shows opponent, hand portraits, the wheel and the chain
  // multiplier; buttons only arm during the seal phase. Order around the
  // wheel is the generating cycle: fire-earth-metal-water-wood.
  const wheelOrder = ['火', '土', '金', '水', '木'];
  const wheelHTML = `<div class="wheel-panel">
      <div class="wheel-title">五行落印 <small>WUXING SEAL</small></div>
      <div class="wheel" role="group" aria-label="五行落印 Seal">
        <div class="wheel-center">
          <div class="wc-seal seal-square">印</div>
          <div class="wc-label">五行</div>
          <div class="wc-en">WUXING</div>
        </div>
        ${wheelOrder.map((el) => `<button class="seal-btn${b.lastSeal === el ? ' last' : ''}"
          data-element="${ELEMENT_KEY[el]}" data-action="seal" data-el="${el}"
          ${b.phase === 'seal' ? '' : 'disabled'}>${el}<small>${ELEMENT_EN[el]} ${ELEMENTS.indexOf(el) + 1}</small></button>`).join('')}
      </div>
      <div class="chain-meter">相生连环 Chain <b>x${mult}</b>
        <span class="pips">${[1, 2, 3].map((n) => `<span class="pip${b.chain >= n ? ' on' : ''}"></span>`).join('')}</span>
        <span>连环 ${b.chain} 重</span></div>
      <div class="seal-hint">${b.phase === 'seal'
        ? `落印 Seal 定倍率：下一印倍率 Next <b>x${mult}</b>${b.lastSeal ? `（上印 Last ${b.lastSeal} ${ELEMENT_EN[b.lastSeal]}）` : ''} · 印克牌则相克反噬 Backlash 自伤`
        : `先选异兽牌出战，再于轮盘落印 Seal。下一印倍率 Next <b>x${mult}</b>${b.lastSeal ? `（上印 Last ${b.lastSeal} ${ELEMENT_EN[b.lastSeal]}）` : ''}`}</div>
    </div>`;
  const phaseText = b.phase === 'pick'
    ? '出牌 Play — 选一张异兽牌出战（数字键 1-5）'
    : `落印 Seal — 已出「${esc(b.hand[b.selected]?.name || '')}」，于五行轮盘落印定乾坤（1-5 金木水火土）`;
  app().innerHTML = `<div class="screen battle-screen">
    ${hudHTML()}
    <div class="battle-head">
      <h1 class="screen-title">${esc(b.node.name)} · 第 ${b.turn} 回合 <small>Turn ${b.turn}</small></h1>
      <div class="rule-bar">Chain seals multiply damage — clash seals backfire
        <span>相生连环倍率递增 · 相克反噬自伤</span></div>
    </div>
    <div class="battle-main">
      <aside class="battle-rail">
        <div class="rail-title gold-text">山海印</div>
        <div class="rail-seal seal-square">印</div>
        <div class="rail-en">SHAN HAI SEAL</div>
        <div class="rail-log"><h3>战报 LOG</h3>
          ${b.log.slice(-3).map((line) => `<div class="entry">${esc(line)}</div>`).join('')}
        </div>
        <button class="btn" data-action="flee">撤退 Retreat · Map</button>
      </aside>
      <div class="battle-center">
        <div class="enemy-zone">
          <div class="enemy-info">
            <div class="enemy-name">${esc(b.opp.name)}${b.opp.title ? ' · ' + esc(b.opp.title) : ''}
              <small>对手 Enemy</small></div>
            ${hpBarHTML('对手气血 Enemy HP', b.enemyHp, b.enemyMax)}
            <div class="enemy-desc">${esc(b.opp.desc)}</div>
          </div>
          ${cardHTML(b.enemyCard, { enemy: true })}
        </div>
        <div class="arena-mid"><span class="line"></span>
          <span class="mid-text">印 · 镇压</span>
          <div class="mid-seal seal-square">印</div>
          <span class="mid-text">相生相克 · 顺势而为</span>
          <span class="line"></span></div>
        <div class="player-zone">
          ${hpBarHTML('你的气血 Your HP', b.playerHp, b.playerMax)}
          <div class="phase-text">${phaseText}</div>
          <div class="hand">${handHTML}</div>
        </div>
      </div>
      ${wheelHTML}
    </div>
    ${modalHTML()}
  </div>`;
  bind();
}

function resolveTurn(sealEl) {
  const b = battle;
  const card = b.hand[b.selected];
  const enemy = b.enemyCard;
  // 连环：上印生本印
  if (b.lastSeal && GENERATES[b.lastSeal] === sealEl) b.chain += 1;
  else b.chain = 0;
  const mult = chainMult(b.chain + 1);
  let eff = (card.power + b.powerBuff) * mult;
  let note = '';
  if (GENERATES[sealEl] === card.element) { eff += 4; note += ` ${sealEl}印生${card.element}兽，牌力+4。`; }
  if (CONTROLS[card.element] === enemy.element) { eff *= 1.3; note += ` ${card.element}克${enemy.element}，克制增伤。`; }
  if (CONTROLS[enemy.element] === card.element) { eff *= 0.75; note += ` ${enemy.element}克${card.element}，攻势受制。`; }
  const dmg = Math.max(1, Math.round(eff - enemy.power * 0.55));
  b.enemyHp -= dmg;
  let log = `${card.name}（${card.element} ${ELEMENT_EN[card.element]}·${card.power}）落${sealEl}印 Seal`
    + (b.chain > 0 ? `，相生连环 Chain ${b.chain} 重，倍率 x${mult}` : '')
    + `，对 ${enemy.name} 造成 ${dmg} 伤害 DMG。${note}`;
  // 反噬：印克牌
  if (CONTROLS[sealEl] === card.element) {
    const backlash = 6 + b.chain * 2;
    b.playerHp -= backlash;
    log += ` ${sealEl}印克${card.element}兽，相克反噬 Backlash 自伤 ${backlash}！`;
    b.chain = 0;
  }
  b.log.push(log);
  b.lastSeal = sealEl;
  // 对手反击（未被击倒时）
  if (b.enemyHp > 0) {
    let enemyEff = enemy.power;
    if (CONTROLS[enemy.element] === card.element) enemyEff *= 1.25;
    const taken = Math.max(1, Math.round(enemyEff - card.power * 0.45));
    b.playerHp -= taken;
    b.log.push(`${enemy.name} 反扑，造成 ${taken} 伤害。`);
  }
  // 补牌与下一回合
  b.hand.splice(b.selected, 1);
  b.selected = null;
  b.phase = 'pick';
  b.turn += 1;
  if (b.enemyHp <= 0) return endBattle(true);
  if (b.playerHp <= 0) return endBattle(false);
  const drawn = drawHand(b.deck, 1)[0];
  markSeen(drawn);
  persist();
  b.hand.push(drawn);
  b.enemyCard = enemyDraw(b.opp);
  renderBattle();
}

function endBattle(won) {
  const b = battle;
  const beforeRank = rankOf(save.fame).name;
  let coins = 0;
  let fame = 0;
  if (won) {
    coins = b.opp.reward;
    fame = b.opp.fame;
    save.coins += coins;
    save.fame += fame;
    save.wins += 1;
    if (!save.cleared.includes(b.node.idx)) save.cleared.push(b.node.idx);
  } else {
    coins = -Math.min(20, save.coins);
    save.coins += coins;
    save.losses += 1;
  }
  persist();
  const afterRank = rankOf(save.fame).name;
  lastResult = {
    won, node: b.node, opp: b.opp, coins, fame,
    promoted: beforeRank !== afterRank ? afterRank : null,
    turns: b.turn,
  };
  battle = null;
  renderResult();
  // 节点间：胜利后随机护符 / 奇遇
  if (won && Math.random() < 0.65) {
    setTimeout(() => maybeInterlude(), 350);
  }
}

function renderResult() {
  screen = 'result';
  const r = lastResult;
  const rank = rankOf(save.fame);
  const nextNode = r.won ? NODES[r.node.idx + 1] : null;
  app().innerHTML = `<div class="screen result-screen">
    ${hudHTML()}
    <p class="result-en">${r.won ? 'VICTORY' : 'DEFEAT'}</p>
    <h1 class="gold-text">${r.won ? '胜利结算' : '败退五岳'}</h1>
    <p class="result-sub">${r.won ? '镇封成功 · ' : ''}${esc(r.node.name)} · ${esc(r.opp.name)} · ${r.turns} 回合 Turns</p>
    <div class="result-slip">
      <div class="result-seal seal-square">山海印</div>
      <h2>战利结算单 SETTLEMENT</h2>
      <div class="result-lines">
        <div class="row"><span>铜钱 Coins</span><span><b>${r.coins >= 0 ? '+' : ''}${r.coins}</b>（现有 Total ${save.coins}）</span></div>
        <div class="row"><span>声望 Fame</span><span><b>+${r.fame}</b>（现有 Total ${save.fame}）</span></div>
        <div class="row"><span>当前称号 Rank</span><span>${esc(rank.name)} ${esc(rank.en)}</span></div>
        ${r.promoted ? `<div class="promoted">晋升 Promotion！你已成为 ${esc(r.promoted)}</div>` : ''}
        ${r.won && !nextNode ? '<div class="promoted">五岳尽镇，烛龙俯首。山海印成。All peaks sealed.</div>' : ''}
      </div>
    </div>
    <div class="result-actions">
      ${nextNode ? `<button class="btn primary" data-action="start-battle" data-index="${nextNode.idx}">继续征战 Next：${esc(nextNode.name)}</button>` : ''}
      ${!r.won ? `<button class="btn primary" data-action="start-battle" data-index="${r.node.idx}">再战 Retry 此节点</button>` : ''}
      <button class="btn" data-action="goto-map">回五岳行图 Map</button>
      <button class="btn" data-action="goto-codex">看图鉴 Codex</button>
    </div>
    ${modalHTML()}
  </div>`;
  bind();
}

// ---- 节点间护符 / 奇遇 ----
function maybeInterlude() {
  if (modal) return;
  if (talismans.length && Math.random() < 0.5) {
    const t = pick(talismans);
    modal = { type: 'talisman', talisman: t };
  } else if (events.length) {
    modal = { type: 'event', event: pick(events) };
  } else return;
  rerender();
}
function applyTalisman(t) {
  save.talismans.push(t.id);
  let msg = `获得护符「${t.name}」，此后每场斗牌牌力 +1（已持 ${save.talismans.length} 枚）。`;
  const text = (t.kind + t.desc).toLowerCase();
  if (/coin|铜钱|钱/.test(text)) {
    const gain = t.value || 30;
    save.coins += gain;
    msg += ` 另得铜钱 ${gain}。`;
  } else if (/fame|声望/.test(text)) {
    const gain = t.value || 15;
    save.fame += gain;
    msg += ` 另得声望 ${gain}。`;
  }
  persist();
  modal = { type: 'notice', title: '护符入手', body: msg };
  rerender();
}
function applyEventChoice(ev, choiceIdx) {
  const choice = ev.choices && ev.choices[choiceIdx];
  let msg = '';
  if (choice && typeof choice === 'object') {
    const coins = num(choice.coins ?? choice.coin, 0);
    const fame = num(choice.fame, 0);
    save.coins = Math.max(0, save.coins + coins);
    save.fame = Math.max(0, save.fame + fame);
    msg = choice.result || choice.desc || choice.text || '奇遇已了。';
    if (coins) msg += ` 铜钱 ${coins >= 0 ? '+' : ''}${coins}。`;
    if (fame) msg += ` 声望 ${fame >= 0 ? '+' : ''}${fame}。`;
  } else {
    // 无结构化选项时的内置结算：冒险一搏或稳妥离去
    if (choiceIdx === 0) {
      if (Math.random() < 0.6) {
        const gain = 25 + Math.floor(Math.random() * 35);
        save.coins += gain;
        save.fame += 10;
        msg = `你迎上前去，事成。铜钱 +${gain}，声望 +10。`;
      } else {
        const loss = Math.min(save.coins, 15);
        save.coins -= loss;
        msg = `事有波折，破财消灾。铜钱 -${loss}。`;
      }
    } else {
      save.fame += 5;
      msg = '你稳妥离去，山民传你谨慎之名。声望 +5。';
    }
  }
  persist();
  modal = { type: 'notice', title: ev.name, body: msg };
  rerender();
}

// ---- 图鉴 ----
function renderCodex() {
  screen = 'codex';
  const filters = ['全部', ...ELEMENTS];
  const list = beasts.filter((b) => codexFilter === '全部' || b.element === codexFilter);
  const grid = list.map((b) => {
    const seen = save.seen.includes(b.id);
    return `<div class="codex-item${seen ? '' : ' unseen'}" data-action="codex-detail" data-id="${esc(b.id)}" role="button" tabindex="0">
      ${cardHTML(seen ? b : { ...b, name: '未遇异兽', pinyin: 'Unknown', skill: '', rarity: '' }, { unseen: !seen })}
      <div class="codex-state">${seen ? '已收录 Collected' : '未遇 Not met'}</div>
    </div>`;
  }).join('');
  app().innerHTML = `<div class="screen codex-screen">
    ${hudHTML()}
    <h1 class="screen-title">山海异兽图鉴 <small>Beast Codex</small> ${save.seen.length}/${beasts.length}</h1>
    <p class="screen-sub">斗牌中遇见的异兽自动收录。点开看知识卡与原文。Beasts you meet are collected here.</p>
    <div class="codex-filters">${filters.map((f) =>
      `<button class="btn${f === codexFilter ? ' btn-primary' : ''}" data-action="codex-filter" data-filter="${f}">${f === '全部' ? '全部 All' : f + ' ' + ELEMENT_EN[f]}</button>`).join('')}
    </div>
    <div class="codex">${grid}</div>
    <div class="screen-foot">
      <button class="btn" data-action="goto-map">回五岳行图 Map</button>
      <button class="btn" data-action="goto-title">回标题 Title</button>
    </div>
    ${modalHTML()}
  </div>`;
  bind();
}

// ---- 弹窗 ----
function modalHTML() {
  if (!modal) return '';
  if (modal.type === 'help') {
    return `<div class="modal"><div class="modal-box">
      <h2>玩法说明 How to Play</h2>
      <p>登五岳逐节点斗牌：每回合从 5 张手牌选 1 张出牌 Play，再落一枚五行印 Seal（金木水火土 Metal / Wood / Water / Fire / Earth）。</p>
      <p>相生连环 Chain：本印被上印所生（木生火、火生土、土生金、金生水、水生木），连环递增，倍率 x1.5 / x2 / x3。</p>
      <p>印生兽牌力 +4；兽克敌兽增伤；印克兽则相克反噬 Backlash 自伤并断连环。</p>
      <p>胜得铜钱 Coins 与声望 Fame，声望晋升：学徒→封妖师→镇岳使→山海行者→一代宗师。
      节点间随机得护符（每枚斗牌牌力 +1）或遇奇遇。遇见的异兽收进图鉴 Codex，边打边学山海经。</p>
      <p>键盘 Keys：数字键 1-5 选牌 / 落印，Esc 关弹窗或返回。</p>
      <button class="btn btn-primary" data-action="close-modal">知道了 Got it</button>
    </div></div>`;
  }
  if (modal.type === 'talisman') {
    const t = modal.talisman;
    return `<div class="modal"><div class="modal-box">
      <h2>${esc(t.emoji)} 护符 · ${esc(t.name)}</h2>
      <p>${esc(t.desc || '山中偶得一枚护符，灵光未散。')}</p>
      <button class="btn btn-primary" data-action="take-talisman">收下护符</button>
      <button class="btn" data-action="close-modal">擦肩而过</button>
    </div></div>`;
  }
  if (modal.type === 'event') {
    const ev = modal.event;
    const choices = ev.choices && ev.choices.length
      ? ev.choices.map((c, i) => `<button class="btn" data-action="event-choice" data-index="${i}">${esc(typeof c === 'object' ? (c.label || c.text || ('选择' + (i + 1))) : c)}</button>`).join('')
      : `<button class="btn btn-primary" data-action="event-choice" data-index="0">迎上前去</button>
         <button class="btn" data-action="event-choice" data-index="1">稳妥离去</button>`;
    return `<div class="modal"><div class="modal-box">
      <h2>奇遇 · ${esc(ev.name)}</h2>
      <p>${esc(ev.desc || '山道转弯处，异事忽至。')}</p>
      <div class="title-actions">${choices}</div>
    </div></div>`;
  }
  if (modal.type === 'notice') {
    return `<div class="modal"><div class="modal-box">
      <h2>${esc(modal.title)}</h2><p>${esc(modal.body)}</p>
      <button class="btn btn-primary" data-action="close-modal">好</button>
    </div></div>`;
  }
  if (modal.type === 'codex') {
    const b = modal.beast;
    const seen = save.seen.includes(b.id);
    return `<div class="modal"><div class="modal-box codex-detail">
      ${cardHTML(seen ? b : { ...b, name: '未遇异兽', pinyin: 'Unknown', skill: '', rarity: '' }, { unseen: !seen })}
      <h2>${seen ? esc(b.name) : '未遇异兽'} · ${esc(b.element)}${b.rarity ? ' · ' + esc(b.rarity) : ''}</h2>
      ${seen ? `<p>${esc(b.desc || '暂无记述。')}</p>
      ${b.quote ? `<blockquote>${esc(b.quote)}</blockquote>` : ''}
      <p class="codex-source">出处：${esc(b.source)} · 牌力 ${b.power}</p>`
      : '<p>尚未在斗牌中遇见它。登岳斗牌，或可相逢。</p>'}
      <button class="btn btn-primary" data-action="close-modal">合上图鉴</button>
    </div></div>`;
  }
  return '';
}

function rerender() {
  if (screen === 'title') renderTitle();
  else if (screen === 'map') renderMap();
  else if (screen === 'battle' && battle) renderBattle();
  else if (screen === 'result') renderResult();
  else if (screen === 'codex') renderCodex();
  else renderTitle();
}

// ---- 事件绑定 ----
function handleAction(action, el) {
  const idx = Number(el.dataset.index);
  switch (action) {
    case 'goto-title': modal = null; renderTitle(); break;
    case 'goto-map': modal = null; battle = null; renderMap(); break;
    case 'goto-codex': modal = null; renderCodex(); break;
    case 'help': modal = { type: 'help' }; rerender(); break;
    case 'close-modal': modal = null; rerender(); break;
    case 'reset':
      save = defaultSave(); persist(); modal = null; battle = null; renderTitle();
      break;
    case 'start-battle': modal = null; startBattle(idx); break;
    case 'flee': battle = null; renderMap(); break;
    case 'pick-card':
      if (battle && battle.phase === 'pick' && battle.hand[idx]) {
        battle.selected = idx;
        battle.phase = 'seal';
        renderBattle();
      }
      break;
    case 'seal':
      if (battle && battle.phase === 'seal') resolveTurn(el.dataset.el);
      break;
    case 'take-talisman':
      if (modal && modal.type === 'talisman') applyTalisman(modal.talisman);
      break;
    case 'event-choice':
      if (modal && modal.type === 'event') applyEventChoice(modal.event, idx);
      break;
    case 'codex-filter': codexFilter = el.dataset.filter; renderCodex(); break;
    case 'codex-detail': {
      const beast = beasts.find((b) => String(b.id) === String(el.dataset.id));
      if (beast) { modal = { type: 'codex', beast }; rerender(); }
      break;
    }
    default: break;
  }
}
function bind() {
  const root = app();
  if (!root || root.dataset.bound) return;
  root.dataset.bound = '1';
  root.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-action]');
    if (el) handleAction(el.dataset.action, el);
  });
  root.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      const el = ev.target.closest && ev.target.closest('[data-action]');
      if (el && el.tagName !== 'BUTTON') { ev.preventDefault(); handleAction(el.dataset.action, el); }
    }
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      if (modal) { modal = null; rerender(); }
      else if (screen === 'battle') { battle = null; renderMap(); }
      else if (screen !== 'title') renderTitle();
      return;
    }
    if (modal || screen !== 'battle' || !battle) return;
    const n = Number(ev.key);
    if (!Number.isInteger(n) || n < 1 || n > 5) return;
    if (battle.phase === 'pick' && battle.hand[n - 1]) {
      battle.selected = n - 1;
      battle.phase = 'seal';
      renderBattle();
    } else if (battle.phase === 'seal') {
      resolveTurn(ELEMENTS[n - 1]);
    }
  });
}

// ---- 截图 / 演示布景（?shot=...，不写存档） ----
function stageShot(kind) {
  const byName = (name) => beasts.find((b) => b.name === name) || beasts[0];
  save = {
    ...defaultSave(), coins: 268, fame: 172, wins: 9, losses: 2,
    cleared: [0, 1, 2, 3, 4, 5, 6, 7],
    seen: beasts.slice(0, 38).map((b) => b.id),
    talismans: [0, 1],
  };
  if (kind === 'codex') return renderCodex();
  if (kind === 'map') {
    save = { ...save, cleared: [0, 1, 2, 3, 4], wins: 5 };
    return renderMap();
  }
  if (kind === 'victory') {
    lastResult = {
      won: true, node: NODES[26], opp: NODES[26].opponent,
      coins: NODES[26].opponent.reward, fame: NODES[26].opponent.fame,
      promoted: '镇岳使 Peak Warden', turns: 6,
    };
    return renderResult();
  }
  if (kind === 'duel') {
    // A real mid-duel frame: five elements in hand, a Fire beast played,
    // Wood seal last so the next Fire seal chains at x2, seal row open.
    save = {
      ...save, coins: 512, fame: 486, wins: 31, losses: 4,
      cleared: NODES.slice(0, 44).map((n) => n.idx),
      seen: beasts.slice(0, 64).map((b) => b.id),
    };
    const node = NODES[44];
    battle = {
      node, opp: node.opponent, deck: shuffle(beasts),
      hand: [byName('白虎'), byName('青龙'), byName('玄武'), byName('朱雀'), byName('麒麟')],
      playerHp: 86, playerMax: 120,
      enemyHp: 19, enemyMax: node.opponent.hp,
      enemyCard: byName('毕方'),
      selected: 3, phase: 'seal', lastSeal: '木', chain: 2, turn: 4,
      powerBuff: 2,
      log: [
        '青龙（木 Wood·11）落木印 Seal，相生连环 Chain 2 重，倍率 x2，对 毕方 造成 17 伤害 DMG。',
        '毕方 反扑，造成 5 伤害。',
        '朱雀 已出战——再落火印，相生连环 Chain 升至 x3。',
      ],
    };
    return renderBattle();
  }
  return renderTitle();
}

export function init() {
  if (SHOT) stageShot(SHOT);
  else renderTitle();
}
init();
