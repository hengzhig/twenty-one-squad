(function () {
  "use strict";

  const ink = "#232921";
  const paper = "#ece0b5";
  const paperShade = "#bfb486";
  const palettes = {
    ranger: ["#6e9055", "#b8ca7a"],
    warrior: ["#ad5544", "#e68c65"],
    shield: ["#507f78", "#99c0ad"],
    mage: ["#6e5186", "#c5a6d8"],
    claw: ["#a3453f", "#e08066"],
    horn: ["#ac6341", "#ebaa6c"],
    slant: ["#675873", "#d4bbd5"],
    breaker: ["#89563b", "#e5c089"],
    ashbow: ["#595770", "#bab8d4"],
    chief: ["#873c49", "#d97681"],
    guard: ["#545b5e", "#b1a38b"],
    warden: ["#494c59", "#b4aaa1"],
    king: ["#ad3d35", "#f7a16b"],
  };

  function sprite(type, className = "") {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    canvas.className = `sprite ${className}`;
    canvas.setAttribute("aria-hidden", "true");
    const ctx = canvas.getContext("2d");
    function box(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    }
    function line(x, y, endX, endY, color, width = 1) {
      const dx = Math.abs(endX - x);
      const dy = -Math.abs(endY - y);
      const stepX = x < endX ? 1 : -1;
      const stepY = y < endY ? 1 : -1;
      let error = dx + dy;
      while (true) {
        box(x, y, width, width, color);
        if (x === endX && y === endY) break;
        const change = 2 * error;
        if (change >= dy) { error += dy; x += stepX; }
        if (change <= dx) { error += dx; y += stepY; }
      }
    }
    function head(x, y, fill, shade) {
      box(x + 2, y, 8, 1, ink);
      box(x + 1, y + 1, 10, 1, ink);
      box(x, y + 2, 12, 8, ink);
      box(x + 1, y + 10, 10, 2, ink);
      box(x + 3, y + 12, 6, 1, ink);
      box(x + 2, y + 2, 8, 8, fill);
      box(x + 1, y + 4, 1, 5, fill);
      box(x + 3, y + 1, 6, 1, fill);
      box(x + 3, y + 10, 6, 2, shade);
      box(x + 10, y + 4, 1, 6, shade);
    }

    if (type === "rock") {
      box(6, 25, 22, 3, "#454a36");
      box(4, 13, 24, 11, "#353c30");
      box(7, 9, 19, 16, "#545d48");
      box(10, 7, 13, 7, "#666c52");
      box(10, 9, 11, 3, "#7b8060");
      box(22, 16, 5, 9, "#414939");
      box(7, 17, 7, 2, "#676c4b");
      box(9, 21, 5, 2, "#748459");
      box(13, 22, 4, 2, "#748459");
      line(17, 12, 16, 18, "#464d3d");
      return canvas;
    }

    const [main, light] = palettes[type];
    const monster = Boolean(globalThis.SquadEngine.MONSTERS[type]);
    box(7, 28, 19, 2, monster ? "#4b3734" : "#404837");
    box(10, 27, 16, 1, monster ? "#4b3734" : "#404837");
    line(13, 19, 9, 27, ink, 2);
    line(15, 20, 20, 27, ink, 2);
    line(13, 20, 9, 26, light);
    line(15, 21, 19, 26, light);
    box(7, 27, 5, 2, ink);
    box(19, 27, 5, 2, ink);
    box(12, 11, 5, 12, ink);
    box(13, 13, 3, 8, main);
    line(13, 15, 7, 18, ink, 2);
    line(13, 16, 8, 18, monster ? light : paperShade);
    line(16, 15, 22, 16, ink, 2);
    line(16, 16, 22, 17, monster ? light : paper);
    head(7, 2, monster ? light : paper, monster ? main : paperShade);
    box(14, 8, 2, 2, ink);
    if (!monster) {
      box(17, 10, 2, 1, paperShade);
      box(9, 13, 9, 2, main);
      box(10, 14, 6, 1, light);
    }

    if (type === "ranger") {
      box(8, 4, 8, 2, main);
      box(8, 3, 6, 1, light);
      line(22, 8, 22, 23, paperShade);
      line(22, 7, 26, 12, ink, 2);
      line(26, 12, 27, 17, ink, 2);
      line(27, 17, 22, 24, ink, 2);
      line(23, 8, 26, 12, "#d5a261");
      line(26, 12, 27, 17, "#d5a261");
      line(27, 17, 23, 23, "#d5a261");
      box(19, 15, 10, 1, "#e4c47f");
      line(27, 13, 30, 15, paper);
      line(27, 17, 30, 15, paper);
    }
    if (type === "warrior") {
      line(10, 15, 6, 19, main, 2);
      line(24, 18, 27, 5, ink, 4);
      line(24, 17, 27, 6, "#a9b5aa", 2);
      line(25, 13, 27, 5, "#e4e6cc");
      box(21, 17, 8, 2, "#c79f58");
      box(23, 19, 2, 4, "#6e5641");
    }
    if (["shield", "guard", "warden"].includes(type)) {
      const rim = type === "shield" ? "#bea372" : "#b8b2a1";
      box(19, 11, 12, 10, ink);
      box(20, 21, 10, 3, ink);
      box(22, 24, 6, 2, ink);
      box(20, 12, 10, 9, rim);
      box(21, 21, 8, 2, rim);
      box(23, 23, 4, 2, rim);
      box(21, 14, 8, 7, main);
      box(22, 21, 6, 1, main);
      box(24, 15, 2, 7, light);
      box(22, 17, 6, 2, light);
    }
    if (type === "mage") {
      box(5, 5, 16, 2, ink);
      box(8, 3, 10, 2, ink);
      box(11, 0, 5, 3, ink);
      box(6, 5, 14, 1, main);
      box(9, 3, 8, 2, main);
      box(12, 1, 4, 2, main);
      box(12, 1, 2, 1, light);
      box(10, 4, 7, 1, "#e5bd76");
      line(21, 28, 25, 8, ink, 2);
      line(22, 27, 25, 9, "#b68860");
      box(23, 5, 6, 5, ink);
      box(24, 4, 4, 2, "#ec8c55");
      box(24, 6, 4, 3, "#ee8243");
      box(25, 5, 2, 2, "#ffe187");
    }
    if (monster) {
      box(9, 8, 2, 2, ink);
      box(10, 11, 6, 1, ink);
      box(12, 11, 1, 1, paper);
      box(16, 11, 1, 2, paper);
    }
    if (type === "slant") {
      line(7, 6, 16, 2, main, 3);
      line(11, 9, 17, 7, ink);
      line(18, 19, 28, 7, ink, 3);
      line(19, 19, 28, 8, "#e1cee3", 2);
      line(6, 20, 1, 13, light, 2);
    }
    if (type === "breaker" || type === "ashbow") {
      box(7, 3, 13, 3, main);
      line(8, 4, 4, 9, main, 2);
      if (type === "breaker") {
        box(17, 15, 14, 4, ink);
        box(18, 16, 12, 2, "#dfa768");
        line(21, 9, 26, 16, light, 2);
        line(26, 16, 20, 23, light, 2);
      } else {
        line(20, 22, 26, 7, ink, 2);
        line(20, 22, 29, 17, light, 2);
        line(29, 17, 26, 7, light, 2);
        line(19, 19, 29, 8, "#efc67a");
        box(26, 8, 4, 1, paper);
      }
    }
    if (type === "claw") {
      line(21, 15, 26, 12, main, 2);
      line(23, 16, 29, 15, light);
      line(23, 18, 28, 19, light);
      box(7, 1, 2, 5, ink);
      box(16, 2, 2, 4, ink);
    }
    if (type === "horn" || type === "chief") {
      line(9, 6, 5, 2, ink, 2);
      line(6, 4, 5, 0, "#e2c389", 2);
      line(15, 5, 19, 1, ink, 2);
      line(16, 4, 19, 0, "#e2c389", 2);
      line(20, 22, 28, 6, "#795b42", 2);
      line(26, 9, 30, 4, paperShade, 2);
    }
    if (type === "chief") {
      box(9, 3, 9, 2, "#dbab66");
      box(10, 1, 2, 3, "#dbab66");
      box(15, 1, 2, 3, "#dbab66");
      box(21, 6, 10, 5, "#aeaca0");
      box(23, 4, 8, 2, "#ded4bc");
      box(23, 11, 7, 2, "#747d72");
      box(10, 14, 7, 2, main);
    }
    if (type === "guard" || type === "warden") {
      box(6, 4, 14, 3, ink);
      box(8, 3, 10, 2, main);
      box(8, 5, 10, 1, light);
      box(11, 6, 1, 4, main);
      box(14, 6, 1, 4, main);
    }
    if (type === "warden") {
      line(8, 5, 5, 0, "#eee0bf", 2);
      line(17, 5, 21, 0, "#eee0bf", 2);
      box(17, 9, 15, 15, ink);
      box(18, 10, 13, 13, "#85887c");
      box(19, 11, 11, 11, main);
      box(18, 7, 3, 4, "#b8b2a1");
      box(24, 7, 3, 4, "#b8b2a1");
      box(29, 7, 3, 4, "#b8b2a1");
      box(20, 11, 11, 3, "#e5ba77");
      box(24, 15, 2, 7, "#e5ba77");
    }
    if (type === "king") {
      box(8, 2, 11, 3, "#d99448");
      box(8, 0, 3, 3, "#f7c96d");
      box(16, 0, 3, 3, "#f7c96d");
      box(12, 1, 3, 3, "#f7c96d");
      box(12, 3, 2, 2, "#fce894");
      box(9, 14, 8, 9, "#773531");
      box(6, 21, 15, 4, "#773531");
      line(12, 15, 7, 24, main, 2);
      line(17, 14, 22, 24, main, 2);
      line(23, 26, 26, 7, ink, 2);
      line(24, 25, 27, 8, "#d99448");
      box(24, 5, 7, 5, "#ee7949");
      box(26, 4, 3, 4, "#ffe187");
    }
    return canvas;
  }

  const offset = (x, y) => `translate(${x}px, ${y}px)`;

  function tween(element, frames, duration, easing = "ease-out") {
    if (!element) return Promise.resolve();
    return element.animate(frames, { duration, easing }).finished.catch(() => {});
  }

  function tileCenter(tile) {
    const bounds = tile.getBoundingClientRect();
    return { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2, width: bounds.width };
  }

  function direction(from, to) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    return { x: dx / length, y: dy / length };
  }

  async function flyProjectile(board, from, to, kind, ally) {
    const bounds = board.getBoundingClientRect();
    const projectile = document.createElement("span");
    projectile.className = `projectile ${kind}${ally ? "" : " hostile-projectile"}`;
    projectile.setAttribute("aria-hidden", "true");
    projectile.style.left = `${from.x - bounds.left}px`;
    projectile.style.top = `${from.y - bounds.top}px`;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const angle = Math.atan2(dy, dx);
    const rotation = `translate(-50%, -50%) rotate(${angle}rad)`;
    board.append(projectile);
    try {
      await tween(projectile, [
        { transform: rotation, opacity: .8 },
        { transform: `${offset(dx, dy)} ${rotation}`, opacity: 1 },
      ], Math.min(290, 115 + Math.hypot(dx, dy) * .55));
    } finally {
      projectile.remove();
    }
  }

  async function showFlame(tile, volley = false) {
    const flame = document.createElement("span");
    flame.className = volley ? "volley-burst" : "flame-burst";
    flame.setAttribute("aria-hidden", "true");
    tile.append(flame);
    try {
      await tween(flame, [{ opacity: 0 }, { opacity: .8, offset: .36 }, { opacity: 0 }], 205);
    } finally {
      flame.remove();
    }
  }

  function drawFireburst(ctx, frame) {
    const radius = [2, 5, 7, 5, 2, 0][frame];
    const travel = [2, 4, 7, 10, 12, 14][frame];
    const size = [2, 3, 3, 2, 2, 1][frame];
    for (const [dx, dy] of [[-1, -.25], [-.7, -.7], [.1, -1], [.75, -.6], [1, .25], [.55, .85], [-.2, .9], [-.85, .5]]) {
      const x = 16 + Math.round(dx * travel);
      const y = 16 + Math.round(dy * travel);
      ctx.fillStyle = "#dc582c";
      ctx.fillRect(x - 1, y, size + 1, size + 1);
      ctx.fillStyle = frame < 4 ? "#ffd477" : "#ff9a4c";
      ctx.fillRect(x, y, size, size);
    }
    for (const [inset, color] of [[0, "#d05b32"], [1, "#ffa24d"], [3, "#fff0ad"]]) {
      const r = radius - inset;
      if (r < 1) continue;
      const side = Math.max(1, Math.round(r * .55));
      ctx.fillStyle = color;
      ctx.fillRect(16 - r, 16 - side, 2 * r, 2 * side);
      ctx.fillRect(16 - side, 16 - r, 2 * side, 2 * r);
    }
  }

  function drawSwordSlash(ctx, frame) {
    const start = [0, 0, 0, 6, 14, 21][frame];
    const end = [8, 18, 26, 26, 26, 26][frame];
    for (let step = start; step <= end; step++) {
      const t = step / 26;
      const x = 3 + step;
      const y = Math.round(24 - 5 * t - 16 * t * t);
      const width = 1 + Math.round(3 * Math.sin(Math.PI * t));
      ctx.fillStyle = "#60778b";
      ctx.fillRect(x, y, 1, width + 1);
      ctx.fillStyle = "#c0dde0";
      ctx.fillRect(x, y, 1, width);
      ctx.fillStyle = "#fff6d5";
      ctx.fillRect(x, y, 1, Math.ceil(width / 2));
    }
    if (frame < 2) return;
    const spread = frame - 1;
    ctx.fillStyle = frame < 4 ? "#fff3ba" : "#d8b477";
    ctx.fillRect(16 - 2 * spread, 17 - spread, 2, 1);
    ctx.fillRect(19 + spread, 15 - 2 * spread, 1, 2);
    ctx.fillRect(19 + 2 * spread, 19 + spread, 2, 1);
  }

  async function showImpact(tile, kind, from, to) {
    const size = 32;
    const frames = 6;
    const impact = document.createElement("span");
    impact.className = `hit-impact ${kind}`;
    impact.setAttribute("aria-hidden", "true");
    const strip = document.createElement("canvas");
    strip.width = size * frames;
    strip.height = size;
    strip.style.width = `${frames * 100}%`;
    const ctx = strip.getContext("2d");
    for (let i = 0; i < frames; i++) {
      ctx.setTransform(1, 0, 0, 1, size * i, 0);
      if (kind === "slash") drawSwordSlash(ctx, i);
      else drawFireburst(ctx, i);
    }
    if (kind === "slash") impact.style.transform = `rotate(${Math.atan2(to.y - from.y, to.x - from.x)}rad)`;
    impact.append(strip);
    tile.append(impact);
    try {
      await tween(strip, [{ transform: "translateX(0)" }, { transform: "translateX(-100%)" }],
        kind === "slash" ? 170 : 195, `steps(${frames}, end)`);
    } finally {
      impact.remove();
    }
  }

  async function slideFigure(board, cell, move, isCurrent) {
    const source = cell(move.from);
    const destination = cell(move.to);
    const piece = source.querySelector(".figure");
    if (!piece) return;

    // Move the real canvas above the grid so it stays visible across tile boundaries.
    const bounds = piece.getBoundingClientRect();
    const boardBounds = board.getBoundingClientRect();
    const start = tileCenter(source);
    const route = move.via ? [move.from, move.via, move.to] : [move.from, move.to];
    const frames = route.map((point) => {
      const center = tileCenter(cell(point));
      return { transform: offset(center.x - start.x, center.y - start.y) };
    });
    const cells = Math.hypot(move.to.x - move.from.x, move.to.y - move.from.y);
    const duration = Math.min(290, 115 + 55 * cells);
    Object.assign(piece.style, {
      left: `${bounds.left - boardBounds.left}px`,
      top: `${bounds.top - boardBounds.top}px`,
      width: `${bounds.width}px`,
      height: `${bounds.height}px`,
    });
    piece.classList.add("sliding");
    board.append(piece);
    try {
      await tween(piece, frames, duration);
    } finally {
      piece.remove();
      if (isCurrent()) {
        destination.querySelector(".figure")?.remove();
        piece.classList.remove("sliding");
        piece.removeAttribute("style");
        destination.append(piece);
      }
    }
  }

  async function playEffects(board, tiles, flash, effects, isCurrent) {
    if (!board.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cell = ({ x, y }) => tiles[globalThis.SquadEngine.key(x, y)];
    const figure = (tile) => tile.querySelector(".figure .board-sprite");
    for (const effect of effects) {
      if (!isCurrent()) return;
      if (effect.moves) {
        await Promise.all(effect.moves.map((move) => slideFigure(board, cell, move, isCurrent)));
        continue;
      }
      const source = cell(effect.from);
      const from = tileCenter(source);
      const to = tileCenter(cell(effect.to));
      let lunge = Promise.resolve();
      if (effect.fireCells || effect.volleyCells) {
        const cells = effect.fireCells ?? effect.volleyCells;
        await Promise.all(cells.map((point) => showFlame(cell(point), Boolean(effect.volleyCells))));
      } else if (effect.projectile) {
        await flyProjectile(board, from, to, effect.projectile, effect.ally);
      } else {
        const facing = direction(from, to);
        const reach = from.width * .19;
        lunge = tween(figure(source), [
          { transform: offset(0, 0) },
          { transform: offset(facing.x * reach, facing.y * reach), offset: .37 },
          { transform: offset(0, 0) },
        ], 205);
        await new Promise((resolve) => setTimeout(resolve, 73));
      }

      if (!isCurrent()) return;
      const reactions = effect.hits.map((hit) => {
        const tile = cell(hit);
        const point = tileCenter(tile);
        const away = direction(from, point);
        const recoil = point.width * .14;
        return tween(figure(tile), [
          { transform: offset(0, 0) },
          { transform: offset(away.x * recoil, away.y * recoil), offset: .3 },
          { transform: offset(0, 0) },
        ], 185);
      });
      if (reactions.length) {
        flash.style.backgroundColor = effect.ally ? "#ffffff" : "#710e16";
        reactions.push(tween(flash, [
          { opacity: 0 },
          { opacity: effect.ally ? .13 : .26, offset: .19 },
          { opacity: 0 },
        ], 190));
      }
      if (effect.impact) reactions.push(showImpact(cell(effect.to), effect.impact, from, to));
      await Promise.all([lunge, ...reactions]);
    }
  }

  globalThis.SquadArt = { sprite, playEffects };
}());
