(function () {
  "use strict";

  const SIZE = 6;
  const HEROES = {
    ranger: { name: "游侠", hp: 4, damage: 1, range: 3, projectile: "arrow", gear: "长弓", detail: "沿直线射击，射程 3 格", upgrade: "pierce" },
    warrior: { name: "战士", hp: 4, damage: 2, range: 1, impact: "slash", gear: "长剑", detail: "近身攻击，造成 2 点伤害" },
    shield: { name: "盾兵", hp: 6, damage: 1, range: 1, gear: "塔盾", detail: "拥有 6 点生命，适合站在前方", upgrade: "shove" },
    mage: { name: "法师", hp: 2, damage: 1, range: 3, diagonal: true, projectile: "fireball", impact: "fireburst", gear: "法杖", detail: "2 格血，横竖斜打 3 格" },
  };
  const MONSTERS = {
    claw: { name: "爪怪", hp: 2, damage: 1, range: 1, verb: "抓击", detail: "会主动靠近小队，抓击相邻的队员。" },
    horn: { name: "角兽", hp: 2, damage: 1, range: 3, verb: "突刺", detail: "沿横竖最多突刺三格，只命中迎面的第一名队员。其他怪物会挡住突刺。" },
    slant: { name: "斜刃客", hp: 2, damage: 1, range: 2, diagonalOnly: true, verb: "斜斩", detail: "只沿斜线出手，最多两格，遇到棋子就停。" },
    breaker: { name: "裂弦手", hp: 2, damage: 1, range: 3, projectile: "arrow", verb: "破甲箭", detail: "沿横竖最多射三格。箭能越过其他怪物，命中射线上的第一名队员。" },
    ashbow: { name: "灰弓手", hp: 2, damage: 2, range: 2, diagonalOnly: true, projectile: "arrow", verb: "灰羽箭", detail: "沿斜线最多射两格。箭能越过其他怪物，命中射线上的第一名队员。" },
    chief: { name: "荒原领主", hp: 5, damage: 2, range: 3, verb: "重劈", detail: "沿横竖最多重劈三格。前排队员可以替后排挡下这一击。" },
    guard: { name: "石卫", hp: 3, damage: 1, range: 1, verb: "砸击", shield: true },
    warden: {
      name: "石面督军", hp: 8, damage: 1, range: 1, verb: "盾砸", shield: true,
      detail: "奇数轮预告三格冲锋，半血后每轮可冲锋，伤害 2。冲空后下一轮放盾。从第 4 轮起，每个偶数轮再用弩阵横纵交替扫过整排，造成 2 点伤害。",
    },
    king: {
      name: "烬王", hp: 8, damage: 2, verb: "主火线",
      detail: "主火线造成 2 点伤害。从第 5 轮或半血后的下一轮起，再瞄准另一名队员放出 1 伤副火线。交叉格共 3 伤。",
    },
  };
  const CHAPTERS = [
    { name: "永暮密林", stages: [
      { name: "风蚀前哨", enemies: [["claw", 1, 1], ["horn", 4, 1], ["claw", 2, 2]], walls: [[2, 1], [0, 3]] },
      { name: "石牙隘口", enemies: [["claw", 0, 1], ["claw", 4, 0], ["horn", 2, 1], ["slant", 5, 2]], walls: [[1, 1], [4, 2], [5, 3]] },
      { name: "荒原王座", boss: "chief", enemies: [["chief", 2, 1], ["claw", 0, 1], ["horn", 1, 2], ["slant", 2, 3], ["breaker", 4, 3]], walls: [[1, 1], [4, 1], [4, 4]] },
    ] },
    { name: "葬城沙海", stages: [
      { name: "断墙驻地", enemies: [["guard", 2, 2], ["horn", 4, 1], ["slant", 0, 2], ["claw", 3, 3]], walls: [[1, 1], [4, 2], [5, 3]] },
      { name: "双岗长廊", enemies: [["guard", 3, 1], ["horn", 1, 1], ["horn", 5, 2], ["ashbow", 3, 2], ["claw", 0, 3]], walls: [[2, 1], [0, 2], [4, 3]] },
      { name: "黑石关门", boss: "warden", enemies: [["warden", 2, 2], ["guard", 1, 3], ["breaker", 4, 2], ["ashbow", 3, 3], ["claw", 0, 2]], walls: [[0, 1], [5, 3], [4, 3]],
        reinforcement: { round: 3, type: "slant", x: 5, y: 2 } },
    ] },
    { name: "灰烬王庭", stages: [
      { name: "焦石列阵", enemies: [["horn", 0, 1], ["guard", 2, 2], ["horn", 5, 1], ["ashbow", 3, 2], ["claw", 2, 0]], walls: [[1, 1], [4, 1], [0, 3]] },
      { name: "余烬隘口", enemies: [["guard", 1, 1], ["horn", 4, 1], ["claw", 2, 0], ["slant", 3, 2], ["ashbow", 1, 3]], walls: [[0, 1], [2, 2], [5, 3]],
        reinforcement: { round: 2, type: "claw", x: 5, y: 0 } },
      { name: "烬王之座", boss: "king", enemies: [["king", 2, 1], ["breaker", 1, 2], ["ashbow", 3, 2], ["guard", 1, 3], ["claw", 4, 3]], walls: [[0, 0], [5, 0], [5, 3]],
        reinforcement: { round: 3, type: "claw", x: 5, y: 2 } },
    ] },
  ];
  const STAGES = CHAPTERS.flatMap(({ stages }, chapter) => stages.map((stage, index) => ({
    starts: [[1, 4], [4, 5]], ...stage, chapter, code: `${chapter + 1}-${index + 1}`, chapterEnd: index === stages.length - 1,
  })));
  const UPGRADES = {
    shove: { icon: "shield", name: "盾击推移", detail: "盾兵攻击后把目标推开一格。被推开的敌人取消本轮预告动作。" },
    pierce: { icon: "ranger", name: "贯穿箭", detail: "游侠射击时，也对目标身后一格的敌人造成 1 点伤害。" },
    reap: { icon: "warrior", tier: 1, name: "斩势", detail: "战士亲手击倒敌人时，小队获得 1 次共用行动，每回合最多一次。" },
    bloodDrink: { icon: "warrior", tier: 2, name: "饮血", detail: "触发斩势时，战士回复 1 点生命。" },
    bloodSurge: { icon: "warrior", tier: 3, name: "痛饮", detail: "饮血的回复量提高到 2 点。" },
    bloodOath: { icon: "warrior", tier: 3, name: "结义", detail: "饮血触发时，存活队友也回复 1 点生命，距离不限。" },
    claimGround: { icon: "warrior", tier: 2, name: "踏阵", detail: "触发斩势时，战士可以免费踏入敌人刚腾出的格子。" },
    crossFormation: { icon: "warrior", tier: 3, name: "越阵", detail: "踏阵时，也可以越过敌人倒下的格子，直接落在它正后方的空格。" },
    sunderPeak: { icon: "warrior", tier: 3, name: "断岳", detail: "踏阵后，战士本轮下一次攻击伤害 +1。" },
    press: { icon: "warrior", tier: 1, name: "压阵", detail: "战士贴着敌人时，队友本轮第一次攻击该敌人，伤害 +1。" },
    joinedBlades: { icon: "warrior", tier: 2, name: "合锋", detail: "若战士本轮先击中过目标，队友触发压阵时，伤害加成提高到 +2。" },
    lingeringBlade: { icon: "warrior", tier: 3, name: "余锋", detail: "战士上一轮击中过目标也能满足合锋条件，队友出手时战士仍需贴着目标。" },
    brokenBlade: { icon: "warrior", tier: 3, name: "折锋", detail: "触发合锋后，目标本轮下一次预告攻击的伤害减 1。" },
    borrowedStep: { icon: "warrior", tier: 2, name: "借势", detail: "队友触发压阵后，战士可以免费走一格。每回合最多一次。" },
    skimStep: { icon: "warrior", tier: 3, name: "掠步", detail: "借势时，战士可以免费走最多两格，可以转弯。" },
    sharedStep: { icon: "warrior", tier: 3, name: "换步", detail: "借势时，也可以把免费走一格的机会交给刚出手的队友。" },
    teleport: { icon: "mage", tier: 1, name: "传送", detail: "每场两次，每回合至多一次。花一步将射程内队友横竖传送两格，可跨过路障和棋子，落点须为空格。" },
    selfTeleport: { icon: "mage", tier: 2, name: "自我传送", detail: "法师也可以传送自己。" },
    diagonalTeleport: { icon: "mage", tier: 2, name: "斜向传送", detail: "可以沿斜线传送队友两格。" },
    flashCast: { icon: "mage", tier: 3, name: "闪现施法", detail: "法师传送自己后，可从落点再打一发火球，合计只花一步。" },
    returnTeleport: { icon: "mage", tier: 3, name: "折返", detail: "自我传送后的下一回合，可以花一步返回空着的原格。返程沿用原次数，占该回合的一次传送。" },
    distantTeleport: { icon: "mage", tier: 3, name: "远送", detail: "横、竖、斜方向传送队友时，可任选一到三格。落点可超出法师射程。" },
    followTeleport: { icon: "mage", tier: 3, name: "接力传送", detail: "传送队友时，法师可以跟进到队友腾出的原格，合计花一步和一次传送机会。" },
    ember: { icon: "mage", tier: 1, name: "余火", detail: "火球给目标留下余火。本轮或下一轮队友击中它时引爆，目标上下左右的其他敌人各受 1 点伤害。" },
    spreadEmber: { icon: "mage", tier: 2, name: "传火", detail: "引爆后，可以把余火传给一名被溅火击中且存活的敌人，等队友再次击中它时引爆。" },
    focusedEmber: { icon: "mage", tier: 2, name: "聚火", detail: "队友引爆余火时，对主目标额外造成 1 点伤害。" },
    splitEmber: { icon: "mage", tier: 3, name: "分火", detail: "一次引爆后，最多可以把余火传给两名敌人。" },
    flyingEmber: { icon: "mage", tier: 3, name: "飞火", detail: "也可以把余火传给爆点斜角相邻的敌人，等队友击中它时引爆。" },
    moltenEmber: { icon: "mage", tier: 3, name: "熔火", detail: "聚火对主目标的额外伤害提高到 2 点。" },
    burialEmber: { icon: "mage", tier: 3, name: "葬火", detail: "引爆时若主目标被击倒，对它倒下格子上下左右的其他敌人各造成 2 点伤害。" },
    peek: { icon: "card", tier: 1, name: "看牌", detail: "每场一次，要牌阶段可以查看下一张牌。" },
    wall: { icon: "shield", name: "撞墙", detail: "盾兵把敌人推向路障或棋盘边缘时，额外造成 1 点伤害。" },
    follow: { icon: "pair", name: "跟进", detail: "队友攻击本轮被盾兵推开的目标时，额外造成 1 点伤害。" },
    focus: { icon: "pair", name: "夹击", detail: "攻击本轮已被另一名队友击中的目标时，额外造成 1 点伤害。" },
    pierceDeep: { icon: "ranger", name: "重箭", detail: "贯穿箭对第二个目标造成 2 点伤害。" },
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
    fieldDressing: { icon: "pair", supply: "heal", name: "战地包扎", detail: "进入下一场时，两名队员各额外回复 1 点生命。" },
    ...Object.fromEntries(Object.entries(HEROES).map(([role, hero]) => [`reserve-${role}`, {
      icon: role, supply: role, name: `${hero.name}整备`, detail: `下一场${hero.name}的第一次攻击伤害 +1。`,
    }])),
  };
  const TABLE_ROOTS = ["light", "peek"];
  const MAGE_ROOTS = ["teleport", "ember"];
  const MAGE_BRANCHES = {
    teleport: ["selfTeleport", "diagonalTeleport"],
    selfTeleport: ["flashCast", "returnTeleport"],
    diagonalTeleport: ["distantTeleport", "followTeleport"],
    ember: ["spreadEmber", "focusedEmber"],
    spreadEmber: ["splitEmber", "flyingEmber"],
    focusedEmber: ["moltenEmber", "burialEmber"],
  };
  const WARRIOR_BRANCHES = {
    reap: ["bloodDrink", "claimGround"],
    bloodDrink: ["bloodSurge", "bloodOath"],
    claimGround: ["crossFormation", "sunderPeak"],
    press: ["joinedBlades", "borrowedStep"],
    joinedBlades: ["lingeringBlade", "brokenBlade"],
    borrowedStep: ["skimStep", "sharedStep"],
  };
  const ROLE_TREES = {
    mage: { roots: MAGE_ROOTS, branches: MAGE_BRANCHES },
    warrior: { roots: ["reap", "press"], branches: WARRIOR_BRANCHES },
    shield: { roots: [HEROES.shield.upgrade], branches: { shove: ["wall", "follow"] } },
    ranger: { roots: [HEROES.ranger.upgrade], branches: { pierce: ["pierceDeep", "focus"] } },
  };
  const ROLE_BRANCHES = Object.assign({}, ...Object.values(ROLE_TREES).map((tree) => tree.branches));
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
  const positionName = (x, y) => `${String.fromCharCode(65 + x)}${y + 1}`;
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
    return canAct(state) && state.lightUses > 0 && handValue(state.hand).total <= 16;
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
      random, stage: 0, upgrades: [], nextSupplies: [], history: [],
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
    state.activeSupplies = state.nextSupplies;
    state.nextSupplies = [];
    const supplies = state.activeSupplies.map((id) => UPGRADES[id].supply);
    const healing = 2 + Number(supplies.includes("heal"));
    state.heroes.forEach((hero, i) => {
      const [x, y] = stage.starts[i];
      hero.x = column(x);
      hero.y = y;
      if (state.stage > 0) hero.hp = Math.min(HEROES[hero.type].hp, hero.hp + healing);
    });
    state.phase = "deploy";
    state.deck = [];
    state.discard = [];
    state.hand = [];
    state.intents = [];
    state.rewardChoices = null;
    state.round = 0;
    state.actions = 0;
    state.awarded = 0;
    state.outcome = "";
    state.effects = [];
    state.pairBonus = false;
    state.revealed = [];
    state.peekedSinceDraw = false;
    state.swapOffer = null;
    state.teleportUses = has(state, "teleport") ? 2 : 0;
    state.teleportRound = 0;
    state.returnPoint = null;
    state.flashCast = false;
    state.emberSpreads = [];
    state.reapRound = 0;
    state.borrowRound = 0;
    state.sunderReady = false;
    state.warriorMove = null;
    state.chancePreview = "ready";
    state.supplyAttacker = supplies.find((supply) => HEROES[supply]) ?? null;
    state.lightUses = Number(has(state, "light")) + Number(has(state, "secondLight")) + Number(supplies.includes("light"));
    state.peekUses = Number(has(state, "peek")) + Number(has(state, "secondPeek")) + Number(supplies.includes("peek"));
    state.peekRefund = has(state, "refundPeek");
    state.swapUses = Number(has(state, "swap")) + Number(has(state, "secondSwap")) + Number(supplies.includes("swap"));
    log(state, `抵达 ${stage.code} ${stage.name}。`);
  }

  function canDeploy(state, x, y) {
    return state.phase === "deploy" && y >= SIZE - 2 && !blocked(state, x, y) && !occupant(state, x, y);
  }

  function deploy(state, heroId, x, y) {
    const hero = state.heroes.find(({ id, hp }) => id === heroId && hp > 0);
    if (!hero || !canDeploy(state, x, y)) return false;
    state.effects = [];
    moveUnit(state, hero, { x, y });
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

  function enemyLineCells(state, cells, style) {
    for (let i = 0; i < cells.length; i += 1) {
      const unit = occupant(state, cells[i].x, cells[i].y);
      if (!unit) continue;
      if (HEROES[unit.type]) return cells.slice(0, i + 1);
      if (style !== "arrow") return cells.slice(0, i);
    }
    return cells;
  }

  function currentEnemyIntent(state, intent) {
    if (intent.kind !== "attack" || intent.style === "fire" || intent.style === "volley") return intent;
    return { ...intent, cells: enemyLineCells(state, intent.cells, intent.style) };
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
    const primary = fireLine(heroes[first], fireDirections[direction]);
    const intents = [attackIntent(enemy, primary, MONSTERS.king.damage, "主火线", "fire")];
    if (state.round >= 5 || enemy.hp <= MONSTERS.king.hp / 2) {
      const other = heroes[(first + 1) % heroes.length];
      const secondary = fireLine(other, fireDirections[(direction + 2) % fireDirections.length]);
      intents.push(attackIntent(enemy, secondary, 1, "副火线", "fire"));
    }
    return intents;
  }

  function planEnemy(state, enemy, heroes, reserved) {
    if (enemy.type === "king") return planFireLines(state, enemy, heroes);
    const monster = MONSTERS[enemy.type];
    const targets = heroes.slice().sort((a, b) => distance(enemy, a) - distance(enemy, b));
    if (enemy.type === "warden" && (state.round % 2 === 1 || enemy.hp <= monster.hp / 2)) {
      const chargeDirection = facingToward(enemy, targets[0]);
      const ahead = { x: enemy.x + chargeDirection.x, y: enemy.y + chargeDirection.y };
      const cells = enemyLineCells(state, ray(state, enemy, ahead, 3));
      if (cells.length) return [attackIntent(enemy, cells, 2, "冲锋", "charge")];
    }
    for (const target of targets) {
      if (monster.diagonalOnly && Math.abs(target.x - enemy.x) !== Math.abs(target.y - enemy.y)) continue;
      const line = ray(state, enemy, target, monster.range, monster.diagonalOnly);
      const cells = enemyLineCells(state, line, monster.projectile);
      if (cells.some((cell) => distance(cell, target) === 0)) {
        return [attackIntent(enemy, cells, monster.damage, monster.verb, monster.projectile)];
      }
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
    const warden = state.enemies.find((enemy) => enemy.type === "warden" && enemy.hp > 0);
    if (warden && state.round >= 4 && state.round % 2 === 0) {
      const lane = fireLine(heroes[1] ?? heroes[0], state.round % 4 === 0 ? [1, 0] : [0, 1]);
      intents.push(attackIntent(warden, lane, 2, "黑石弩阵", "volley"));
    }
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
    if (state.returnPoint?.round < state.round) state.returnPoint = null;
    if (state.round > 1) rollShieldDirections(state);
    state.phase = "draw";
    state.actions = 0;
    state.awarded = 0;
    state.outcome = "";
    state.revealed = [];
    state.pairBonus = false;
    state.sunderReady = false;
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

  function targetsFor(state, hero, preview = false) {
    if ((!canAct(state) && !(preview && state.phase === "draw")) || !hero?.hp) return { moves: [], attacks: [] };
    const moves = openNeighbors(state, hero);
    return { moves, attacks: attackTargets(state, hero) };
  }

  function canAct(state) {
    return state.phase === "act" && state.actions > 0 && !state.flashCast && !state.emberSpreads.length && !state.warriorMove;
  }

  function attackTargets(state, hero) {
    const { range, diagonal } = HEROES[hero.type];
    const attackDirections = diagonal ? diagonalDirections : directions;
    return attackDirections.flatMap(([dx, dy]) => {
      const path = ray(state, hero, { x: hero.x + dx, y: hero.y + dy }, range, diagonal);
      const target = path.map(({ x, y }) => occupant(state, x, y)).find((unit) => unit && state.enemies.includes(unit));
      return target ? [target] : [];
    });
  }

  function canTeleport(state) {
    return canAct(state) && state.teleportRound !== state.round;
  }

  function livingMage(state) {
    return state.heroes.find(({ type, hp }) => type === "mage" && hp > 0);
  }

  function livingWarrior(state) {
    return state.heroes.find(({ type, hp }) => type === "warrior" && hp > 0);
  }

  function teleportOptions(state) {
    if (!canTeleport(state) || !state.teleportUses) return [];
    const mage = livingMage(state);
    if (!mage) return [];
    return living(state.heroes).flatMap((hero) => {
      const self = hero === mage;
      const dx = Math.abs(hero.x - mage.x);
      const dy = Math.abs(hero.y - mage.y);
      if (self && !has(state, "selfTeleport")) return [];
      if (!self && (Math.max(dx, dy) > HEROES.mage.range || (dx && dy && dx !== dy))) return [];
      const axes = !self && has(state, "diagonalTeleport") ? diagonalDirections : directions;
      const lengths = !self && has(state, "distantTeleport") ? [1, 2, 3] : [2];
      const landings = axes.flatMap(([x, y]) => lengths.map((length) => ({
        x: hero.x + length * x, y: hero.y + length * y,
      }))).filter(({ x, y }) => !blocked(state, x, y) && !occupant(state, x, y));
      return landings.length ? [{ hero, landings }] : [];
    });
  }

  function teleportHero(state, heroId, x, y, follow = false) {
    const option = teleportOptions(state).find(({ hero }) => hero.id === heroId);
    if (!option?.landings.some((point) => point.x === x && point.y === y)) return false;
    const { hero } = option;
    const mage = livingMage(state);
    const self = hero === mage;
    if (follow && (self || !has(state, "followTeleport"))) return false;
    const origin = position(hero);
    Object.assign(hero, { x, y });
    state.teleportUses -= 1;
    state.teleportRound = state.round;
    state.effects = [];
    if (follow) Object.assign(mage, origin);
    if (self && has(state, "returnTeleport")) state.returnPoint = { ...origin, round: state.round + 1 };
    if (self && has(state, "flashCast")) state.flashCast = attackTargets(state, mage).length > 0;
    log(state, `${HEROES[hero.type].name}传送到 ${positionName(x, y)}${follow ? "，法师跟进" : ""}。`);
    spendAction(state);
    return true;
  }

  function teleportReturn(state) {
    const point = state.returnPoint;
    if (!canTeleport(state) || !livingMage(state) || point?.round !== state.round) return null;
    return !blocked(state, point.x, point.y) && !occupant(state, point.x, point.y) ? point : null;
  }

  function returnMage(state) {
    const destination = teleportReturn(state);
    if (!destination) return false;
    const { x, y } = destination;
    Object.assign(livingMage(state), { x, y });
    state.returnPoint = null;
    state.teleportRound = state.round;
    state.effects = [];
    log(state, `法师折返回到 ${positionName(x, y)}。`);
    spendAction(state);
    return true;
  }

  function flashTargets(state) {
    const mage = livingMage(state);
    return state.phase === "act" && state.flashCast && mage ? attackTargets(state, mage) : [];
  }

  function resolveFlashCast(state, enemyId) {
    if (state.phase !== "act" || !state.flashCast) return false;
    const target = flashTargets(state).find(({ id }) => id === enemyId);
    if (enemyId !== null && !target) return false;
    state.flashCast = false;
    state.effects = [];
    if (target) attack(state, livingMage(state), target);
    settleAction(state);
    return true;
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
          moves.push(point === step ? point : { ...point, via: step });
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

  function moveUnit(state, unit, to, via = null, swapWith = null) {
    const from = position(unit);
    if (distance(from, to) === 0) return;
    const moves = [{ from, to: position(to), via: via && position(via) }];
    if (swapWith) {
      moves.push({ from: position(swapWith), to: from });
      Object.assign(swapWith, from);
    }
    Object.assign(unit, position(to));
    state.effects.push({ moves });
  }

  function attackEffect(state, source, target, projectile, ally) {
    const effect = { from: position(source), to: position(target), projectile, ally, hits: [] };
    state.effects.push(effect);
    return effect;
  }

  function shieldFacing(state, enemy) {
    return MONSTERS[enemy.type]?.shield && enemy.exposedRound !== state.round ? enemy.facing : null;
  }

  function shieldedDamage(state, enemy, amount, hero, checkShield = true) {
    const facing = checkShield && shieldFacing(state, enemy);
    if (facing && facing.x === Math.sign(hero.x - enemy.x) && facing.y === Math.sign(hero.y - enemy.y)) {
      amount -= 1;
    }
    return Math.max(0, amount);
  }

  function damageEnemy(state, enemy, amount, hero, effect, checkShield = true) {
    amount = shieldedDamage(state, enemy, amount, hero, checkShield);
    if (amount <= 0) {
      log(state, `${MONSTERS[enemy.type].name}挡下了正面攻击。`);
      return;
    }
    effect.hits.push(position(enemy));
    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.hitBy.add(hero.id);
    log(state, enemy.hp ? `${MONSTERS[enemy.type].name}受到 ${amount} 点伤害。` : `${HEROES[hero.type].name}击倒${MONSTERS[enemy.type].name}。`);
  }

  function hasEmber(state, enemy) {
    return enemy.hp > 0 && enemy.emberUntil >= state.round;
  }

  function pressureDamage(state, hero, enemy) {
    if (!hero?.hp || hero.type === "warrior" || !enemy?.hp || !has(state, "press")) return 0;
    const warrior = livingWarrior(state);
    if (!warrior || distance(warrior, enemy) !== 1 || enemy.teammateHitRound === state.round) return 0;
    const prepared = enemy.warriorHitRound === state.round
      || (has(state, "lingeringBlade") && enemy.warriorHitRound === state.round - 1);
    return has(state, "joinedBlades") && prepared ? 2 : 1;
  }

  function recoverHealth(state, hero, amount) {
    const healed = Math.min(amount, HEROES[hero.type].hp - hero.hp);
    if (healed > 0) {
      hero.hp += healed;
      log(state, `${HEROES[hero.type].name}回复了 ${healed} 点生命。`);
    }
  }

  function reapKill(state, warrior, enemy) {
    if (!has(state, "reap") || state.reapRound === state.round) return;
    state.reapRound = state.round;
    state.actions += 1;
    log(state, "战士发动斩势，小队获得 1 次行动。");
    if (has(state, "bloodDrink")) {
      recoverHealth(state, warrior, has(state, "bloodSurge") ? 2 : 1);
      if (has(state, "bloodOath")) {
        living(state.heroes).filter((hero) => hero !== warrior).forEach((hero) => recoverHealth(state, hero, 1));
      }
    }
    if (has(state, "claimGround")) state.warriorMove = { kind: "claim", cell: position(enemy) };
  }

  function resolvePressure(state, hero, enemy, bonus) {
    if (!bonus) return;
    if (bonus === 2 && has(state, "brokenBlade")) {
      const attack = state.intents.find((intent) => intent.kind === "attack" && intent.id === enemy.id);
      if (attack?.damage > 0 && enemy.hp > 0) {
        attack.damage -= 1;
        log(state, `折锋使${MONSTERS[enemy.type].name}的下次攻击伤害减 1。`);
      }
    }
    if (has(state, "borrowedStep") && state.borrowRound !== state.round) {
      state.warriorMove = { kind: "borrow", attackerId: hero.id };
    }
  }

  function warriorMoveOptions(state) {
    const move = state.warriorMove;
    const warrior = livingWarrior(state);
    if (!move || !warrior || state.phase !== "act") return [];
    if (move.kind === "claim") {
      const { cell } = move;
      const cells = [cell];
      if (has(state, "crossFormation")) {
        cells.push({ x: cell.x + Math.sign(cell.x - warrior.x), y: cell.y + Math.sign(cell.y - warrior.y) });
      }
      const landings = cells.filter(({ x, y }) => !blocked(state, x, y) && !occupant(state, x, y));
      return landings.length ? [{ hero: warrior, landings }] : [];
    }
    const landings = openNeighbors(state, warrior);
    if (has(state, "skimStep")) {
      for (const step of landings.slice()) {
        for (const point of openNeighbors(state, step)) {
          if (!landings.some(({ x, y }) => x === point.x && y === point.y)) landings.push({ ...point, via: step });
        }
      }
    }
    const choices = landings.length ? [{ hero: warrior, landings }] : [];
    const attacker = has(state, "sharedStep") && state.heroes.find(({ id, hp }) => id === move.attackerId && hp > 0);
    if (attacker) {
      const steps = openNeighbors(state, attacker);
      if (steps.length) choices.push({ hero: attacker, landings: steps });
    }
    return choices;
  }

  function resolveWarriorMove(state, heroId, x, y) {
    const move = state.warriorMove;
    if (state.phase !== "act" || !move || state.flashCast || state.emberSpreads.length) return false;
    if (heroId !== null) {
      const option = warriorMoveOptions(state).find(({ hero }) => hero.id === heroId);
      const landing = option?.landings.find((point) => point.x === x && point.y === y);
      if (!landing) return false;
      state.effects = [];
      moveUnit(state, option.hero, landing, landing.via);
      if (move.kind === "claim") {
        state.sunderReady = has(state, "sunderPeak");
        log(state, `战士踏阵到 ${positionName(x, y)}。`);
      } else {
        state.borrowRound = state.round;
        log(state, `${HEROES[option.hero.type].name}借势移动到 ${positionName(x, y)}。`);
      }
    }
    state.warriorMove = null;
    settleAction(state);
    return true;
  }

  function hitModifiers(state, enemy, hero) {
    const ignites = hero.type !== "mage" && hasEmber(state, enemy);
    const fireBonus = ignites && has(state, "focusedEmber") ? (has(state, "moltenEmber") ? 2 : 1) : 0;
    const pressure = pressureDamage(state, hero, enemy);
    return { ignites, pressure, fireBonus };
  }

  function hitEnemy(state, enemy, damage, hero, effect) {
    const { ignites, pressure, fireBonus } = hitModifiers(state, enemy, hero);
    damageEnemy(state, enemy, damage + pressure + fireBonus, hero, effect);
    if (hero.type === "warrior") {
      enemy.warriorHitRound = state.round;
      if (enemy.hp === 0) reapKill(state, hero, enemy);
    } else if (has(state, "press")) {
      enemy.teammateHitRound = state.round;
      resolvePressure(state, hero, enemy, pressure);
    }
    if (ignites) {
      enemy.emberUntil = 0;
      detonateEmber(state, enemy);
    } else if (hero.type === "mage" && enemy.hp > 0 && has(state, "ember")) {
      enemy.emberUntil = state.round + 1;
      log(state, `法师在${MONSTERS[enemy.type].name}身上留下余火。`);
    }
  }

  function emberSplash(state, center, lethal) {
    return {
      power: lethal && has(state, "burialEmber") ? 2 : 1,
      affected: living(state.enemies).filter((enemy) => distance(center, enemy) === 1),
    };
  }

  function detonateEmber(state, center) {
    const mage = state.heroes.find(({ type }) => type === "mage");
    const effect = attackEffect(state, center, center, null, true);
    effect.fireCells = [position(center), ...directions.map(([dx, dy]) => ({ x: center.x + dx, y: center.y + dy }))]
      .filter(({ x, y }) => inside(x, y));
    const { power, affected } = emberSplash(state, center, center.hp === 0);
    log(state, `${positionName(center.x, center.y)} 的余火引爆。`);
    for (const enemy of affected) damageEnemy(state, enemy, power, mage, effect, false);
    if (!has(state, "spreadEmber")) return;
    const diagonal = has(state, "flyingEmber") ? living(state.enemies).filter(({ x, y }) =>
      Math.abs(center.x - x) === 1 && Math.abs(center.y - y) === 1) : [];
    const candidates = [...living(affected), ...diagonal].map(({ id }) => id);
    if (candidates.length) state.emberSpreads.push({ candidates, remaining: has(state, "splitEmber") ? 2 : 1 });
  }

  function emberSpreadTargets(state) {
    const spread = state.emberSpreads[0];
    return spread ? living(state.enemies).filter(({ id }) => spread.candidates.includes(id)) : [];
  }

  function resolveEmberSpread(state, enemyId) {
    const spread = state.emberSpreads[0];
    if (state.phase !== "act" || !spread) return false;
    if (enemyId === null) {
      state.emberSpreads.shift();
    } else {
      const enemy = emberSpreadTargets(state).find(({ id }) => id === enemyId);
      if (!enemy) return false;
      enemy.emberUntil = state.round + 1;
      spread.candidates = spread.candidates.filter((id) => id !== enemyId);
      spread.remaining -= 1;
      if (!spread.remaining) state.emberSpreads.shift();
      log(state, `余火传到了 ${positionName(enemy.x, enemy.y)}。`);
    }
    settleAction(state);
    return true;
  }

  function baseDamage(state, hero, enemy, bonus = 0) {
    let damage = HEROES[hero.type].damage + bonus;
    if (hero.type === "warrior" && state.sunderReady) damage += 1;
    if (state.supplyAttacker === hero.type) damage += 1;
    if (state.pairBonus || (state.phase === "draw" && pairReady(state))) damage += 1;
    if (has(state, "focus") && [...enemy.hitBy].some((id) => id !== hero.id)) damage += 1;
    if (has(state, "follow") && hero.type !== "shield" && enemy.pushed) damage += 1;
    if (hero.type === "shield" && has(state, "wall") && blocked(state,
      enemy.x + Math.sign(enemy.x - hero.x), enemy.y + Math.sign(enemy.y - hero.y))) damage += 1;
    return damage;
  }

  function attackPreview(state, hero, enemy) {
    const { ignites, pressure, fireBonus } = hitModifiers(state, enemy, hero);
    const damage = shieldedDamage(state, enemy, baseDamage(state, hero, enemy) + fireBonus + pressure, hero);
    const splash = ignites ? emberSplash(state, enemy, damage >= enemy.hp) : null;
    return { damage, pressure, splash };
  }

  function attack(state, hero, enemy, bonus = 0) {
    const effect = attackEffect(state, hero, enemy, HEROES[hero.type].projectile ?? null, true);
    effect.impact = HEROES[hero.type].impact;
    const x = enemy.x + Math.sign(enemy.x - hero.x);
    const y = enemy.y + Math.sign(enemy.y - hero.y);
    const damage = baseDamage(state, hero, enemy, bonus);
    if (hero.type === "warrior") state.sunderReady = false;
    if (state.supplyAttacker === hero.type) state.supplyAttacker = null;
    state.pairBonus = false;
    hitEnemy(state, enemy, damage, hero, effect);

    if (hero.type === "shield" && has(state, "shove") && enemy.hp > 0 && !blocked(state, x, y) && !occupant(state, x, y)) {
      moveUnit(state, enemy, { x, y });
      enemy.pushed = true;
      state.intents = state.intents.filter((intent) => intent.id !== enemy.id || intent.style === "fire");
      const interruption = enemy.type === "king" ? "" : "，打断了它的动作";
      log(state, `盾兵击退${MONSTERS[enemy.type].name}${interruption}。`);
    }
    if (hero.type === "ranger" && has(state, "pierce")) {
      const extra = living(state.enemies).find((unit) => unit.x === x && unit.y === y);
      if (extra) {
        effect.to = position(extra);
        hitEnemy(state, extra, has(state, "pierceDeep") ? 2 : 1, hero, effect);
      }
    }
  }

  function skillPool(state, roots, branches) {
    return [...new Set([...roots, ...state.upgrades.flatMap((id) => branches[id] ?? [])])]
      .filter((id) => !has(state, id));
  }

  const GUIDE_ROOTS = { table: TABLE_ROOTS, ...Object.fromEntries(Object.entries(ROLE_TREES).map(([role, tree]) => [role, tree.roots])) };
  const SKILL_BRANCHES = { ...TABLE_BRANCHES, ...ROLE_BRANCHES };

  function rewardChoices(state) {
    const pools = state.heroes.map(({ type }) => {
      const { roots, branches } = ROLE_TREES[type];
      return shuffle(skillPool(state, roots, branches), state.random);
    });
    const squad = pools.filter((pool) => pool.length).map((pool) => pool.pop());
    squad.push(...shuffle(pools.flat(), state.random).slice(0, 3 - squad.length));
    if (squad.length < 3) {
      const supplies = shuffle(state.heroes.map(({ type }) => `reserve-${type}`), state.random);
      squad.push(...[...supplies, "fieldDressing"].slice(0, 3 - squad.length));
    }
    const table = skillPool(state, TABLE_ROOTS, TABLE_BRANCHES);
    if (table.length > 2) shuffle(table, state.random);
    if (table.length < 2) {
      const supply = has(state, "light") ? "reserveLight" : "reservePeek";
      table.push(...["pair", supply, "reserveSwap"].filter((id) => !has(state, id)));
    }
    return { squad, table: table.slice(0, 2) };
  }

  function finishBattle(state) {
    const stage = STAGES[state.stage];
    state.actions = 0;
    state.intents = [];
    state.reinforcement = null;
    state.swapOffer = null;
    state.flashCast = false;
    state.emberSpreads = [];
    state.warriorMove = null;
    state.phase = state.stage === STAGES.length - 1 ? "won" : "reward";
    state.activeSupplies = [];
    state.rewardChoices = state.phase === "reward" ? rewardChoices(state) : null;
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
      moveUnit(state, hero, { x, y });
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
    const landing = moves.find(matches);
    if (enemyId ? !flank : !ally && !landing) return false;
    state.effects = [];
    state.lightUses -= 1;
    if (ally) {
      log(state, `${HEROES[hero.type].name}与${HEROES[ally.type].name}交换了站位。`);
    } else {
      log(state, `${HEROES[hero.type].name}发动轻装，移动到 ${positionName(x, y)}。`);
    }
    moveUnit(state, hero, { x, y }, flank?.enemy ?? landing?.via, ally);
    if (flank) attack(state, hero, flank.enemy, Number(has(state, "heavyFlank")));
    spendAction(state);
    return true;
  }

  function spendAction(state) {
    state.actions -= 1;
    settleAction(state);
  }

  function settleAction(state) {
    while (state.emberSpreads.length && !emberSpreadTargets(state).length) state.emberSpreads.shift();
    if (state.warriorMove && !warriorMoveOptions(state).length) state.warriorMove = null;
    const boss = STAGES[state.stage].boss;
    if (!state.enemies.some((enemy) => enemy.hp > 0 && (!boss || enemy.type === boss))) {
      finishBattle(state);
    } else if (state.actions === 0 && !state.flashCast && !state.emberSpreads.length && !state.warriorMove) {
      state.phase = "enemy";
    }
  }

  function endTurn(state) {
    if (!canAct(state)) return false;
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
      distance(enemy, hero) > distance(enemy, farthest) ? hero : farthest, targets[0] ?? intent.cells.at(-1) ?? enemy);
    const projectile = intent.style === "arrow" || (!intent.style && distance(enemy, target) > 1) ? "arrow" : null;
    const effect = attackEffect(state, enemy, target, projectile, false);
    if (intent.style === "fire") effect.fireCells = intent.cells;
    if (intent.style === "volley") effect.volleyCells = intent.cells;
    if (!targets.length) log(state, `${monster.name}的${intent.verb}落空了。`);
    for (const hero of targets) {
      if (!intent.damage) continue;
      effect.hits.push(position(hero));
      hero.hp = Math.max(0, hero.hp - intent.damage);
      const name = HEROES[hero.type].name;
      log(state, hero.hp ? `${monster.name}的${intent.verb}使${name}损失 ${intent.damage} 点生命。` : `${name}被${monster.name}击倒了。`);
    }
    if (intent.style === "charge") {
      let landing = position(enemy);
      for (const cell of intent.cells) {
        if (occupant(state, cell.x, cell.y)) break;
        landing = cell;
      }
      moveUnit(state, enemy, landing);
      if (!targets.length) {
        enemy.exposedRound = state.round + 1;
        log(state, "石面督军冲锋落空，下一轮会放下盾。");
      }
    }
  }

  function resolveEnemies(state) {
    if (state.phase !== "enemy") return false;
    state.effects = [];
    // Freeze the final preview before other enemies move or defeat a blocker.
    const announced = state.intents.map((intent) => currentEnemyIntent(state, intent));
    for (const intent of announced) {
      if (intent.kind === "spawn") {
        resolveReinforcement(state, intent);
        continue;
      }
      const enemy = state.enemies.find(({ id }) => id === intent.id);
      if (!enemy.hp) continue;
      if (intent.kind === "move") {
        const [{ x, y }] = intent.cells;
        if (!occupant(state, x, y)) {
          moveUnit(state, enemy, { x, y });
        }
      }
      if (intent.kind === "attack") resolveEnemyAttack(state, enemy, currentEnemyIntent(state, intent));
      if (!living(state.heroes).length) break;
    }
    state.phase = living(state.heroes).length ? "between" : "lost";
    return true;
  }

  function chooseUpgrade(state, squadId, tableId) {
    if (state.phase !== "reward" || !state.rewardChoices.squad.includes(squadId) || !state.rewardChoices.table.includes(tableId)) return false;
    for (const id of [squadId, tableId]) {
      if (UPGRADES[id].supply) state.nextSupplies.push(id);
      else state.upgrades.push(id);
    }
    log(state, `获得「${UPGRADES[squadId].name}」和「${UPGRADES[tableId].name}」。`);
    if (STAGES[state.stage].chapterEnd) {
      state.rewardChoices = null;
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
      else if (state.warriorMove) settleAction(state);
    }
    return restored;
  }

  globalThis.SquadEngine = {
    SIZE, HEROES, MONSTERS, CHAPTERS, STAGES, UPGRADES, TABLE_BRANCHES, ROLE_BRANCHES, GUIDE_ROOTS, SKILL_BRANCHES, attackPreview, key, positionName, occupant, handValue, rankName, actionsFor,
    viewActionChances, nextActionChances, lightReady, lightOptions, actLight, pairReady, createRun, canDeploy, deploy, beginBattle, startRound, hit, stand, peek, canSwap, swapCard, resolveSwap,
    targetsFor, shieldFacing, act, endTurn, resolveEnemies, chooseUpgrade, continueChapter, restoreSquad, canClearEnemies, clearEnemies,
    teleportOptions, teleportHero, teleportReturn, returnMage, flashTargets, resolveFlashCast, hasEmber, emberSpreadTargets, resolveEmberSpread,
    pressureDamage, warriorMoveOptions, resolveWarriorMove, currentEnemyIntent,
  };
}());
