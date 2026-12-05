(function () {
  "use strict";

  const E = globalThis.SquadEngine;
  const { sprite, playEffects } = globalThis.SquadArt;
  const byId = (id) => document.getElementById(id);
  const control = byId("control");
  const squad = byId("squad");
  const enemyPanel = byId("enemies");
  const enemyList = byId("enemy-list");
  const upgrades = byId("upgrades");
  const upgradeCount = byId("upgrade-count");
  const upgradeEmpty = byId("upgrade-empty");
  const upgradeList = byId("upgrade-list");
  const report = byId("report");
  const board = byId("board");
  const flash = byId("hit-flash");
  const developerButton = byId("developer-button");
  const developerClearButton = byId("developer-clear-button");
  const defaultRoles = ["shield", "ranger"];
  let roles = defaultRoles.slice();
  let state = null;
  let pendingSquadReward = null;
  let selected = roles[0];
  let timer;
  let choosingSwap = false;
  let usingLight = false;
  let flankEnemy = null;
  let teleportPick = null;
  let warriorPick = null;
  let animating = false;
  let inspected = null;
  let plannedStep = null;
  let confirmEmber = null;
  let intro = null;
  let lastIntroRun = null;
  let lastIntroStage = -1;
  const tiles = [];

  for (let y = 0; y < E.SIZE; y += 1) {
    for (let x = 0; x < E.SIZE; x += 1) {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.addEventListener("click", () => onTile(x, y));
      board.append(tile);
      tiles.push(tile);
    }
  }

  function abilityIcon(type) {
    if (E.HEROES[type]) return sprite(type, "small-sprite");
    const icon = document.createElement("span");
    icon.className = "ability-symbol";
    icon.textContent = type === "card" ? "♠" : "×2";
    icon.setAttribute("aria-hidden", "true");
    return icon;
  }

  function pips(hp, max) {
    return `<span class="pips" aria-label="生命 ${hp} / ${max}">${Array.from({ length: max }, (_, i) =>
      `<i class="${i < hp ? "full" : ""}"></i>`).join("")}</span>`;
  }

  function button(action, label, style = "secondary", disabled = false) {
    return `<button type="button" class="${style}" data-action="${action}"${disabled ? " disabled" : ""}>${label}</button>`;
  }

  function renderRoute(chapter) {
    byId("route").innerHTML = E.CHAPTERS.map((entry, i) => `<li class="${i < chapter ? "done" : i === chapter ? "current" : ""}"${i === chapter ? ' aria-current="step"' : ""}>
      <span class="route-node">${i < chapter ? "✓" : String(i + 1).padStart(2, "0")}</span><span>${entry.name}</span>
    </li>`).join("");
  }

  function directionArrow(x, y) {
    return x > 0 ? "→" : x < 0 ? "←" : y > 0 ? "↓" : "↑";
  }

  function intentLabel(boardState, intent) {
    if (intent.kind === "spawn") return `${E.MONSTERS[intent.type].name}援兵将在本轮入场`;
    const owner = boardState.enemies.find(({ id }) => id === intent.id);
    if (intent.kind === "attack") {
      return `${E.MONSTERS[owner.type].name}${intent.verb}，${intent.damage} 点伤害`;
    }
    return `${E.MONSTERS[owner.type].name}将移动到这里`;
  }

  function selectedWarriorMove(options) {
    return options.find(({ hero }) => hero.id === warriorPick) ?? options[0];
  }

  function renderBoard(boardState) {
    const roundActive = state && ["draw", "act", "enemy"].includes(state.phase);
    const intents = roundActive ? state.intents
      .filter((intent) => intent.kind === "spawn" || state.enemies.some((enemy) => enemy.id === intent.id && enemy.hp))
      .map((intent) => E.currentEnemyIntent(boardState, intent))
      .filter((intent) => intent.cells.length) : [];
    byId("reinforcement-legend").hidden = !intents.some((intent) => intent.kind === "spawn");
    const active = state?.heroes.find((hero) => hero.id === selected && hero.hp);
    const positioning = state?.phase === "deploy";
    const lightOptions = usingLight ? E.lightOptions(boardState, active) : null;
    const flank = lightOptions?.flanks.find(({ enemy }) => enemy.id === flankEnemy);
    const teleportOptions = teleportPick ? E.teleportOptions(boardState) : null;
    const teleportTarget = teleportOptions?.find(({ hero }) => hero.id === teleportPick.heroId);
    const spreadTargets = E.emberSpreadTargets(boardState);
    const warriorOptions = boardState.flashCast || spreadTargets.length ? [] : E.warriorMoveOptions(boardState);
    const warriorTarget = selectedWarriorMove(warriorOptions);
    const planning = state?.phase === "draw" && !state.swapOffer;
    const normalAttack = planning || (state?.phase === "act" && !lightOptions && !teleportOptions && !warriorTarget && !spreadTargets.length);
    let { moves, attacks } = E.targetsFor(boardState, active, planning);
    let forecastState = boardState;
    let forecastHero = active;
    const landing = planning && moves.find((p) => plannedStep?.x === p.x && plannedStep?.y === p.y);
    if (landing) {
      forecastHero = { ...active, ...landing };
      forecastState = { ...boardState, heroes: boardState.heroes.map((h) => h === active ? forecastHero : h) };
      attacks = E.targetsFor(forecastState, forecastHero, true).attacks;
    }
    if (lightOptions) {
      moves = flank?.landing ?? lightOptions.moves;
      attacks = lightOptions.flanks.map(({ enemy }) => enemy);
    }
    if (teleportOptions) {
      moves = teleportTarget?.landings ?? [];
      attacks = [];
    }
    if (boardState.flashCast) attacks = E.flashTargets(boardState);
    if (warriorTarget) moves = warriorTarget.landings;
    const attacker = boardState.flashCast ? boardState.heroes.find(({ type }) => type === "mage") : active;
    if (boardState.flashCast) forecastHero = attacker;
    const previews = new Map(normalAttack ? attacks.map((enemy) =>
      [enemy, E.attackPreview(forecastState, forecastHero, enemy)]) : []);
    const marked = [...previews.keys()].filter((enemy) => previews.get(enemy).splash);
    const impact = marked.find((e) => e.id === confirmEmber || (planning && e.x === inspected?.x && e.y === inspected?.y))
      ?? (marked.length === 1 ? marked[0] : null);
    const splash = previews.get(impact)?.splash;
    const stageBoss = E.STAGES[boardState.stage].boss;
    tiles.forEach((tile, index) => {
      const x = index % E.SIZE;
      const y = Math.floor(index / E.SIZE);
      const unit = E.occupant(boardState, x, y);
      const wall = boardState.walls.has(index);
      const markers = intents.filter((intent) => intent.cells.some((cell) => cell.x === x && cell.y === y));
      const danger = markers.filter((intent) => intent.kind === "attack").reduce((sum, intent) => sum + intent.damage, 0);
      const fire = markers.some((intent) => intent.style === "fire" && intent.damage > 0);
      const advance = markers.find((intent) => intent.kind === "move");
      const reinforcement = markers.some((intent) => intent.kind === "spawn");
      const reachable = moves.some((cell) => cell.x === x && cell.y === y);
      const deployable = positioning && E.canDeploy(boardState, x, y);
      const attackable = attacks.includes(unit);
      const forecast = previews.get(unit);
      const pressure = forecast?.pressure ?? 0;
      const burns = splash?.affected.includes(unit);
      const inspectedHere = planning && inspected?.x === x && inspected?.y === y;
      const canSwitch = !flank && lightOptions?.swaps.includes(unit);
      const flankTarget = Boolean(flank && unit === flank.enemy);
      const ally = Boolean(unit && E.HEROES[unit.type]);
      const teleportable = teleportOptions?.some(({ hero }) => hero === unit);
      const teleportChosen = teleportable && unit === teleportTarget?.hero;
      const warriorSelectable = warriorOptions.length > 1 && warriorOptions.some(({ hero }) => hero === unit);
      const landingChosen = teleportPick?.landing?.x === x && teleportPick.landing.y === y;
      const canReceiveEmber = spreadTargets.includes(unit);
      const embers = Boolean(unit && !ally && E.hasEmber(boardState, unit));
      const meta = unit && (E.HEROES[unit.type] ?? E.MONSTERS[unit.type]);
      const plannedAttacks = unit ? intents.filter((intent) => intent.id === unit.id && intent.kind === "attack") : [];
      const shield = (positioning || roundActive) && unit && !ally ? E.shieldFacing(boardState, unit) : null;
      const exposed = roundActive && unit?.type === "warden" && unit.exposedRound === boardState.round;
      tile.className = [
        "tile", `ground-${(index * 7 + y * 2) % 4}`, wall && "wall",
        danger && "danger", fire && "fire-mark", advance && "advance-mark", reinforcement && "reinforcement-mark",
        (reachable || canSwitch) && "reachable", deployable && "deployable",
        (inspectedHere || (landing && landing.x === x && landing.y === y)) && "inspected", burns && "splash-preview", attackable && "attackable", canSwitch && "switch-target", flankTarget && "flank-target",
        (teleportable || (teleportTarget && reachable) || canReceiveEmber) && "spell-target",
        (teleportChosen || landingChosen) && "spell-chosen", embers && "embered",
        warriorSelectable && "warrior-target",
        ally && (warriorTarget ? warriorTarget.hero === unit : selected === unit.id) && (positioning || planning || state?.phase === "act") && "selected",
      ].filter(Boolean).join(" ");
      const label = [
        E.positionName(x, y), wall && "路障", meta && `${meta.name}，生命 ${unit.hp}/${meta.hp}`,
        ...plannedAttacks.map((intent) => `准备${intent.verb}，${intent.damage} 点伤害`),
        shield && `盾朝 ${directionArrow(shield.x, shield.y)}`, exposed && "盾已放下",
        deployable && "可以布阵", reachable && (flank ? "可以落脚并攻击" : "可以移动"), canSwitch && "可以换位",
        attackable && (flankTarget ? "已选绕背目标" : usingLight ? "可以绕背" : "可以攻击"),
        forecast && `预计主伤害 ${forecast.damage}`, burns && `余火溅射 ${splash.power} 点`, pressure > 0 && `压阵伤害 +${pressure}`, warriorSelectable && "可选为借势移动的队员",
        teleportable && "可传送的队员", landingChosen && "已选传送落点", embers && "有余火", canReceiveEmber && "可以承接余火",
        ...markers.map((intent) => intentLabel(boardState, intent)),
      ].filter(Boolean).join(" · ");
      tile.title = label;
      tile.setAttribute("aria-label", label);
      const decoration = document.createElement("span");
      decoration.className = "grain";
      decoration.setAttribute("aria-hidden", "true");
      tile.replaceChildren(decoration);
      if (danger || reinforcement || advance || reachable || deployable) {
        const indicator = document.createElement("span");
        indicator.className = "indicator";
        indicator.setAttribute("aria-hidden", "true");
        if (danger) {
          indicator.textContent = String(danger);
        } else if (reinforcement) {
          indicator.textContent = "援";
        } else if (advance) {
          const owner = boardState.enemies.find(({ id }) => id === advance.id);
          indicator.textContent = directionArrow(x - owner.x, y - owner.y);
        } else {
          indicator.textContent = "·";
        }
        tile.append(indicator);
      }
      if (plannedAttacks.length) {
        const badge = document.createElement("span");
        badge.className = "attack-power";
        badge.textContent = plannedAttacks.length > 1 ? plannedAttacks.map((intent) => intent.damage).join("+") : `攻 ${plannedAttacks[0].damage}`;
        badge.setAttribute("aria-hidden", "true");
        tile.append(badge);
      }
      if (shield || exposed) {
        const badge = document.createElement("span");
        badge.className = "shield-state";
        badge.textContent = shield ? `盾 ${directionArrow(shield.x, shield.y)}` : "破绽";
        badge.setAttribute("aria-hidden", "true");
        tile.append(badge);
      }
      if (canSwitch || (usingLight && attackable) || (flank && reachable)) {
        const badge = document.createElement("span");
        badge.className = "light-marker";
        badge.setAttribute("aria-hidden", "true");
        badge.textContent = canSwitch ? "换" : flankTarget ? "定" : attackable ? "绕" : "落";
        tile.append(badge);
      }
      if (teleportable || (teleportTarget && reachable) || canReceiveEmber || embers) {
        const badge = document.createElement("span");
        badge.className = canReceiveEmber || embers ? "spell-marker ember-marker" : "spell-marker";
        badge.setAttribute("aria-hidden", "true");
        badge.textContent = canReceiveEmber ? "传" : embers ? "余火" : teleportChosen || landingChosen ? "定" : teleportable ? "选" : "落";
        tile.append(badge);
      }
      if (pressure || warriorSelectable || burns) {
        const badge = document.createElement("span");
        badge.className = "warrior-marker";
        badge.setAttribute("aria-hidden", "true");
        badge.textContent = [burns && `火−${splash.power}`, pressure && `${forecast.damage}伤·阵+${pressure}`].filter(Boolean).join(" ") || (unit === warriorTarget?.hero ? "定" : "选");
        tile.append(badge);
      }
      if (wall) tile.append(sprite("rock", "board-sprite rock"));
      if (unit) {
        const figure = document.createElement("span");
        figure.className = `figure ${ally ? "friendly" : "hostile"}${unit.type === stageBoss ? " boss-figure" : ""}`;
        figure.append(sprite(unit.type, "board-sprite"));
        figure.insertAdjacentHTML("beforeend", pips(unit.hp, meta.hp));
        tile.append(figure);
      }
    });
    if (planning && inspected) {
      const info = [];
      if (landing) info.push(`走到 ${E.positionName(landing.x, landing.y)} 后${attacks.length ? "可攻击" + attacks.map((e) => E.MONSTERS[e.type].name).join("、") : "没有射程内的目标"}`);
      const enemy = attacks.find((e) => e.x === inspected.x && e.y === inspected.y);
      const preview = previews.get(enemy);
      if (preview) {
        info.push(`预计造成 ${preview.damage} 点伤害${preview.pressure ? `（含压阵 +${preview.pressure}）` : ""}`);
        if (preview.splash) info.push(`余火波及 ${preview.splash.affected.length} 名敌人`);
      }
      const occupant = E.occupant(boardState, inspected.x, inspected.y);
      if (occupant && E.MONSTERS[occupant.type]) {
        const prepared = intents.filter((i) => i.id === occupant.id);
        for (const i of prepared) info.push(i.kind === "move" ? `准备移动到 ${E.positionName(i.cells[0].x, i.cells[0].y)}`
          : `${i.verb} ${i.damage} 伤 · ${i.cells.map((p) => E.positionName(p.x, p.y)).join("、")}`);
      }
      const incoming = intents.filter((i) => i.kind === "attack" && i.cells.some((p) => p.x === inspected.x && p.y === inspected.y));
      if (incoming.length) info.push(incoming.map((i) => intentLabel(boardState, i)).join("；"));
      if (!info.length) info.push("此格没有攻击预告");
      return `预览 ${E.positionName(inspected.x, inspected.y)} · ${info.join("。")}。`;
    }
    if (confirmEmber) return "余火范围已标出。再点一次该敌人攻击，或点其他格更改选择。";
    if (boardState.flashCast) return "闪现施法。点描边的敌人发一道火球，也可以跳过。";
    if (spreadTargets.length) return "点带「传」的敌人传递余火。棋子上的「余火」可由队友引爆。";
    if (warriorTarget) {
      if (boardState.warriorMove.kind === "claim") return "踏阵。点高亮空格移动，或选择留在原地。";
      return `借势。点高亮空格让${E.HEROES[warriorTarget.hero.type].name}移动。${warriorOptions.length > 1 ? "也可以切换队员。" : ""}`;
    }
    if (teleportPick?.landing) return "落点已选定。在指挥面板选择只传队友，或让法师跟进。";
    if (teleportTarget) return `已选${E.HEROES[teleportTarget.hero.type].name}。点带「落」的空格传送。`;
    if (teleportOptions) return "点带「选」的队员，再选落脚格。";
    if (flank) return `已选${E.MONSTERS[flank.enemy.type].name}。点带「落」的空格，落地后会攻击它。`;
    if (lightOptions) {
      const choices = [
        moves.length && "点高亮空格移动",
        lightOptions.swaps.length && "点「换」交换站位",
        lightOptions.flanks.length && "点「绕」选择敌人",
      ].filter(Boolean);
      return choices.length ? `${choices.join("，")}。` : "这名队员没有可用的轻装目标，可以切换队员。";
    }
  }

  function selectionPanel() {
    control.innerHTML = `
      <div class="section-heading"><h2>选择小队</h2><span class="count-label">${roles.length} / 2</span></div>
      <p class="section-copy">选两名队员。每回合共用行动次数。</p>
      <div class="roster">${Object.entries(E.HEROES).map(([id, hero]) => `<button class="role-option" type="button" data-action="role:${id}" aria-pressed="${roles.includes(id)}">
        <span class="portrait" data-art="${id}"></span>
        <span class="role-text"><strong>${hero.name}</strong><small>${hero.gear} · ${hero.detail}</small></span>
        <span class="check" aria-hidden="true">${roles.includes(id) ? "✓" : ""}</span>
      </button>`).join("")}</div>
      ${button("start", "前往布阵 <span aria-hidden='true'>→</span>", "primary wide", roles.length !== 2)}
      <div class="tier-table selection-tiers" aria-label="停牌与行动次数">${tiers()}</div>
    `;
    control.querySelectorAll("[data-art]").forEach((slot) => slot.append(sprite(slot.dataset.art)));
  }

  function deploymentPanel() {
    control.innerHTML = `
      <div class="section-heading"><h2>战前布阵</h2></div>
      <p class="section-copy">选中一名队员，再点击后两排的亮格来摆放。就位后开战发牌。</p>
      ${button("battle", "开战 <span aria-hidden='true'>→</span>", "primary wide", Boolean(intro))}
    `;
  }

  function tiers(active = -1) {
    return [
      ["≤ 16", "1 步", 1], ["17–20", "2 步", 2], ["21", "3 步", 3],
    ].map(([label, count, number]) => `<span class="${active === number ? "hit-tier" : ""}"><b>${label}</b><small>${count}</small></span>`).join("");
  }

  function cardMarkup(card, index, swappable = false, marked = false) {
    const rank = E.rankName(card.rank);
    const tag = swappable ? "button" : "span";
    return `<${tag}${swappable ? ` type="button" data-action="swap-card:${index}"` : ""} class="card ${"♥♦".includes(card.suit) ? "red" : ""}${marked ? " marked-card" : ""}" aria-label="${swappable || marked ? "换掉 " : ""}${card.suit} ${rank}">
      <span class="card-rank">${rank}</span><span class="card-suit">${card.suit}</span><span class="card-index" aria-hidden="true">${rank}</span>
    </${tag}>`;
  }

  function likelihoodLabel(count, total) {
    if (count === 0) return "无机会";
    if (count === total) return "确定";
    const chance = count / total;
    if (chance < 0.25) return "较低";
    if (chance < 0.5) return "中等";
    if (chance < 0.75) return "较高";
    return "很高";
  }

  function actionChanceMarkup() {
    const chances = E.nextActionChances(state);
    if (!chances?.total) return "";
    const { counts, total } = chances;
    return `<div class="chance-panel" aria-label="下一张牌能带来的行动次数">
      <p>下一张牌 · 大致机会</p>
      <div class="chance-grid">${counts.map((count, index) => `<div class="chance-result">
        <span>${index + 1} 步</span><strong>${likelihoodLabel(count, total)}</strong>
      </div>`).join("")}</div>
    </div>`;
  }

  function tableBonuses(drawing, acting) {
    const bonuses = [];
    if (drawing && state.lightUses && E.handValue(state.hand).total <= 16) bonuses.push("停牌后可发动轻装");
    if ((drawing && E.pairReady(state)) || (acting && state.pairBonus)) bonuses.push("对子 · 首次攻击伤害 +1");
    if (acting && state.sunderReady) bonuses.push("断岳 · 战士下次攻击伤害 +1");
    return bonuses.length ? `<p class="table-bonuses">${bonuses.join(" / ")}</p>` : "";
  }

  function swapOfferMarkup({ index, cards }, currentTotal) {
    const original = state.hand[index];
    const outcomes = cards.map((card) => {
      const hand = state.hand.slice();
      hand[index] = card;
      return E.handValue(hand).total;
    });
    return `
      <div class="swap-offer">
        <p>准备换掉 ${E.rankName(original.rank)}${original.suit}。选一张换入，或保留原手牌。</p>
        <div class="button-row">${cards.map((card, choice) => {
          const total = outcomes[choice];
          const steps = E.actionsFor(total);
          return button(`swap-pick:${choice}`, `${cardMarkup(card)}
            <span class="swap-outcome"><strong>${total} 点</strong><small>${steps ? `${steps} 步` : "爆牌"}</small></span>`,
            `secondary swap-option${steps ? "" : " busted"}`);
        }).join("")}</div>
        ${button("swap-skip", `保留手牌 · ${currentTotal} 点`, outcomes.every((total) => total > 21) ? "primary wide" : "secondary wide")}
        <p class="swap-cost">换入或保留手牌，都会消耗一次换牌机会。</p>
      </div>
    `;
  }

  function mageActionMarkup() {
    if (state.flashCast) return button("flash-skip", "跳过闪现施法", "secondary wide");
    const spread = state.emberSpreads[0];
    if (spread) {
      const count = Math.min(spread.remaining, E.emberSpreadTargets(state).length);
      return `<p class="table-bonuses">传火 · 还能选择 ${count} 个高亮的敌人</p>${button("ember-skip", "结束传火", "secondary wide")}`;
    }
    if (!state.upgrades.includes("teleport")) return "";
    const landing = teleportPick?.landing;
    if (landing) {
      return `<p class="table-bonuses">落点 ${E.positionName(landing.x, landing.y)} · 法师要跟进吗？</p>
        <div class="button-row">${button("teleport-alone", "只传队友")}${button("teleport-follow", "法师跟进", "primary")}</div>
        ${button("teleport-mode", "取消传送", "quiet")}`;
    }
    const destination = E.teleportReturn(state);
    const label = teleportPick ? "取消传送" : `传送 · 余 ${state.teleportUses} 次`;
    return `<div class="peek-row">${button("teleport-mode", label, teleportPick ? "secondary" : "quiet", !teleportPick && !E.teleportOptions(state).length)}
      ${destination && !teleportPick ? button("teleport-return", `折返 ${E.positionName(destination.x, destination.y)}`, "quiet") : ""}</div>`;
  }

  function warriorActionMarkup() {
    const options = E.warriorMoveOptions(state);
    const active = selectedWarriorMove(options);
    const claim = state.warriorMove.kind === "claim";
    return `
      <p class="table-bonuses">${claim ? "踏阵 · 战士可免费移动" : `借势 · ${E.HEROES[active.hero.type].name}可免费移动`}</p>
      ${options.length > 1 ? `<div class="button-row">${options.map(({ hero }) =>
        button(`warrior-pick:${hero.id}`, `移动${E.HEROES[hero.type].name}`, hero === active.hero ? "primary" : "secondary")).join("")}</div>` : ""}
      ${button("warrior-skip", "留在原地", options.length > 1 ? "quiet" : "secondary wide")}
    `;
  }

  function combatPanel() {
    const { total, soft } = E.handValue(state.hand);
    const drawing = state.phase === "draw" && !state.swapOffer;
    const acting = state.phase === "act";
    const selectingMageAction = acting && (state.flashCast || state.emberSpreads.length || teleportPick);
    const selectingWarriorAction = acting && !selectingMageAction && state.warriorMove;
    const bust = state.outcome === "bust";
    const showSwap = drawing && (state.upgrades.includes("swap") || state.swapUses > 0);
    const swappable = choosingSwap && E.canSwap(state);
    const showPeek = drawing && (state.upgrades.includes("peek") || state.peekUses > 0);
    const canViewChances = state.chancePreview === "ready";
    const status = state.swapOffer ? "二选一换牌" : drawing ? "等待停牌" : acting ? `剩余 ${state.actions} 步` : bust ? "爆牌 · 0 步" : "小队行动结束";
    const end = button("end", "结束行动", "secondary wide");
    const light = E.lightReady(state)
      ? button("light-mode", usingLight ? "取消轻装" : `轻装 · 余 ${state.lightUses} 次`, "primary")
      : "";
    control.innerHTML = `
      <div class="section-heading"><h2>本轮手牌</h2><span class="count-label ${bust ? "busted" : ""}" role="status">${status}</span></div>
      <div class="hand-table">
        <div class="cards" aria-label="手牌">${state.hand.map((card, index) => cardMarkup(card, index, swappable, state.swapOffer?.index === index)).join("")}</div>
        <div class="hand-total ${bust ? "busted" : total === 21 ? "jackpot" : ""}">
          <strong>${total}</strong><small>${soft ? "软手牌" : "点"}</small>
        </div>
      </div>
      <div class="tier-table" aria-label="停牌与行动次数">${tiers(E.actionsFor(total))}</div>
      ${drawing ? actionChanceMarkup() : ""}
      ${tableBonuses(drawing, acting)}
      ${drawing ? `<div class="button-row">${button("hit", "要牌 <kbd>H</kbd>")}${button("stand", "停牌 <kbd>S</kbd>", "primary")}</div>` : ""}
      ${acting && !selectingMageAction && !selectingWarriorAction ? (light ? `<div class="button-row">${light}${end}</div>` : end) : ""}
      ${acting ? (selectingWarriorAction ? warriorActionMarkup() : mageActionMarkup()) : ""}
      ${state.phase === "enemy" ? '<p class="phase-note" role="status">敌人正在按预告行动…</p>' : ""}
      ${state.phase === "between" ? button("next", "下一回合 <span aria-hidden='true'>→</span>", "primary wide") : ""}
      ${drawing ? `<div class="peek-row">
        ${button("chances", canViewChances ? "查看机会 · 余 1 次" : "机会已查看", "quiet", !canViewChances)}
        ${showPeek ? button("peek", `看牌 · 余 ${state.peekUses} 次`, "quiet", !state.peekUses || state.revealed.length > 0) : ""}
        ${showSwap ? button("swap-mode", swappable ? "取消换牌" : `${state.upgrades.includes("chooseSwap") ? "二选一换牌" : "换牌"} · 余 ${state.swapUses} 次`, "quiet", !E.canSwap(state)) : ""}
      </div>` : ""}
      ${drawing && state.revealed.length ? `<div class="peek-result" role="status">${state.revealed.map((card, index) => `
        <span>${index === 0 ? "下一张" : "再下一张"} <strong>${E.rankName(card.rank)}${card.suit}</strong></span>`).join("")}</div>` : ""}
      ${swappable ? '<p class="table-bonuses">点击一张想换掉的手牌。</p>' : ""}
      ${drawing && showSwap && state.swapUses > 0 && !E.canSwap(state)
        ? '<p class="swap-cost">换牌可留到后续回合的两张起手牌。</p>' : ""}
      ${state.swapOffer ? swapOfferMarkup(state.swapOffer, total) : ""}
      <p class="control-foot">${drawing && !state.deck.length ? "下次抽牌前洗回弃牌" : `余牌 ${state.deck.length} 张`} <span>超过 21 点即爆牌</span></p>
    `;
  }

  function rewardPanel(stage) {
    const title = stage.chapterEnd ? "首领战升级" : "战后升级";
    const choosingTable = pendingSquadReward !== null;
    const choices = choosingTable ? state.rewardChoices.table : state.rewardChoices.squad;
    const heading = choosingTable ? "牌桌技能 · 二选一" : "兵种技能 · 三选一";
    control.innerHTML = `
      <div class="section-heading"><h2>${title}</h2><span class="count-label">${choosingTable ? 2 : 1} / 2</span></div>
      <p class="section-copy">${choosingTable ? `已选「${E.UPGRADES[pendingSquadReward].name}」。选好牌桌技能后，两项奖励一起带入下一战。` : "先选一项兵种技能，再选一项牌桌技能。"}</p>
      <h3 class="reward-group">${heading}</h3>
      <div class="roster">${choices.map((id) => {
          const { icon, name, detail, tier, supply } = E.UPGRADES[id];
          const branches = E.SKILL_BRANCHES[id];
          const label = tier ? `${"一二三"[tier - 1]}级` : supply ? "下场生效" : "";
          return `<button type="button" class="role-option reward-option" data-action="upgrade:${id}">
            <span class="portrait" data-art="${icon}"></span>
            <span class="role-text"><strong>${name} ${label ? `<span class="reward-tier">${label}</span>` : ""}</strong><small>${detail}</small>
            ${branches ? `<small>解锁进奖励池 ${branches.map((node) => E.UPGRADES[node].name).join(" / ")}</small>` : ""}</span>
            <span class="reward-arrow" aria-hidden="true">→</span>
          </button>`;
        }).join("")}</div>
      ${choosingTable ? button("reselect-squad", "重选兵种技能", "quiet") : ""}
    `;
    control.querySelectorAll("[data-art]").forEach((slot) => slot.append(abilityIcon(slot.dataset.art)));
  }

  function resultPanel() {
    const won = state.phase === "won";
    control.innerHTML = `
      <div class="section-heading"><h2>${won ? "征程胜利" : "小队落败"}</h2></div>
      <p class="section-copy">${won ? "烬王已被击倒，小队赢下了三大关的九场战斗。" : `小队在 ${E.STAGES[state.stage].code} ${E.STAGES[state.stage].name} 倒下了。`}</p>
      ${button("roster", "重新编队 <span aria-hidden='true'>→</span>", "primary wide")}
    `;
  }

  function chapterPanel(stage) {
    const next = E.STAGES[state.stage + 1];
    control.innerHTML = `
      <div class="section-heading"><h2>${E.CHAPTERS[stage.chapter].name}已通关</h2></div>
      <p class="section-copy">下一场是 ${next.code} ${next.name}。出发时每位队员回复 ${state.nextSupplies.includes("fieldDressing") ? 3 : 2} 点生命。</p>
      ${button("chapter", `进入${E.CHAPTERS[next.chapter].name}`, "primary wide")}
    `;
  }

  function renderSquad() {
    squad.hidden = !state;
    report.hidden = !state;
    if (!state) return;
    squad.innerHTML = `
      <div class="section-heading"><h2>小队</h2><span class="count-label">${state.heroes.filter((hero) => hero.hp).length} / 2</span></div>
      <div class="squad-list">${state.heroes.map((hero) => {
        const meta = E.HEROES[hero.type];
        return `<button type="button" class="squad-unit" data-hero="${hero.id}" aria-pressed="${hero.id === selected}"${hero.hp ? "" : " disabled"}>
          <span class="portrait" data-art="${hero.type}"></span><span class="role-text"><strong>${meta.name}</strong><small>${hero.hp ? (state.phase === "deploy" ? `站位 ${E.positionName(hero.x, hero.y)}` : `伤害 ${meta.damage} · 射程 ${meta.range}`) : "已倒下"}</small></span>
          ${pips(hero.hp, meta.hp)}
        </button>`;
      }).join("")}</div>
    `;
    squad.querySelectorAll("[data-art]").forEach((slot) => slot.append(sprite(slot.dataset.art, "small-sprite")));
    report.innerHTML = `<details${report.querySelector("details")?.open ? " open" : ""}><summary>战报 <span>${state.history[0] ?? ""}</span></summary>
      <ul>${state.history.slice(1).map((message) => `<li>${message}</li>`).join("")}</ul></details>`;
  }

  function renderUpgrades() {
    upgrades.hidden = !state;
    if (!state) {
      upgrades.open = false;
      return;
    }
    const chosen = [...state.upgrades, ...state.activeSupplies, ...state.nextSupplies];
    const count = chosen.length;
    upgradeCount.textContent = `${count} 项`;
    upgradeEmpty.hidden = count > 0;
    upgradeList.hidden = count === 0;
    upgradeList.innerHTML = chosen.map((id) => {
      const { name, detail } = E.UPGRADES[id];
      return `<li><strong>${name}</strong><span>${detail}</span></li>`;
    }).join("");
  }

  function renderEnemies(stage) {
    enemyPanel.hidden = !state;
    if (!state) {
      enemyPanel.open = false;
      return;
    }
    const roster = new Map();
    for (const [type] of stage.enemies) roster.set(type, (roster.get(type) ?? 0) + 1);
    const reinforcement = stage.reinforcement;
    if (reinforcement && !roster.has(reinforcement.type)) roster.set(reinforcement.type, 0);

    byId("enemy-type-count").textContent = `${roster.size} 种`;
    enemyList.innerHTML = [...roster].map(([type, count]) => {
        const monster = E.MONSTERS[type];
        const numbers = [count > 1 ? `×${count}` : "", reinforcement?.type === type ? `第 ${reinforcement.round} 回合有援兵` : ""].filter(Boolean).join(" · ");
        const attack = monster.range ? `${monster.verb} ${monster.damage} 点伤害 · 射程 ${monster.range} 格` : `${monster.verb} ${monster.damage} 点伤害`;
        const shield = monster.shield ? "盾朝下、左或右，每轮随机。从盾面正前方打来时，伤害减 1。" : "";
        const description = [shield, monster.detail].filter(Boolean).join("");
        return `<li class="enemy-entry">
          <span class="portrait" data-art="${type}"></span>
          <div class="enemy-info">
            <div class="enemy-name"><strong>${monster.name}</strong>${numbers ? `<span>${numbers}</span>` : ""}</div>
            <p class="enemy-stats">${monster.hp} 格血 · ${attack}</p>
            <p class="enemy-detail">${description}</p>
          </div>
        </li>`;
      }).join("");
    enemyList.querySelectorAll("[data-art]").forEach((slot) => slot.append(sprite(slot.dataset.art, "small-sprite")));
  }

  function checkBossIntro(stage) {
    if (intro && (state !== lastIntroRun || state?.phase !== "deploy" || state.stage !== lastIntroStage)) intro.close(false);
    if (!stage.boss || state?.phase !== "deploy" || (lastIntroRun === state && lastIntroStage === state.stage)) return;
    lastIntroRun = state;
    lastIntroStage = state.stage;
    const boss = state.enemies.find((e) => e.type === stage.boss);
    const target = tiles[E.key(boss.x, boss.y)].querySelector(".boss-figure .sprite");
    if (!target || !board.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const overlay = document.createElement("button");
    overlay.type = "button";
    overlay.className = "boss-intro";
    const name = E.MONSTERS[boss.type].name;
    overlay.setAttribute("aria-label", `${name}登场，点击跳过`);
    const portrait = sprite(boss.type, "intro-portrait");
    const caption = document.createElement("strong");
    caption.className = "intro-name";
    caption.textContent = name;
    overlay.append(portrait, caption);
    board.append(overlay);
    board.classList.add("introducing");
    const src = portrait.getBoundingClientRect();
    const dst = target.getBoundingClientRect();
    const dx = dst.left + dst.width / 2 - src.left - src.width / 2;
    const dy = dst.top + dst.height / 2 - src.top - src.height / 2;
    const scale = dst.width / src.width;
    const end = `translate(${dx}px,${dy}px) scale(${scale})`;
    const opts = { duration: 1900, fill: "forwards", easing: "ease-in-out" };
    const flight = portrait.animate([
      { opacity: 0, transform: "scale(.85)", filter: "brightness(.10) drop-shadow(1px 0 0 #b7a273)" },
      { opacity: 1, transform: "scale(1)", filter: "brightness(.16) drop-shadow(1px 0 0 #b7a273)", offset: .14 },
      { opacity: 1, transform: "scale(1)", filter: "brightness(.30) drop-shadow(1px 0 0 #b7a273)", offset: .54 },
      { opacity: 1, transform: end, filter: "brightness(1)", offset: .96 },
      { opacity: 1, transform: end, filter: "brightness(1)" },
    ], opts);
    caption.animate([{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .49 }, { opacity: 0, offset: .66 }, { opacity: 0 }], opts);
    overlay.animate([{ backgroundColor: "#11180ec7" }, { backgroundColor: "#11180ec7", offset: .53 }, { backgroundColor: "transparent" }], opts);
    function close(refresh = true) {
      if (intro?.close !== close) return;
      intro = null;
      window.removeEventListener("resize", skip);
      flight.cancel();
      overlay.remove();
      board.classList.remove("introducing");
      if (refresh && state === lastIntroRun && state.phase === "deploy") {
        deploymentPanel();
        const landed = tiles[E.key(boss.x, boss.y)].querySelector(".boss-figure .sprite");
        const landing = boss.type === "king" ? [{filter:"brightness(1.65)"},{filter:"brightness(1)"}]
          : [{transform: boss.type === "warden" ? "translateY(-5%)" : "scale(1.06,.94)"},{transform:"none"}];
        landed?.animate(landing, { duration: 200 });
      }
    }
    function skip() { close(); }
    intro = { close };
    overlay.addEventListener("click", skip);
    window.addEventListener("resize", skip);
    flight.finished.then(skip, () => {});
  }

  function render() {
    const stage = E.STAGES[state?.stage ?? 0];
    const preview = state ?? E.createRun(roles, () => 0.8);
    document.body.dataset.chapter = String(stage.chapter + 1);
    renderRoute(state?.phase === "won" ? E.CHAPTERS.length : stage.chapter);
    byId("stage-number").textContent = stage.chapterEnd ? `${stage.code} · 首领战` : stage.code;
    byId("stage-name").textContent = stage.name;
    const objective = byId("objective");
    objective.hidden = !state;
    objective.textContent = stage.boss ? `胜利条件 · 击败${E.MONSTERS[stage.boss].name}` : "胜利条件 · 消灭全部敌人";
    byId("round-info").textContent = state?.round ? `第 ${state.round} 回合` : `${E.SIZE} × ${E.SIZE} 棋盘`;
    byId("reposition-legend").hidden = state?.phase !== "deploy";
    byId("combat-legend").hidden = state?.phase === "deploy";
    byId("reset-button").hidden = !state;
    developerButton.disabled = !state || animating;
    developerClearButton.disabled = !state || animating || !E.canClearEnemies(state);
    const hints = {
      deploy: "亮格可以布阵。点击棋盘或小队栏中的队员切换。",
      draw: "点队员预览行动，点亮格试算走位，点敌人查看伤害。停牌后可行动。",
      act: "点队员切换，点击高亮的空格移动，或点击描边的敌人攻击。",
      enemy: "敌人的攻击会命中仍站在危险格的小队成员。",
      between: "敌方行动已结算。",
      reward: "战后升级可获得一项兵种奖励和一项牌桌奖励。",
      chapterClear: "整备小队，准备进入下一大关。",
      won: `${E.CHAPTERS.map(({ name }) => name).join("、")}已全部攻下。`,
      lost: "小队的两名队员都已倒下。",
    };
    const skillHint = renderBoard(preview);
    checkBossIntro(stage);
    const hint = byId("board-hint");
    const message = skillHint ?? (state ? hints[state.phase] : "配好两名队员，即可进入布阵。");
    if (hint.textContent !== message) hint.textContent = message;
    if (!state) selectionPanel();
    else if (state.phase === "deploy") deploymentPanel();
    else if (state.phase === "reward") rewardPanel(stage);
    else if (state.phase === "chapterClear") chapterPanel(stage);
    else if (state.phase === "won" || state.phase === "lost") resultPanel();
    else combatPanel();
    renderSquad();
    renderEnemies(stage);
    renderUpgrades();
  }

  function update() {
    clearTimeout(timer);
    inspected = null;
    plannedStep = null;
    confirmEmber = null;
    if (!state || !E.canSwap(state)) choosingSwap = false;
    if (!state || !E.lightReady(state)) {
      usingLight = false;
      flankEnemy = null;
    }
    if (teleportPick && (!state || !E.teleportOptions(state).length)) teleportPick = null;
    if (!state?.warriorMove) warriorPick = null;
    if (state && !state.heroes.some((hero) => hero.id === selected && hero.hp)) {
      selected = state.heroes.find((hero) => hero.hp)?.id;
    }
    render();
    if (state?.phase === "enemy") {
      timer = setTimeout(() => {
        E.resolveEnemies(state);
        void presentEffects();
      }, state.outcome === "bust" ? 720 : 250);
    } else if (state?.phase === "between") {
      timer = setTimeout(() => {
        E.startRound(state);
        update();
      }, 1100);
    }
  }

  async function presentEffects() {
    const run = state;
    const effects = run.effects.splice(0);
    if (effects.length) {
      animating = true;
      developerButton.disabled = true;
      developerClearButton.disabled = true;
      try {
        await playEffects(board, tiles, flash, effects, () => state === run);
      } finally {
        if (state === run) {
          animating = false;
          update();
        }
      }
    } else {
      update();
    }
  }

  function onTile(x, y) {
    if (!state || animating || intro) return;
    const unit = E.occupant(state, x, y);
    if (state.phase === "draw") {
      if (state.swapOffer) return;
      if (unit && E.HEROES[unit.type]) {
        selected = unit.id;
        plannedStep = null;
      } else if (!unit) {
        const active = state.heroes.find((h) => h.id === selected);
        plannedStep = E.targetsFor(state, active, true).moves.find((p) => p.x === x && p.y === y) ?? null;
      }
      inspected = { x, y };
      render();
      return;
    }
    const actor = state.heroes.find((h) => h.id === selected);
    if (!usingLight && !teleportPick && !state.warriorMove && !state.emberSpreads.length &&
        E.targetsFor(state, actor).attacks.includes(unit) && E.attackPreview(state, actor, unit).splash?.affected.length && confirmEmber !== unit.id) {
      confirmEmber = unit.id;
      render();
      return;
    }
    confirmEmber = null;
    if (state.flashCast) {
      if (unit && E.resolveFlashCast(state, unit.id)) void presentEffects();
      return;
    }
    if (state.emberSpreads.length) {
      if (unit && E.resolveEmberSpread(state, unit.id)) update();
      return;
    }
    if (state.warriorMove) {
      const options = E.warriorMoveOptions(state);
      if (options.some(({ hero }) => hero === unit)) {
        warriorPick = unit.id;
        render();
      } else {
        const choice = selectedWarriorMove(options);
        if (choice && E.resolveWarriorMove(state, choice.hero.id, x, y)) void presentEffects();
      }
      return;
    }
    if (teleportPick) {
      const options = E.teleportOptions(state);
      if (options.some(({ hero }) => hero === unit)) {
        teleportPick = { heroId: unit.id };
        render();
        return;
      }
      const option = options.find(({ hero }) => hero.id === teleportPick.heroId);
      if (option?.landings.some((point) => point.x === x && point.y === y)) {
        teleportPick.landing = { x, y };
        if (option.hero.type !== "mage" && state.upgrades.includes("followTeleport")) render();
        else if (confirmTeleport()) update();
      }
      return;
    }
    if (usingLight) {
      const hero = state.heroes.find(({ id }) => id === selected);
      if (E.lightOptions(state, hero).flanks.some(({ enemy }) => enemy === unit)) {
        flankEnemy = flankEnemy === unit.id ? null : unit.id;
        render();
        return;
      }
      if (E.actLight(state, selected, x, y, flankEnemy)) {
        void presentEffects();
        return;
      }
      if (unit && E.HEROES[unit.type]) {
        selected = unit.id;
        flankEnemy = null;
        render();
      }
      return;
    }
    if (unit && E.HEROES[unit.type]) {
      selected = unit.id;
      render();
    } else if (E.deploy(state, selected, x, y) || E.act(state, selected, x, y)) {
      void presentEffects();
    }
  }

  function confirmTeleport(follow = false) {
    const landing = teleportPick?.landing;
    if (!landing || !E.teleportHero(state, teleportPick.heroId, landing.x, landing.y, follow)) return false;
    teleportPick = null;
    return true;
  }

  function reset() {
    roles = defaultRoles.slice();
    selected = roles[0];
    state = null;
    pendingSquadReward = null;
    animating = false;
    update();
  }

  control.addEventListener("click", (event) => {
    if (animating) return;
    const source = event.target.closest("[data-action]");
    if (!source) return;
    const { action } = source.dataset;
    const [verb, id] = action.split(":");
    switch (verb) {
      case "role":
        if (roles.includes(id)) roles = roles.filter((role) => role !== id);
        else roles = [...roles.slice(-1), id];
        break;
      case "start":
        if (roles.length !== 2) return;
        state = E.createRun(roles);
        selected = roles[0];
        break;
      case "battle": if (!intro) E.beginBattle(state); break;
      case "hit": E.hit(state); break;
      case "stand": E.stand(state); break;
      case "chances": E.viewActionChances(state); break;
      case "peek": E.peek(state); break;
      case "swap-mode":
        if (E.canSwap(state)) choosingSwap = !choosingSwap;
        break;
      case "swap-card":
        if (choosingSwap && E.swapCard(state, Number(id))) choosingSwap = false;
        break;
      case "swap-pick": E.resolveSwap(state, Number(id)); break;
      case "swap-skip": E.resolveSwap(state, null); break;
      case "light-mode":
        if (E.lightReady(state)) usingLight = !usingLight;
        flankEnemy = null;
        break;
      case "teleport-mode":
        if (teleportPick) teleportPick = null;
        else if (E.teleportOptions(state).length) teleportPick = { heroId: null };
        usingLight = false;
        flankEnemy = null;
        break;
      case "teleport-alone": confirmTeleport(); break;
      case "teleport-follow": confirmTeleport(true); break;
      case "teleport-return":
        if (E.returnMage(state)) {
          usingLight = false;
          flankEnemy = null;
        }
        break;
      case "flash-skip": E.resolveFlashCast(state, null); break;
      case "ember-skip": E.resolveEmberSpread(state, null); break;
      case "warrior-pick": warriorPick = id; break;
      case "warrior-skip": E.resolveWarriorMove(state, null); break;
      case "end": E.endTurn(state); break;
      case "next":
        if (state.phase === "between") E.startRound(state);
        break;
      case "upgrade":
        if (state?.phase !== "reward") return;
        if (pendingSquadReward === null && state.rewardChoices.squad.includes(id)) pendingSquadReward = id;
        else if (E.chooseUpgrade(state, pendingSquadReward, id)) pendingSquadReward = null;
        break;
      case "reselect-squad": pendingSquadReward = null; break;
      case "chapter": E.continueChapter(state); break;
      case "roster": reset(); return;
      default: return;
    }
    update();
    if ((verb === "upgrade" || verb === "reselect-squad") && state.phase === "reward") {
      control.querySelector(".reward-option")?.focus({ preventScroll: true });
    } else if (verb === "swap-mode" && choosingSwap) {
      control.querySelector('button.card')?.focus({ preventScroll: true });
    } else if (verb === "swap-card" && state?.swapOffer) {
      control.querySelector('[data-action="swap-skip"]')?.focus({ preventScroll: true });
    } else {
      control.querySelector(`[data-action="${action}"]:not(:disabled)`)?.focus({ preventScroll: true });
    }
  });
  squad.addEventListener("click", (event) => {
    if (animating) return;
    const unit = event.target.closest("[data-hero]");
    if (!unit) return;
    selected = unit.dataset.hero;
    inspected = null;
    plannedStep = null;
    confirmEmber = null;
    if (state?.warriorMove && E.warriorMoveOptions(state).some(({ hero }) => hero.id === selected)) warriorPick = selected;
    flankEnemy = null;
    render();
    squad.querySelector(`[data-hero="${selected}"]`)?.focus({ preventScroll: true });
  });
  const treeGroups = { table: "牌桌", warrior: "战士", mage: "法师", shield: "盾兵", ranger: "游侠" };
  function renderSkills(group) {
    const choices = byId("tree-groups");
    choices.innerHTML = Object.entries(treeGroups).map(([id, name]) =>
      `<button type="button" class="quiet" data-tree="${id}" aria-pressed="${id === group}">${name}</button>`).join("");
    function branch(id, parent, depth) {
      const skill = E.UPGRADES[id];
      const children = E.SKILL_BRANCHES[id] ?? [];
      const owned = state?.upgrades.includes(id);
      const inSquad = group === "table" || state?.heroes.some((h) => h.type === group);
      const eligible = state && inSquad && (!parent || state.upgrades.includes(parent));
      const status = owned ? "已获得" : eligible ? "候选池" : "";
      return `<li class="tree-node${owned ? " owned" : ""}">
        <strong>${skill.name}</strong><small class="tree-tier">${["一级","二级","三级"][depth]}</small>
        ${status ? `<small class="tree-state">${status}</small>` : ""}
        <p>${skill.detail}</p>${children.length ? `<ul>${children.map((child) => branch(child, id, depth + 1)).join("")}</ul>` : ""}
      </li>`;
    }
    const extras = group === "table" ? ["pair", "reserveLight", "reservePeek", "reserveSwap"] : [`reserve-${group}`, "fieldDressing"];
    const content = byId("tree-content");
    content.innerHTML = `<h3>${treeGroups[group]}技能树</h3>` + E.GUIDE_ROOTS[group].map((id, index) => {
      const skill = E.UPGRADES[id];
      return `<details class="tree-route"${index === 0 ? " open" : ""}><summary>${skill.name}</summary>
        <ul class="tree-roots">${branch(id, null, 0)}</ul></details>`;
    }).join("") + `<details class="tree-route"><summary>其他奖励</summary><dl class="tree-extras">${extras.map((id) =>
      `<dt>${E.UPGRADES[id].name}</dt><dd>${E.UPGRADES[id].detail}</dd>`).join("")}</dl></details>`;
    content.scrollTop = 0;
  }
  byId("open-skills").addEventListener("click", () => {
    renderSkills("table");
    byId("skills").showModal();
  });
  byId("tree-groups").addEventListener("click", (event) => {
    const tab = event.target.closest("[data-tree]");
    if (!tab) return;
    renderSkills(tab.dataset.tree);
    byId("tree-groups").querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  });
  byId("help-button").addEventListener("click", () => byId("help").showModal());
  developerButton.addEventListener("click", () => {
    if (!state || animating) return;
    const phase = state.phase;
    if (!E.restoreSquad(state)) return;
    if (state.phase !== phase) update();
    else render();
  });
  developerClearButton.addEventListener("click", () => {
    if (!state || animating || !E.clearEnemies(state)) return;
    update();
  });
  byId("reset-button").addEventListener("click", () => byId("reset").showModal());
  byId("reset").addEventListener("close", () => {
    if (byId("reset").returnValue === "reset") reset();
    byId("reset").returnValue = "";
  });
  window.addEventListener("keydown", (event) => {
    if (intro && event.key === "Escape" && !document.querySelector("dialog[open]")) { intro.close(); return; }
    if (animating || event.ctrlKey || event.metaKey || event.altKey || document.querySelector("dialog[open]") || !state) return;
    if (event.key === "Escape" && (usingLight || state.swapOffer || teleportPick || state.flashCast || state.emberSpreads.length || state.warriorMove)) {
      usingLight = false;
      flankEnemy = null;
      teleportPick = null;
      if (state.swapOffer) E.resolveSwap(state, null);
      if (state.flashCast) E.resolveFlashCast(state, null);
      else if (state.emberSpreads.length) E.resolveEmberSpread(state, null);
      else if (state.warriorMove) E.resolveWarriorMove(state, null);
      update();
      return;
    }
    if (state.phase !== "draw") return;
    if (event.key === "Escape" && choosingSwap) {
      choosingSwap = false;
      update();
    }
    if (event.key.toLowerCase() === "h" && E.hit(state)) update();
    if (event.key.toLowerCase() === "s" && E.stand(state)) update();
  });

  render();
}());
