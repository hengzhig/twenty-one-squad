(function () {
  "use strict";

  const E = globalThis.SquadEngine;
  const { sprite } = globalThis.SquadArt;
  const byId = (id) => document.getElementById(id);
  const control = byId("control");
  const squad = byId("squad");
  const report = byId("report");
  const stageNumbers = ["第一战", "第二战", "最终战"];
  const defaultRoles = ["shield", "ranger"];
  let roles = defaultRoles.slice();
  let state = null;
  let selected = roles[0];
  let timer;
  const tiles = [];

  for (let y = 0; y < E.SIZE; y += 1) {
    for (let x = 0; x < E.SIZE; x += 1) {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.addEventListener("click", () => onTile(x, y));
      byId("board").append(tile);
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

  function renderRoute(stage) {
    byId("route").innerHTML = E.STAGES.map((entry, i) => `<li class="${i < stage ? "done" : i === stage ? "current" : ""}"${i === stage ? ' aria-current="step"' : ""}>
      <span class="route-node">${i < stage ? "✓" : String(i + 1).padStart(2, "0")}</span><span>${entry.name}</span>
    </li>`).join("");
  }

  function intentLabel(boardState, intent) {
    const owner = boardState.enemies.find(({ id }) => id === intent.id);
    if (intent.kind === "attack") {
      const enemy = E.MONSTERS[owner.type];
      return `${enemy.name}${enemy.verb}，${enemy.damage} 点伤害`;
    }
    return `${E.MONSTERS[owner.type].name}将移动到这里`;
  }

  function renderBoard(boardState) {
    const roundActive = state && ["draw", "act", "enemy"].includes(state.phase);
    const intents = roundActive ? state.intents.filter((intent) => state.enemies.some((enemy) => enemy.id === intent.id && enemy.hp)) : [];
    const active = state?.heroes.find((hero) => hero.id === selected && hero.hp);
    const positioning = state?.phase === "deploy";
    const { moves, attacks } = E.targetsFor(boardState, state ? active : null);
    tiles.forEach((tile, index) => {
      const x = index % E.SIZE;
      const y = Math.floor(index / E.SIZE);
      const unit = E.occupant(boardState, x, y);
      const wall = boardState.walls.has(index);
      const markers = intents.filter((intent) => intent.cells.some((cell) => cell.x === x && cell.y === y));
      const danger = markers.find((intent) => intent.kind === "attack");
      const advance = markers.find((intent) => intent.kind === "move");
      const reachable = moves.some((cell) => cell.x === x && cell.y === y);
      const deployable = positioning && E.canDeploy(boardState, x, y);
      const attackable = attacks.includes(unit);
      const ally = Boolean(unit && E.HEROES[unit.type]);
      const meta = unit && (E.HEROES[unit.type] ?? E.MONSTERS[unit.type]);
      tile.className = [
        "tile", `ground-${(index * 7 + y * 2) % 4}`, wall && "wall",
        danger && "danger", advance && "advance-mark", reachable && "reachable", deployable && "deployable",
        attackable && "attackable", ally && selected === unit.id && (positioning || state?.phase === "act") && "selected",
      ].filter(Boolean).join(" ");
      const label = [
        E.positionName(x, y), wall && "路障", meta && `${meta.name}，生命 ${unit.hp}/${meta.hp}`,
        deployable && "可以布阵", reachable && "可以移动", attackable && "可以攻击", ...markers.map((intent) => intentLabel(boardState, intent)),
      ].filter(Boolean).join(" · ");
      tile.title = label;
      tile.setAttribute("aria-label", label);
      const decoration = document.createElement("span");
      decoration.className = "grain";
      decoration.setAttribute("aria-hidden", "true");
      tile.replaceChildren(decoration);
      if (danger || advance || reachable || deployable) {
        const indicator = document.createElement("span");
        indicator.className = "indicator";
        indicator.setAttribute("aria-hidden", "true");
        if (danger) {
          indicator.textContent = "!";
        } else if (advance) {
          const owner = boardState.enemies.find(({ id }) => id === advance.id);
          indicator.textContent = x > owner.x ? "→" : x < owner.x ? "←" : y > owner.y ? "↓" : "↑";
        } else {
          indicator.textContent = "·";
        }
        tile.append(indicator);
      }
      if (wall) tile.append(sprite("rock", "board-sprite rock"));
      if (unit) {
        const figure = document.createElement("span");
        figure.className = `figure ${ally ? "friendly" : "hostile"}`;
        figure.append(sprite(unit.type, "board-sprite"));
        figure.insertAdjacentHTML("beforeend", pips(unit.hp, meta.hp));
        tile.append(figure);
      }
    });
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
      ${button("battle", "开战 <span aria-hidden='true'>→</span>", "primary wide")}
    `;
  }

  function tiers(active = -1) {
    return [
      ["≤ 16", "1 步", 1], ["17–20", "2 步", 2], ["21", "3 步", 3],
    ].map(([label, count, number]) => `<span class="${active === number ? "hit-tier" : ""}"><b>${label}</b><small>${count}</small></span>`).join("");
  }

  function cardMarkup(card) {
    const rank = E.rankName(card.rank);
    return `<div class="card ${"♥♦".includes(card.suit) ? "red" : ""}" aria-label="${card.suit} ${rank}">
      <span class="card-rank">${rank}</span><span class="card-suit">${card.suit}</span><span class="card-index" aria-hidden="true">${rank}</span>
    </div>`;
  }

  function combatPanel() {
    const { total, soft } = E.handValue(state.hand);
    const drawing = state.phase === "draw";
    const acting = state.phase === "act";
    const bust = state.outcome === "bust";
    const status = drawing ? "等待停牌" : acting ? `剩余 ${state.actions} 步` : bust ? "爆牌 · 0 步" : "小队行动结束";
    control.innerHTML = `
      <div class="section-heading"><h2>本轮手牌</h2><span class="count-label ${bust ? "busted" : ""}" role="status">${status}</span></div>
      <div class="hand-table">
        <div class="cards" aria-label="手牌">${state.hand.map(cardMarkup).join("")}</div>
        <div class="hand-total ${bust ? "busted" : total === 21 ? "jackpot" : ""}">
          <strong>${total}</strong><small>${soft ? "软手牌" : "点"}</small>
        </div>
      </div>
      <div class="tier-table" aria-label="停牌与行动次数">${tiers(E.actionsFor(total))}</div>
      ${drawing ? `<div class="button-row">${button("hit", "要牌 <kbd>H</kbd>")}${button("stand", "停牌 <kbd>S</kbd>", "primary")}</div>` : ""}
      ${acting ? button("end", "结束行动", "secondary wide") : ""}
      ${state.phase === "enemy" ? '<p class="phase-note" role="status">敌人正在按预告行动…</p>' : ""}
      ${state.phase === "between" ? button("next", "下一回合 <span aria-hidden='true'>→</span>", "primary wide") : ""}
      ${drawing && state.upgrades.includes("peek") ? `<div class="peek-row">${button("peek", `看牌 · 余 ${state.peekUses} 次`, "quiet", !state.peekUses || Boolean(state.revealed))}
        ${state.revealed ? `<span class="peek-result">下一张 ${E.rankName(state.revealed.rank)}${state.revealed.suit}</span>` : ""}</div>` : ""}
      <p class="control-foot">余牌 ${state.deck.length} 张 <span>超过 21 点即爆牌</span></p>
    `;
  }

  function rewardPanel() {
    control.innerHTML = `
      <div class="section-heading"><h2>战后升级</h2><span class="count-label">三选一</span></div>
      <p class="section-copy">选一项带入下一战。每位队员回复 2 点生命。</p>
      <div class="roster">${state.rewardChoices.map((id) => `<button type="button" class="role-option reward-option" data-action="upgrade:${id}">
        <span class="portrait" data-art="${E.UPGRADES[id].icon}"></span>
        <span class="role-text"><strong>${E.UPGRADES[id].name}</strong><small>${E.UPGRADES[id].detail}</small></span>
        <span class="reward-arrow" aria-hidden="true">→</span>
      </button>`).join("")}</div>
    `;
    control.querySelectorAll("[data-art]").forEach((slot) => slot.append(abilityIcon(slot.dataset.art)));
  }

  function resultPanel() {
    const won = state.phase === "won";
    control.innerHTML = `
      <div class="section-heading"><h2>${won ? "征程胜利" : "小队落败"}</h2></div>
      <p class="section-copy">${won ? "荒原领主已被击倒，小队赢下了全部三场战斗。" : `小队在${E.STAGES[state.stage].name}倒下了。`}</p>
      ${button("roster", "重新编队 <span aria-hidden='true'>→</span>", "primary wide")}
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
      ${state.upgrades.length ? `<ul class="upgrade-list" aria-label="已获得的升级">${state.upgrades.map((id) => `<li title="${E.UPGRADES[id].detail}">${E.UPGRADES[id].name}</li>`).join("")}</ul>` : ""}
    `;
    squad.querySelectorAll("[data-art]").forEach((slot) => slot.append(sprite(slot.dataset.art, "small-sprite")));
    report.innerHTML = `<details${report.querySelector("details")?.open ? " open" : ""}><summary>战报 <span>${state.history[0] ?? ""}</span></summary>
      <ul>${state.history.slice(1).map((message) => `<li>${message}</li>`).join("")}</ul></details>`;
  }

  function render() {
    const stage = state?.stage ?? 0;
    const preview = state ?? E.createRun(roles, () => 0.8);
    renderRoute(state?.phase === "won" ? E.STAGES.length : stage);
    byId("stage-number").textContent = stageNumbers[stage];
    byId("stage-name").textContent = E.STAGES[stage].name;
    byId("round-info").textContent = state?.round ? `第 ${state.round} 回合` : "5 × 5 棋盘";
    byId("reposition-legend").hidden = state?.phase !== "deploy";
    byId("combat-legend").hidden = state?.phase === "deploy";
    byId("reset-button").hidden = !state;
    const hints = {
      deploy: "亮格可以布阵。点击棋盘或小队栏中的队员切换。",
      draw: "先看敌人的预告，再决定要牌还是停牌。",
      act: "点队员切换，点亮起的空格移动，或点描边的敌人攻击。",
      enemy: "敌人的攻击会命中仍站在危险格的小队成员。",
      between: "敌方行动已结算。",
      reward: "选择一项本局升级，继续前进。",
      won: "三处据点已全部攻下。",
      lost: "小队的两名队员都已倒下。",
    };
    byId("board-hint").textContent = state ? hints[state.phase] : "配好两名队员，即可进入布阵。";
    renderBoard(preview);
    if (!state) selectionPanel();
    else if (state.phase === "deploy") deploymentPanel();
    else if (state.phase === "reward") rewardPanel();
    else if (state.phase === "won" || state.phase === "lost") resultPanel();
    else combatPanel();
    renderSquad();
  }

  function update() {
    clearTimeout(timer);
    if (state && !state.heroes.some((hero) => hero.id === selected && hero.hp)) {
      selected = state.heroes.find((hero) => hero.hp)?.id;
    }
    render();
    if (state?.phase === "enemy") {
      timer = setTimeout(() => {
        E.resolveEnemies(state);
        update();
      }, state.outcome === "bust" ? 850 : 480);
    } else if (state?.phase === "between") {
      timer = setTimeout(() => {
        E.startRound(state);
        update();
      }, 1100);
    }
  }

  function onTile(x, y) {
    if (!state) return;
    const unit = E.occupant(state, x, y);
    if (unit && E.HEROES[unit.type]) {
      selected = unit.id;
      render();
    } else if (E.deploy(state, selected, x, y) || E.act(state, selected, x, y)) {
      update();
    }
  }

  function reset() {
    roles = defaultRoles.slice();
    selected = roles[0];
    state = null;
    update();
  }

  control.addEventListener("click", (event) => {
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
      case "battle": E.beginBattle(state); break;
      case "hit": E.hit(state); break;
      case "stand": E.stand(state); break;
      case "peek": E.peek(state); break;
      case "end": E.endTurn(state); break;
      case "next":
        if (state.phase === "between") E.startRound(state);
        break;
      case "upgrade": E.chooseUpgrade(state, id); break;
      case "roster": reset(); return;
      default: return;
    }
    update();
    control.querySelector(`[data-action="${action}"]:not(:disabled)`)?.focus({ preventScroll: true });
  });
  squad.addEventListener("click", (event) => {
    const unit = event.target.closest("[data-hero]");
    if (!unit) return;
    selected = unit.dataset.hero;
    render();
    squad.querySelector(`[data-hero="${selected}"]`)?.focus({ preventScroll: true });
  });
  byId("help-button").addEventListener("click", () => byId("help").showModal());
  byId("reset-button").addEventListener("click", () => byId("reset").showModal());
  byId("reset").addEventListener("close", () => {
    if (byId("reset").returnValue === "reset") reset();
    byId("reset").returnValue = "";
  });
  window.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector("dialog[open]") || state?.phase !== "draw") return;
    if (event.key.toLowerCase() === "h" && E.hit(state)) update();
    if (event.key.toLowerCase() === "s" && E.stand(state)) update();
  });

  render();
}());
