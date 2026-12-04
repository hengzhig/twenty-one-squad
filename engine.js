(function () {
  "use strict";

  const SIZE = 5;
  const HEROES = {
    ranger: { name: "游侠", hp: 4, damage: 1, range: 3, gear: "长弓", detail: "沿直线射击，射程 3 格", upgrade: "pierce" },
    warrior: { name: "战士", hp: 4, damage: 2, range: 1, gear: "长剑", detail: "近身攻击，造成 2 点伤害", upgrade: "cleave" },
    shield: { name: "盾兵", hp: 6, damage: 1, range: 1, gear: "塔盾", detail: "拥有 6 点生命，适合站在前方", upgrade: "shove" },
  };
  const MONSTERS = {
    claw: { name: "爪怪", hp: 2, damage: 1, range: 1, verb: "抓击" },
    horn: { name: "角兽", hp: 2, damage: 1, range: 3, verb: "突刺" },
    chief: { name: "荒原领主", hp: 5, damage: 2, range: 3, verb: "重劈" },
  };
  const STAGES = [
    { name: "风蚀前哨", enemies: [["claw", 1, 1], ["horn", 3, 1]], walls: [[2, 1], [0, 3]], starts: [[1, 3], [3, 4]] },
    { name: "石牙隘口", enemies: [["claw", 0, 1], ["claw", 3, 0], ["horn", 2, 1]], walls: [[1, 1], [3, 2], [4, 3]], starts: [[1, 3], [2, 4]] },
    { name: "荒原王座", enemies: [["chief", 2, 0], ["claw", 0, 1]], walls: [[1, 1], [3, 1], [3, 3]], starts: [[0, 3], [2, 4]] },
  ];
  const UPGRADES = {
    shove: { icon: "shield", name: "盾击推移", detail: "盾兵攻击后把目标推开一格。被推开的敌人取消本轮预告动作。" },
    pierce: { icon: "ranger", name: "贯穿箭", detail: "游侠射击时，也对目标身后一格的敌人造成 1 点伤害。" },
    cleave: { icon: "warrior", name: "横扫", detail: "战士攻击时，也对自己身旁的其他敌人造成 1 点伤害。" },
    peek: { icon: "card", name: "看牌", detail: "每场一次，要牌前可以查看下一张牌。" },
    wall: { icon: "shield", name: "撞墙", detail: "盾兵把敌人推向路障或棋盘边缘时，额外造成 1 点伤害。" },
    follow: { icon: "pair", name: "跟进", detail: "队友攻击本轮被盾兵推开的目标时，额外造成 1 点伤害。" },
    focus: { icon: "pair", name: "夹击", detail: "攻击本轮已被另一名队友击中的目标时，额外造成 1 点伤害。" },
    pierceDeep: { icon: "ranger", name: "重箭", detail: "贯穿箭对第二个目标造成 2 点伤害。" },
    cleaveDeep: { icon: "warrior", name: "重扫", detail: "横扫对身旁的额外目标造成 2 点伤害。" },
    secondPeek: { icon: "card", name: "深谋", detail: "每场可以看牌两次。" },
    light: { icon: "card", name: "轻装", detail: "恰好 16 点停牌时，一次移动最多走两格，可以转弯。" },
    pair: { icon: "card", name: "对子", detail: "用两张同点数的牌停牌时，本轮第一次攻击的主目标多受 1 点伤害。" },
    swap: { icon: "card", name: "换牌", detail: "每场一次，手里只有起手两张牌时，可以弃一张，再从牌顶补一张。" },
  };
  const TABLE_UPGRADES = ["peek", "light", "pair", "swap"];

  const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];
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

  function drawRisk(state) {
    const pile = state.deck.length ? state.deck : state.discard;
    const candidates = state.revealed ? [state.revealed] : pile;
    const counts = [0, 0, 0, 0];
    for (const card of candidates) counts[actionsFor(handValue([...state.hand, card]).total)] += 1;
    return { counts, total: candidates.length };
  }

  function lightReady(state) {
    return has(state, "light") && handValue(state.hand).total === 16;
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

  function startStage(state) {
    const stage = STAGES[state.stage];
    const mirror = state.random() < 0.5;
    const column = (x) => mirror ? SIZE - 1 - x : x;
    state.enemies = stage.enemies.map(([type, x, y], i) => ({
      id: `enemy-${i}`, type, x: column(x), y, hp: MONSTERS[type].hp,
    }));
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
    state.round = 0;
    state.actions = 0;
    state.awarded = 0;
    state.outcome = "";
    state.effects = [];
    state.pairBonus = false;
    state.peekUses = Number(has(state, "peek")) + Number(has(state, "secondPeek"));
    state.swapUses = Number(has(state, "swap"));
    log(state, `抵达 ${stage.name}。`);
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

  function ray(state, from, to, length) {
    if (from.x !== to.x && from.y !== to.y) return [];
    const dx = Math.sign(to.x - from.x);
    const dy = Math.sign(to.y - from.y);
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

  function planEnemies(state) {
    const heroes = living(state.heroes);
    const reserved = new Set();
    return living(state.enemies).map((enemy) => {
      const monster = MONSTERS[enemy.type];
      const targets = heroes.slice().sort((a, b) => distance(enemy, a) - distance(enemy, b));
      for (const target of targets) {
        const cells = ray(state, enemy, target, monster.range);
        if (cells.some((cell) => distance(cell, target) === 0)) return { id: enemy.id, kind: "attack", cells };
      }
      const step = nextStep(state, enemy, heroes, reserved);
      if (!step) return { id: enemy.id, kind: "wait", cells: [] };
      reserved.add(key(step.x, step.y));
      return { id: enemy.id, kind: "move", cells: [step] };
    });
  }

  function ensureDeck(state) {
    if (state.deck.length) return;
    state.deck = shuffle(state.discard.splice(0), state.random);
  }

  function deal(state) {
    ensureDeck(state);
    state.hand.push(state.deck.pop());
    state.revealed = null;
  }

  function startRound(state) {
    state.discard.push(...state.hand);
    state.hand = [];
    state.round += 1;
    state.phase = "draw";
    state.actions = 0;
    state.awarded = 0;
    state.outcome = "";
    state.revealed = null;
    state.pairBonus = false;
    state.enemies.forEach((enemy) => {
      enemy.hitBy = new Set();
      enemy.pushed = false;
    });
    state.intents = planEnemies(state);
    deal(state);
    deal(state);
    if (handValue(state.hand).total === 21) stand(state);
  }

  function hit(state) {
    if (state.phase !== "draw") return false;
    deal(state);
    const { total } = handValue(state.hand);
    if (total > 21) {
      state.phase = "enemy";
      state.outcome = "bust";
      log(state, `${total} 点爆牌。敌人开始行动。`);
    } else if (total === 21) {
      stand(state);
    }
    return true;
  }

  function stand(state) {
    if (state.phase !== "draw") return false;
    const { total } = handValue(state.hand);
    state.awarded = actionsFor(total);
    state.actions = state.awarded;
    state.pairBonus = pairReady(state);
    state.phase = "act";
    state.outcome = "stand";
    log(state, `${total} 点停牌，获得 ${state.actions} 次行动。`);
    return true;
  }

  function peek(state) {
    if (state.phase !== "draw" || state.peekUses === 0 || state.revealed) return false;
    ensureDeck(state);
    state.revealed = state.deck.at(-1);
    state.peekUses -= 1;
    return true;
  }

  function canSwap(state) {
    return state.phase === "draw" && state.swapUses > 0 && state.hand.length === 2;
  }

  function swapCard(state, index) {
    if (!canSwap(state) || (index !== 0 && index !== 1)) return false;
    ensureDeck(state);
    state.discard.push(state.hand[index]);
    state.hand[index] = state.deck.pop();
    state.revealed = null;
    state.swapUses -= 1;
    log(state, "换掉了一张起手牌。");
    if (handValue(state.hand).total === 21) stand(state);
    return true;
  }

  function openNeighbors(state, point) {
    return directions.map(([dx, dy]) => ({ x: point.x + dx, y: point.y + dy }))
      .filter(({ x, y }) => !blocked(state, x, y) && !occupant(state, x, y));
  }

  function targetsFor(state, hero) {
    if (state.phase !== "act" || !hero || hero.hp <= 0) return { moves: [], attacks: [] };
    const moves = openNeighbors(state, hero);
    if (lightReady(state)) {
      for (const point of moves.slice()) {
        for (const next of openNeighbors(state, point)) {
          if (!moves.some((move) => distance(move, next) === 0)) moves.push(next);
        }
      }
    }
    const attacks = directions.flatMap(([dx, dy]) => {
      const length = HEROES[hero.type].range;
      const path = ray(state, hero, { x: hero.x + dx, y: hero.y + dy }, length);
      const target = path.map(({ x, y }) => occupant(state, x, y)).find(Boolean);
      return state.enemies.includes(target) ? [target] : [];
    });
    return { moves, attacks };
  }

  function attackEffect(state, source, target, ranged, ally) {
    const effect = { from: position(source), to: position(target), ranged, ally, hits: [] };
    state.effects.push(effect);
    return effect;
  }

  function damageEnemy(state, enemy, amount, hero, effect) {
    effect.hits.push(position(enemy));
    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.hitBy.add(hero.id);
    log(state, enemy.hp ? `${MONSTERS[enemy.type].name}受到 ${amount} 点伤害。` : `${HEROES[hero.type].name}击倒${MONSTERS[enemy.type].name}。`);
  }

  function attack(state, hero, enemy) {
    const effect = attackEffect(state, hero, enemy, hero.type === "ranger", true);
    const dx = Math.sign(enemy.x - hero.x);
    const dy = Math.sign(enemy.y - hero.y);
    const x = enemy.x + dx;
    const y = enemy.y + dy;
    let damage = HEROES[hero.type].damage;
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
      state.intents = state.intents.filter((intent) => intent.id !== enemy.id);
      log(state, `盾兵击退${MONSTERS[enemy.type].name}，打断了它的动作。`);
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
  }

  function rewardChoices(state) {
    const first = state.upgrades[0];
    const roles = state.heroes.map((hero) => HEROES[hero.type].upgrade);
    if (first === "peek") return [...roles, "secondPeek"];
    const unlocked = TABLE_UPGRADES.filter((id) => !has(state, id));
    const tableReward = unlocked[Math.floor(state.random() * unlocked.length)];
    if (first === "shove") return ["wall", "follow", tableReward];
    if (first === "pierce") return ["pierceDeep", "focus", tableReward];
    if (first === "cleave") return ["cleaveDeep", "focus", tableReward];
    return [...roles, tableReward];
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
    state.actions -= 1;
    if (!living(state.enemies).length) {
      state.phase = state.stage === STAGES.length - 1 ? "won" : "reward";
      state.rewardChoices = state.phase === "reward" ? rewardChoices(state) : [];
      log(state, `攻下 ${STAGES[state.stage].name}。`);
    } else if (state.actions === 0) {
      state.phase = "enemy";
    }
    return true;
  }

  function endTurn(state) {
    if (state.phase !== "act") return false;
    state.actions = 0;
    state.phase = "enemy";
    return true;
  }

  function resolveEnemies(state) {
    if (state.phase !== "enemy") return false;
    state.effects = [];
    for (const intent of state.intents) {
      const enemy = state.enemies.find(({ id }) => id === intent.id);
      if (!enemy.hp) continue;
      const monster = MONSTERS[enemy.type];
      if (intent.kind === "move") {
        const [{ x, y }] = intent.cells;
        if (!occupant(state, x, y)) {
          enemy.x = x;
          enemy.y = y;
        }
      }
      if (intent.kind === "attack") {
        const targets = living(state.heroes).filter((hero) => intent.cells.some((cell) => distance(cell, hero) === 0));
        const target = targets.reduce((farthest, hero) =>
          distance(enemy, hero) > distance(enemy, farthest) ? hero : farthest, targets[0] ?? intent.cells.at(-1));
        const effect = attackEffect(state, enemy, target, distance(enemy, target) > 1, false);
        if (!targets.length) log(state, `${monster.name}的${monster.verb}落空了。`);
        for (const hero of targets) {
          effect.hits.push(position(hero));
          hero.hp = Math.max(0, hero.hp - monster.damage);
          const name = HEROES[hero.type].name;
          log(state, hero.hp ? `${monster.name}的${monster.verb}使${name}损失 ${monster.damage} 点生命。` : `${name}被${monster.name}击倒了。`);
        }
      }
      if (!living(state.heroes).length) break;
    }
    state.phase = living(state.heroes).length ? "between" : "lost";
    return true;
  }

  function chooseUpgrade(state, id) {
    if (state.phase !== "reward" || !state.rewardChoices.includes(id)) return false;
    state.upgrades.push(id);
    state.stage += 1;
    log(state, `获得升级「${UPGRADES[id].name}」。`);
    startStage(state);
    return true;
  }

  globalThis.SquadEngine = {
    SIZE, HEROES, MONSTERS, STAGES, UPGRADES, key, positionName, occupant, handValue, rankName, actionsFor,
    drawRisk, lightReady, pairReady, createRun, canDeploy, deploy, beginBattle, startRound, hit, stand, peek, canSwap, swapCard,
    targetsFor, act, endTurn, resolveEnemies, chooseUpgrade,
  };
}());
