(function () {
  "use strict";

  const SIZE = 5;
  const HEROES = {
    ranger: { name: "游侠", hp: 4, damage: 1, range: 3, projectile: "arrow", gear: "长弓", detail: "沿直线射击，射程 3 格", upgrade: "pierce" },
    warrior: { name: "战士", hp: 4, damage: 2, range: 1, gear: "长剑", detail: "近身攻击，造成 2 点伤害", upgrade: "cleave" },
    shield: { name: "盾兵", hp: 6, damage: 1, range: 1, gear: "塔盾", detail: "拥有 6 点生命，适合站在前方", upgrade: "shove" },
    mage: { name: "法师", hp: 2, damage: 1, range: 3, diagonal: true, projectile: "fireball", gear: "法杖", detail: "2 格血，横竖斜打 3 格", upgrade: "splash" },
  };
  const MONSTERS = {
    claw: { name: "爪怪", hp: 2, damage: 1, range: 1, verb: "抓击", detail: "会主动靠近小队，抓击相邻的队员。" },
    horn: { name: "角兽", hp: 2, damage: 1, range: 3, verb: "突刺", detail: "沿横竖方向突刺，同一条线上可能同时伤到两人。" },
    chief: { name: "荒原领主", hp: 5, damage: 2, range: 3, verb: "重劈", detail: "沿横竖方向重劈，红格内的队员都会受伤。" },
    guard: { name: "石卫", hp: 3, damage: 1, range: 1, verb: "砸击", shield: true },
    warden: {
      name: "石面督军", hp: 6, damage: 1, range: 1, verb: "盾砸", shield: true,
      detail: "隔轮预告三格冲锋，造成 2 点伤害。冲锋落空后，下一轮放下盾。",
    },
    king: {
      name: "烬王", hp: 8, damage: 1, verb: "火线",
      detail: "半血后，从下一轮起每回合画两条火线，交叉格受到 2 点伤害。",
    },
  };
  const CHAPTERS = [
    { name: "永暮密林", stages: [
      { name: "风蚀前哨", enemies: [["claw", 1, 1], ["horn", 3, 1]], walls: [[2, 1], [0, 3]], starts: [[1, 3], [3, 4]] },
      { name: "石牙隘口", enemies: [["claw", 0, 1], ["claw", 3, 0], ["horn", 2, 1]], walls: [[1, 1], [3, 2], [4, 3]], starts: [[1, 3], [2, 4]] },
      { name: "荒原王座", enemies: [["chief", 2, 0], ["claw", 0, 1]], walls: [[1, 1], [3, 1], [3, 3]], starts: [[0, 3], [2, 4]] },
    ] },
    { name: "葬城沙海", stages: [
      { name: "断墙驻地", enemies: [["guard", 2, 1], ["claw", 0, 2], ["horn", 4, 1]], walls: [[1, 1], [3, 2], [4, 3]], starts: [[1, 4], [3, 4]] },
      { name: "双岗长廊", enemies: [["guard", 3, 0], ["horn", 1, 1], ["claw", 4, 2]], walls: [[2, 1], [0, 2], [3, 3]], starts: [[1, 4], [4, 4]] },
      {
        name: "黑石关门", enemies: [["warden", 2, 1], ["guard", 0, 2]], walls: [[0, 1], [4, 2], [3, 3]], starts: [[2, 4], [4, 4]],
      },
    ] },
    { name: "灰烬王庭", stages: [
      { name: "焦石列阵", enemies: [["horn", 0, 1], ["guard", 2, 2], ["horn", 4, 1]], walls: [[1, 1], [3, 1], [0, 3]], starts: [[1, 4], [3, 4]] },
      {
        name: "余烬隘口", enemies: [["guard", 1, 1], ["horn", 3, 1], ["claw", 2, 0]], walls: [[0, 1], [2, 2], [4, 3]], starts: [[0, 4], [3, 4]],
        reinforcement: { round: 2, type: "claw", x: 4, y: 0 },
      },
      {
        name: "烬王之座", enemies: [["king", 2, 0], ["horn", 0, 1]], walls: [[0, 0], [4, 0], [2, 3]], starts: [[1, 4], [3, 4]],
      },
    ] },
  ];
  const STAGES = CHAPTERS.flatMap(({ stages }, chapter) => stages.map((stage, index) => ({
    ...stage, chapter, code: `${chapter + 1}-${index + 1}`, chapterEnd: index === stages.length - 1,
  })));
  const UPGRADES = {
    shove: { icon: "shield", name: "盾击推移", detail: "盾兵攻击后把目标推开一格。被推开的敌人取消本轮预告动作。" },
    pierce: { icon: "ranger", name: "贯穿箭", detail: "游侠射击时，也对目标身后一格的敌人造成 1 点伤害。" },
    cleave: { icon: "warrior", name: "横扫", detail: "战士攻击时，也对自己身旁的其他敌人造成 1 点伤害。" },
    splash: { icon: "mage", name: "溅火", detail: "火球也对目标上下左右相邻的其他敌人造成 1 点伤害。" },
    peek: { icon: "card", tier: 1, name: "看牌", detail: "每场一次，要牌阶段可以查看下一张牌。" },
    wall: { icon: "shield", name: "撞墙", detail: "盾兵把敌人推向路障或棋盘边缘时，额外造成 1 点伤害。" },
    follow: { icon: "pair", name: "跟进", detail: "队友攻击本轮被盾兵推开的目标时，额外造成 1 点伤害。" },
    focus: { icon: "pair", name: "夹击", detail: "攻击本轮已被另一名队友击中的目标时，额外造成 1 点伤害。" },
    pierceDeep: { icon: "ranger", name: "重箭", detail: "贯穿箭对第二个目标造成 2 点伤害。" },
    cleaveDeep: { icon: "warrior", name: "重扫", detail: "横扫对身旁的额外目标造成 2 点伤害。" },
    secondPeek: { icon: "card", tier: 2, name: "深谋", detail: "每场可以看牌两次。" },
    doubleReveal: { icon: "card", tier: 3, name: "连看", detail: "每次看牌按顺序看到接下来两张。" },
    refundPeek: { icon: "card", tier: 3, name: "留一手", detail: "看完牌后直接停牌，返还本次看牌机会。每场最多返还一次。" },
    light: { icon: "card", tier: 1, name: "轻装", detail: "每场一次。16 点或以下停牌后，花一次行动走最多两格，可穿过队友，落脚格须为空格。" },
    switchPlaces: { icon: "card", tier: 2, name: "换位", detail: "发动轻装时，可让上下左右相邻的两名队员交换站位。" },
    longSwitch: { icon: "card", tier: 3, name: "隔格换位", detail: "同一行或列、中间隔着一个空格的两名队员也可换位。" },
    secondLight: { icon: "card", tier: 3, name: "再用一次", detail: "每场可以发动轻装两次。" },
    flank: { icon: "card", tier: 2, name: "绕背", detail: "发动轻装时，可穿过一名相邻敌人，落在它正后方的空格，再攻击它一次。" },
    sideFlank: { icon: "card", tier: 3, name: "侧袭", detail: "绕背时也可落在敌人左右侧面的空格，再从那里攻击。" },
    heavyFlank: { icon: "card", tier: 3, name: "重击", detail: "绕背后的攻击对主目标额外造成 1 点伤害。" },
    pair: { icon: "card", name: "对子", detail: "用两张同点数的牌停牌时，本轮第一次攻击的主目标多受 1 点伤害。" },
    swap: { icon: "card", tier: 2, name: "换牌", detail: "每场一次，只有起手两张时，可以弃一张，再从牌堆顶补一张。也可以盲换。" },
    secondSwap: { icon: "card", tier: 3, name: "再换一次", detail: "每场增加一次换牌机会。" },
    chooseSwap: { icon: "card", tier: 3, name: "二选一换牌", detail: "换牌时不限手牌张数。选一张手牌，再看牌堆顶两张。可选一张换入，也可放弃，两者都耗用次数。" },
    reserveLight: { icon: "card", supply: "light", name: "轻装补给", detail: "下一场可以额外使用一次轻装。" },
    reservePeek: { icon: "card", supply: "peek", name: "看牌补给", detail: "下一场可以额外看牌一次。" },
    reserveSwap: { icon: "card", supply: "swap", name: "换牌补给", detail: "下一场可以额外换牌一次。" },
    ...Object.fromEntries(Object.entries(HEROES).map(([role, hero]) => [`reserve-${role}`, {
      icon: role, supply: role, name: `${hero.name}整备`, detail: `下一场${hero.name}的第一次攻击伤害 +1。`,
    }])),
  };
  const TABLE_ROOTS = ["light", "peek"];
  const TABLE_BRANCHES = {
    light: ["switchPlaces", "flank"],
    switchPlaces: ["longSwitch", "secondLight"],
    flank: ["sideFlank", "heavyFlank"],
    peek: ["secondPeek", "swap"],
    secondPeek: ["doubleReveal", "refundPeek"],
    swap: ["secondSwap", "chooseSwap"],
  };

  const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const diagonalDirections = [...directions, [-1, -1], [1, -1], [1, 1], [-1, 1]];
  const fireDirections = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const shieldDirections = [{ x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }];
  const key = (x, y) => y * SIZE + x;
  const inside = (x, y) => x >= 0 && x < SIZE && y >= 0 && y < SIZE;
  const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const living = (units) => units.filter((unit) => unit.hp > 0);
  const position = ({ x, y }) => ({ x, y });
  const positionName = (x, y) => `${"ABCDE"[x]}${y + 1}`;
  const blocked = (state, x, y) => !inside(x, y) || state.walls.has(key(x, y));
  const occupant = (state, x, y) => [...state.heroes, ...state.enemies].find((unit) => unit.hp > 0 && unit.x === x && unit.y === y);
  const has = (state, upgrade) => state.upgrades.includes(upgrade);

  function shuffle(deck, random) {
    for (let i = deck.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  function makeDeck(random) {
    const deck = [];
    for (const suit of ["♠", "♥", "♣", "♦"]) {
      for (let rank = 1; rank <= 13; rank += 1) deck.push({ rank, suit });
    }
    return shuffle(deck, random);
  }

  const cardPoints = (card) => Math.min(card.rank, 10);

  function handValue(hand) {
    const low = hand.reduce((total, card) => total + cardPoints(card), 0);
    const soft = low <= 11 && hand.some((card) => card.rank === 1);
    return { total: low + (soft ? 10 : 0), soft };
  }

  function actionsFor(total) {
    if (total > 21) return 0;
    if (total === 21) return 3;
    return total >= 17 ? 2 : 1;
  }

  function viewActionChances(state) {
    if (state.phase !== "draw" || state.swapOffer || state.chancePreview !== "ready") return false;
    state.chancePreview = "visible";
    return true;
  }

  function hideActionChances(state) {
    if (state.chancePreview === "visible") state.chancePreview = "spent";
  }

  function nextActionChances(state) {
    if (state.phase !== "draw" || state.swapOffer || state.chancePreview !== "visible") return null;
    const pile = state.deck.length ? state.deck : state.discard;
    const candidates = state.revealed.length ? state.revealed.slice(0, 1) : pile;
    const counts = [0, 0, 0];
    for (const card of candidates) {
      const actions = actionsFor(handValue([...state.hand, card]).total);
      if (actions > 0) counts[actions - 1] += 1;
    }
    return { counts, total: candidates.length };
  }

  function lightReady(state) {
    return state.phase === "act" && state.actions > 0 && state.lightUses > 0 && handValue(state.hand).total <= 16;
  }

  function pairReady(state) {
    return has(state, "pair") && state.hand.length === 2 && cardPoints(state.hand[0]) === cardPoints(state.hand[1]);
  }

  function rankName(rank) {
    return ({ 1: "A", 11: "J", 12: "Q", 13: "K" })[rank] ?? String(rank);
  }

  function log(state, message) {
    state.history.unshift(message);
    state.history.length = Math.min(state.history.length, 20);
  }

  function createRun(roles, random = Math.random) {
    const state = {
      heroes: roles.map((role) => ({ id: role, type: role, hp: HEROES[role].hp, x: 0, y: 0 })),
      random, stage: 0, upgrades: [], rewardChoices: [], history: [],
    };
    startStage(state);
    return state;
  }

  function rollShieldDirections(state) {
    for (const enemy of living(state.enemies)) {
      if (MONSTERS[enemy.type].shield) {
        enemy.facing = shieldDirections[Math.floor(state.random() * shieldDirections.length)];
      }
    }
  }

  function startStage(state) {
    const stage = STAGES[state.stage];
    const mirror = state.random() < 0.5;
    const column = (x) => mirror ? SIZE - 1 - x : x;
    state.enemies = stage.enemies.map(([type, x, y], i) => ({
      id: `enemy-${i}`, type, x: column(x), y, hp: MONSTERS[type].hp,
    }));
    rollShieldDirections(state);
    state.reinforcement = stage.reinforcement ? { ...stage.reinforcement, x: column(stage.reinforcement.x) } : null;
    state.walls = new Set(stage.walls.map(([x, y]) => key(column(x), y)));
    state.heroes.forEach((hero, i) => {
      const [x, y] = stage.starts[i];
      hero.x = column(x);
      hero.y = y;
      if (state.stage > 0) hero.hp = Math.min(HEROES[hero.type].hp, hero.hp + 2);
    });
    state.phase = "deploy";
    state.deck = [];
    state.discard = [];
    state.hand = [];
    state.intents = [];
    state.rewardChoices = [];
    state.round = 0;
    state.actions = 0;
    state.awarded = 0;
    state.outcome = "";
    state.effects = [];
    state.pairBonus = false;
    state.revealed = [];
    state.peekedSinceDraw = false;
    state.swapOffer = null;
    state.chancePreview = "ready";
    state.activeSupply = state.nextSupply;
    state.nextSupply = null;
    const supply = UPGRADES[state.activeSupply]?.supply;
    state.supplyAttacker = HEROES[supply] ? supply : null;
    state.lightUses = Number(has(state, "light")) + Number(has(state, "secondLight")) + Number(supply === "light");
    state.peekUses = Number(has(state, "peek")) + Number(has(state, "secondPeek")) + Number(supply === "peek");
    state.peekRefund = has(state, "refundPeek");
    state.swapUses = Number(has(state, "swap")) + Number(has(state, "secondSwap")) + Number(supply === "swap");
    log(state, `抵达 ${stage.code} ${stage.name}。`);
  }

  function canDeploy(state, x, y) {
    return state.phase === "deploy" && y >= SIZE - 2 && !blocked(state, x, y) && !occupant(state, x, y);
  }

  function deploy(state, heroId, x, y) {
    const hero = state.heroes.find(({ id, hp }) => id === heroId && hp > 0);
    if (!hero || !canDeploy(state, x, y)) return false;
    hero.x = x;
    hero.y = y;
    return true;
  }

  function beginBattle(state) {
    if (state.phase !== "deploy") return false;
    state.deck = makeDeck(state.random);
    startRound(state);
    return true;
  }

  function ray(state, from, to, length, diagonal = false) {
    const horizontal = to.x - from.x;
    const vertical = to.y - from.y;
    if (horizontal && vertical && (!diagonal || Math.abs(horizontal) !== Math.abs(vertical))) return [];
    const dx = Math.sign(horizontal);
    const dy = Math.sign(vertical);
    const path = [];
    for (let step = 1; step <= length; step += 1) {
      const x = from.x + dx * step;
      const y = from.y + dy * step;
      if (blocked(state, x, y)) break;
      path.push({ x, y });
    }
    return path;
  }

  function nextStep(state, enemy, heroes, reserved) {
    const queue = [{ x: enemy.x, y: enemy.y, first: null }];
    const seen = new Set([key(enemy.x, enemy.y)]);
    for (let i = 0; i < queue.length; i += 1) {
      const point = queue[i];
      if (point.first && heroes.some((hero) => distance(point, hero) === 1)) return point.first;
      for (const [dx, dy] of directions) {
        const x = point.x + dx;
        const y = point.y + dy;
        const id = key(x, y);
        if (blocked(state, x, y) || seen.has(id) || occupant(state, x, y) || reserved.has(id)) continue;
        seen.add(id);
        queue.push({ x, y, first: point.first ?? { x, y } });
      }
    }
    return null;
  }

  function attackIntent(enemy, cells, damage, verb, style) {
    return { id: enemy.id, kind: "attack", cells, damage, verb, style };
  }

  function facingToward(from, to) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    return Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
  }

  function fireLine(origin, [dx, dy]) {
    const cells = [];
    for (let offset = 1 - SIZE; offset < SIZE; offset += 1) {
      const x = origin.x + offset * dx;
      const y = origin.y + offset * dy;
      if (inside(x, y)) cells.push({ x, y });
    }
    return cells;
  }

  function planFireLines(state, enemy, heroes) {
    const direction = (state.round - 1) % fireDirections.length;
    const first = (state.round - 1) % heroes.length;
    const lines = [fireLine(heroes[first], fireDirections[direction])];
    if (enemy.hp <= MONSTERS.king.hp / 2) {
      const center = lines[0][Math.floor(lines[0].length / 2)];
      const crossing = (direction + 2) % fireDirections.length;
      lines.push(fireLine(center, fireDirections[crossing]));
    }
    return lines.map((cells) => attackIntent(enemy, cells, MONSTERS.king.damage, MONSTERS.king.verb, "fire"));
  }

  function planEnemy(state, enemy, heroes, reserved) {
    if (enemy.type === "king") return planFireLines(state, enemy, heroes);
    const monster = MONSTERS[enemy.type];
    const targets = heroes.slice().sort((a, b) => distance(enemy, a) - distance(enemy, b));
    if (enemy.type === "warden" && state.round % 2 === 1) {
      const chargeDirection = facingToward(enemy, targets[0]);
      const ahead = { x: enemy.x + chargeDirection.x, y: enemy.y + chargeDirection.y };
      const cells = ray(state, enemy, ahead, 3);
      if (cells.length) return [attackIntent(enemy, cells, 2, "冲锋", "charge")];
    }
    for (const target of targets) {
      const cells = ray(state, enemy, target, monster.range);
      if (cells.some((cell) => distance(cell, target) === 0)) return [attackIntent(enemy, cells, monster.damage, monster.verb)];
    }
    const step = nextStep(state, enemy, heroes, reserved);
    if (!step) return [];
    reserved.add(key(step.x, step.y));
    return [{ id: enemy.id, kind: "move", cells: [step] }];
  }

  function planEnemies(state) {
    const heroes = living(state.heroes);
    const reinforcement = state.reinforcement?.round === state.round ? state.reinforcement : null;
    const reserved = new Set(reinforcement ? [key(reinforcement.x, reinforcement.y)] : []);
    const intents = living(state.enemies).flatMap((enemy) => planEnemy(state, enemy, heroes, reserved));
    if (reinforcement) intents.push({ kind: "spawn", type: reinforcement.type, cells: [position(reinforcement)] });
    return intents;
  }

  function ensureDeck(state, minimum = 1) {
    if (state.deck.length >= minimum || !state.discard.length) return;
    state.deck = [...shuffle(state.discard.splice(0), state.random), ...state.deck];
  }

  function takeTopCard(state) {
    ensureDeck(state);
    state.revealed.shift();
    state.peekedSinceDraw = false;
    hideActionChances(state);
    return state.deck.pop();
  }

  function startRound(state) {
    state.discard.push(...state.hand);
    state.hand = [];
    state.round += 1;
    if (state.round > 1) rollShieldDirections(state);
    state.phase = "draw";
    state.actions = 0;
    state.awarded = 0;
    state.outcome = "";
    state.revealed = [];
    state.pairBonus = false;
    state.enemies.forEach((enemy) => {
      enemy.hitBy = new Set();
      enemy.pushed = false;
    });
    state.intents = planEnemies(state);
    state.hand.push(takeTopCard(state), takeTopCard(state));
    if (handValue(state.hand).total === 21) stand(state);
  }

  function hit(state) {
    if (state.phase !== "draw" || state.swapOffer) return false;
    state.hand.push(takeTopCard(state));
    settleDraw(state);
    return true;
  }

  function settleDraw(state) {
    const { total } = handValue(state.hand);
    if (total > 21) {
      state.phase = "enemy";
      state.outcome = "bust";
      log(state, `${total} 点爆牌。敌人开始行动。`);
    } else if (total === 21) {
      stand(state);
    }
  }

  function stand(state) {
    if (state.phase !== "draw" || state.swapOffer) return false;
    const { total } = handValue(state.hand);
    if (state.peekRefund && state.peekedSinceDraw) {
      state.peekUses += 1;
      state.peekRefund = false;
      log(state, "留一手返还了一次看牌机会。");
    }
    state.awarded = actionsFor(total);
    state.actions = state.awarded;
    state.pairBonus = pairReady(state);
    hideActionChances(state);
    state.phase = "act";
    state.outcome = "stand";
    log(state, `${total} 点停牌，获得 ${state.actions} 次行动。`);
    return true;
  }

  function peek(state) {
    if (state.phase !== "draw" || state.swapOffer || !state.peekUses || state.revealed.length) return false;
    const count = has(state, "doubleReveal") ? 2 : 1;
    ensureDeck(state, count);
    state.revealed = state.deck.slice(-count).reverse();
    state.peekUses -= 1;
    state.peekedSinceDraw = true;
    return true;
  }

  function canSwap(state) {
    return state.phase === "draw" && !state.swapOffer && state.swapUses > 0
      && (state.hand.length === 2 || has(state, "chooseSwap"));
  }

  function swapCard(state, index) {
    if (!canSwap(state) || !Number.isInteger(index) || !state.hand[index]) return false;
    state.swapUses -= 1;
    if (has(state, "chooseSwap")) {
      ensureDeck(state, 2);
      state.swapOffer = { index, cards: state.deck.slice(-2).reverse() };
      return true;
    }
    const replacement = takeTopCard(state);
    state.discard.push(state.hand[index]);
    state.hand[index] = replacement;
    log(state, "换掉了一张起手牌。");
    settleDraw(state);
    return true;
  }

  function resolveSwap(state, choice) {
    const offer = state.swapOffer;
    if (state.phase !== "draw" || !offer || (choice !== null && (!Number.isInteger(choice) || !offer.cards[choice]))) return false;
    state.swapOffer = null;
    if (choice === null) {
      state.revealed = offer.cards;
      log(state, "放弃换牌，保留原手牌。");
      return true;
    }
    const candidates = offer.cards.map(() => takeTopCard(state));
    state.discard.push(state.hand[offer.index], ...candidates.filter((_, index) => index !== choice));
    state.hand[offer.index] = candidates[choice];
    log(state, "选了一张牌换入手牌。");
    settleDraw(state);
    return true;
  }

  function openNeighbors(state, point) {
    return directions.map(([dx, dy]) => ({ x: point.x + dx, y: point.y + dy }))
      .filter(({ x, y }) => !blocked(state, x, y) && !occupant(state, x, y));
  }

  function targetsFor(state, hero) {
    if (state.phase !== "act" || !hero || hero.hp <= 0) return { moves: [], attacks: [] };
    const moves = openNeighbors(state, hero);
    const { range, diagonal } = HEROES[hero.type];
    const attackDirections = diagonal ? diagonalDirections : directions;
    const attacks = attackDirections.flatMap(([dx, dy]) => {
      const path = ray(state, hero, { x: hero.x + dx, y: hero.y + dy }, range, diagonal);
      const target = path.map(({ x, y }) => occupant(state, x, y)).find(Boolean);
      return state.enemies.includes(target) ? [target] : [];
    });
    return { moves, attacks };
  }

  function lightOptions(state, hero) {
    const moves = [];
    const swaps = [];
    const flanks = [];
    if (!hero?.hp || !lightReady(state)) return { moves, swaps, flanks };
    const canSwitch = has(state, "switchPlaces");
    const longSwitch = has(state, "longSwitch");
    const canFlank = has(state, "flank");
    const sideFlank = has(state, "sideFlank");
    const visited = new Set();
    for (const [dx, dy] of directions) {
      const step = { x: hero.x + dx, y: hero.y + dy };
      if (blocked(state, step.x, step.y)) continue;
      const unit = occupant(state, step.x, step.y);
      const ally = state.heroes.includes(unit);
      if (!unit || ally) {
        const reachable = openNeighbors(state, step);
        if (!unit) reachable.push(step);
        for (const point of reachable) {
          const index = key(point.x, point.y);
          if (visited.has(index)) continue;
          visited.add(index);
          moves.push(point);
        }
        if (canSwitch && ally) swaps.push(unit);
        if (longSwitch && !unit) {
          const farther = occupant(state, hero.x + 2 * dx, hero.y + 2 * dy);
          if (state.heroes.includes(farther)) swaps.push(farther);
        }
      } else if (canFlank) {
        const landing = openNeighbors(state, unit).filter((point) =>
          sideFlank || (point.x === step.x + dx && point.y === step.y + dy));
        if (landing.length) flanks.push({ enemy: unit, landing });
      }
    }
    return { moves, swaps, flanks };
  }

  function attackEffect(state, source, target, projectile, ally) {
    const effect = { from: position(source), to: position(target), projectile, ally, hits: [] };
    state.effects.push(effect);
    return effect;
  }

  function shieldFacing(state, enemy) {
    return MONSTERS[enemy.type]?.shield && enemy.exposedRound !== state.round ? enemy.facing : null;
  }

  function damageEnemy(state, enemy, amount, hero, effect) {
    const facing = shieldFacing(state, enemy);
    if (facing && facing.x === Math.sign(hero.x - enemy.x) && facing.y === Math.sign(hero.y - enemy.y)) {
      amount -= 1;
    }
    if (amount <= 0) {
      log(state, `${MONSTERS[enemy.type].name}挡下了正面攻击。`);
      return;
    }
    effect.hits.push(position(enemy));
    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.hitBy.add(hero.id);
    log(state, enemy.hp ? `${MONSTERS[enemy.type].name}受到 ${amount} 点伤害。` : `${HEROES[hero.type].name}击倒${MONSTERS[enemy.type].name}。`);
  }

  function attack(state, hero, enemy, bonus = 0) {
    const effect = attackEffect(state, hero, enemy, HEROES[hero.type].projectile ?? null, true);
    const dx = Math.sign(enemy.x - hero.x);
    const dy = Math.sign(enemy.y - hero.y);
    const x = enemy.x + dx;
    const y = enemy.y + dy;
    let damage = HEROES[hero.type].damage + bonus;
    if (state.supplyAttacker === hero.type) {
      damage += 1;
      state.supplyAttacker = null;
    }
    if (state.pairBonus) {
      damage += 1;
      state.pairBonus = false;
    }
    if (has(state, "focus") && [...enemy.hitBy].some((id) => id !== hero.id)) damage += 1;
    if (has(state, "follow") && hero.type !== "shield" && enemy.pushed) damage += 1;
    if (hero.type === "shield" && has(state, "wall") && blocked(state, x, y)) damage += 1;
    damageEnemy(state, enemy, damage, hero, effect);

    if (hero.type === "shield" && has(state, "shove") && enemy.hp > 0 && !blocked(state, x, y) && !occupant(state, x, y)) {
      enemy.x = x;
      enemy.y = y;
      enemy.pushed = true;
      state.intents = state.intents.filter((intent) => intent.id !== enemy.id || intent.style === "fire");
      const interruption = enemy.type === "king" ? "" : "，打断了它的动作";
      log(state, `盾兵击退${MONSTERS[enemy.type].name}${interruption}。`);
    }
    if (hero.type === "ranger" && has(state, "pierce")) {
      const extra = living(state.enemies).find((unit) => unit.x === x && unit.y === y);
      if (extra) {
        effect.to = position(extra);
        damageEnemy(state, extra, has(state, "pierceDeep") ? 2 : 1, hero, effect);
      }
    }
    if (hero.type === "warrior" && has(state, "cleave")) {
      for (const extra of living(state.enemies)) {
        if (extra !== enemy && distance(hero, extra) === 1) damageEnemy(state, extra, has(state, "cleaveDeep") ? 2 : 1, hero, effect);
      }
    }
    if (hero.type === "mage" && has(state, "splash")) {
      for (const extra of living(state.enemies)) {
        if (distance(enemy, extra) === 1) damageEnemy(state, extra, 1, hero, effect);
      }
    }
  }

  function rewardChoices(state) {
    const roles = state.heroes.map((hero) => HEROES[hero.type].upgrade);
    const followUps = {
      shove: ["wall", "follow"],
      pierce: ["pierceDeep", "focus"],
      cleave: ["cleaveDeep", "focus"],
      splash: [...roles.filter((id) => id !== "splash"), "focus"],
    };
    const lastRole = state.upgrades.filter((id) => UPGRADES[id].icon !== "card").at(-1);
    const preferred = followUps[lastRole] ?? roles;
    const unlocked = state.upgrades.flatMap((id) => followUps[id] ?? []);
    const squad = [...new Set([...preferred, ...roles, ...unlocked])]
      .filter((id) => !has(state, id));
    const supplies = state.heroes.map((hero) => `reserve-${hero.type}`);
    const table = [...new Set([...TABLE_ROOTS, ...state.upgrades.flatMap((id) => TABLE_BRANCHES[id] ?? [])])]
      .filter((id) => !has(state, id));
    if (table.length > 2) shuffle(table, state.random);
    if (table.length < 2) {
      const supply = has(state, "light") ? "reserveLight" : "reservePeek";
      table.push(...["pair", supply, "reserveSwap"].filter((id) => !has(state, id)));
    }
    return [...[...squad, ...supplies].slice(0, 2), ...table.slice(0, 2)];
  }

  function finishBattle(state) {
    const stage = STAGES[state.stage];
    state.actions = 0;
    state.intents = [];
    state.reinforcement = null;
    state.swapOffer = null;
    state.phase = state.stage === STAGES.length - 1 ? "won" : "reward";
    state.rewardChoices = state.phase === "reward" ? rewardChoices(state) : [];
    log(state, `攻下 ${stage.code} ${stage.name}。`);
  }

  function canClearEnemies(state) {
    return ["deploy", "draw", "act", "enemy", "between"].includes(state.phase)
      && state.enemies.some((enemy) => enemy.hp > 0);
  }

  function clearEnemies(state) {
    if (!canClearEnemies(state)) return false;
    for (const enemy of state.enemies) enemy.hp = 0;
    state.effects = [];
    log(state, "开发者清除了本关所有敌人。");
    finishBattle(state);
    return true;
  }

  function act(state, heroId, x, y) {
    const hero = state.heroes.find(({ id }) => id === heroId);
    const { moves, attacks } = targetsFor(state, hero);
    const victim = attacks.find((target) => target.x === x && target.y === y);
    if (victim) {
      state.effects = [];
      attack(state, hero, victim);
    } else if (moves.some((cell) => cell.x === x && cell.y === y)) {
      state.effects = [];
      hero.x = x;
      hero.y = y;
      log(state, `${HEROES[hero.type].name}移动到 ${positionName(x, y)}。`);
    } else {
      return false;
    }
    spendAction(state);
    return true;
  }

  function actLight(state, heroId, x, y, enemyId) {
    const hero = state.heroes.find(({ id }) => id === heroId);
    const { moves, swaps, flanks } = lightOptions(state, hero);
    const matches = (point) => point.x === x && point.y === y;
    const flank = flanks.find(({ enemy, landing }) => enemy.id === enemyId && landing.some(matches));
    const ally = swaps.find(matches);
    if (enemyId ? !flank : !ally && !moves.some(matches)) return false;
    state.effects = [];
    state.lightUses -= 1;
    if (ally) {
      Object.assign(ally, position(hero));
      log(state, `${HEROES[hero.type].name}与${HEROES[ally.type].name}交换了站位。`);
    } else {
      log(state, `${HEROES[hero.type].name}发动轻装，移动到 ${positionName(x, y)}。`);
    }
    Object.assign(hero, { x, y });
    if (flank) attack(state, hero, flank.enemy, Number(has(state, "heavyFlank")));
    spendAction(state);
    return true;
  }

  function spendAction(state) {
    state.actions -= 1;
    if (!living(state.enemies).length) {
      finishBattle(state);
    } else if (state.actions === 0) {
      state.phase = "enemy";
    }
  }

  function endTurn(state) {
    if (state.phase !== "act") return false;
    state.actions = 0;
    state.phase = "enemy";
    return true;
  }

  function resolveReinforcement(state, intent) {
    const [cell] = intent.cells;
    const monster = MONSTERS[intent.type];
    state.reinforcement = null;
    if (occupant(state, cell.x, cell.y)) {
      log(state, `${positionName(cell.x, cell.y)} 被占据，援兵没能入场。`);
      return;
    }
    state.enemies.push({ id: "reinforcement", type: intent.type, ...cell, hp: monster.hp });
    log(state, `${monster.name}在 ${positionName(cell.x, cell.y)} 加入战斗。`);
  }

  function resolveEnemyAttack(state, enemy, intent) {
    const monster = MONSTERS[enemy.type];
    const targets = living(state.heroes).filter((hero) => intent.cells.some((cell) => distance(cell, hero) === 0));
    const target = targets.reduce((farthest, hero) =>
      distance(enemy, hero) > distance(enemy, farthest) ? hero : farthest, targets[0] ?? intent.cells.at(-1));
    const projectile = !intent.style && distance(enemy, target) > 1 ? "arrow" : null;
    const effect = attackEffect(state, enemy, target, projectile, false);
    if (intent.style === "fire") effect.fireCells = intent.cells;
    if (!targets.length) log(state, `${monster.name}的${intent.verb}落空了。`);
    for (const hero of targets) {
      effect.hits.push(position(hero));
      hero.hp = Math.max(0, hero.hp - intent.damage);
      const name = HEROES[hero.type].name;
      log(state, hero.hp ? `${monster.name}的${intent.verb}使${name}损失 ${intent.damage} 点生命。` : `${name}被${monster.name}击倒了。`);
    }
    if (intent.style === "charge") {
      for (const cell of intent.cells) {
        if (occupant(state, cell.x, cell.y)) break;
        enemy.x = cell.x;
        enemy.y = cell.y;
      }
      if (!targets.length) {
        enemy.exposedRound = state.round + 1;
        log(state, "石面督军冲锋落空，下一轮会放下盾。");
      }
    }
  }

  function resolveEnemies(state) {
    if (state.phase !== "enemy") return false;
    state.effects = [];
    for (const intent of state.intents) {
      if (intent.kind === "spawn") {
        resolveReinforcement(state, intent);
        continue;
      }
      const enemy = state.enemies.find(({ id }) => id === intent.id);
      if (!enemy.hp) continue;
      if (intent.kind === "move") {
        const [{ x, y }] = intent.cells;
        if (!occupant(state, x, y)) {
          enemy.x = x;
          enemy.y = y;
        }
      }
      if (intent.kind === "attack") resolveEnemyAttack(state, enemy, intent);
      if (!living(state.heroes).length) break;
    }
    state.phase = living(state.heroes).length ? "between" : "lost";
    return true;
  }

  function chooseUpgrade(state, id) {
    if (state.phase !== "reward" || !state.rewardChoices.includes(id)) return false;
    if (UPGRADES[id].supply) state.nextSupply = id;
    else state.upgrades.push(id);
    log(state, `获得升级「${UPGRADES[id].name}」。`);
    if (STAGES[state.stage].chapterEnd) {
      state.rewardChoices = [];
      state.phase = "chapterClear";
    } else {
      advanceStage(state);
    }
    return true;
  }

  function advanceStage(state) {
    state.stage += 1;
    startStage(state);
  }

  function continueChapter(state) {
    if (state.phase !== "chapterClear") return false;
    advanceStage(state);
    return true;
  }

  function revivalPosition(state, hero) {
    let nearest;
    let shortest = Infinity;
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        const point = { x, y };
        const steps = distance(hero, point);
        if (steps >= shortest || blocked(state, x, y) || occupant(state, x, y)) continue;
        nearest = point;
        shortest = steps;
      }
    }
    return nearest;
  }

  function restoreSquad(state) {
    let restored = false;
    for (const hero of state.heroes) {
      const max = HEROES[hero.type].hp;
      if (hero.hp >= max) continue;
      if (hero.hp === 0) {
        const point = revivalPosition(state, hero);
        if (!point) continue;
        Object.assign(hero, point);
      }
      hero.hp = max;
      restored = true;
    }
    if (restored) {
      log(state, "全队生命已回满。");
      if (state.phase === "lost") startRound(state);
    }
    return restored;
  }

  globalThis.SquadEngine = {
    SIZE, HEROES, MONSTERS, CHAPTERS, STAGES, UPGRADES, TABLE_BRANCHES, key, positionName, occupant, handValue, rankName, actionsFor,
    viewActionChances, nextActionChances, lightReady, lightOptions, actLight, pairReady, createRun, canDeploy, deploy, beginBattle, startRound, hit, stand, peek, canSwap, swapCard, resolveSwap,
    targetsFor, shieldFacing, act, endTurn, resolveEnemies, chooseUpgrade, continueChapter, restoreSquad, canClearEnemies, clearEnemies,
  };
}());
