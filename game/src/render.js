// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Vector sprites drawn in code — a cyan salvage skiff, magenta drifters, orange
// weavers, armoured bulwarks and golden cores — with a parallax starfield, drifting rocks and
// nebula glow behind them. Text that holds a number is rebuilt only when it changes.
import { FIELD, FONT, LIVES, PALETTE } from './config.js';
import { KIND_BULWARK, KIND_DRIFTER, KIND_GOLDCORE, KIND_WEAVER } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width and its top edge; its height grows with its lines (see drawPanel). */
const PANEL = { width: 640, top: 150 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, ratio: 1 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.ratio = ratio;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  /** Canvas pixels (from the pointer) into playfield coordinates. */
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - view.x / view.ratio) / (view.scale / view.ratio),
      y: (clientY - rect.top - view.y / view.ratio) / (view.scale / view.ratio),
    };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function drawBackground(state) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Nebula glow, fixed in the sky.
    for (const [x, y, r, color] of [
      [230, 150, 260, PALETTE.nebulaA],
      [1020, 110, 220, PALETTE.nebulaB],
      [640, 420, 300, PALETTE.nebulaC],
    ]) {
      const g = context.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(5,6,15,0)');
      context.fillStyle = g;
      context.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (const star of state.stars) {
      const alpha = 0.35 + 0.45 * Math.abs(Math.sin(star.twinkle));
      context.globalAlpha = alpha * (0.5 + star.layer * 0.2);
      context.fillStyle = '#dfe9ff';
      context.fillRect(star.x, star.y, star.size, star.size);
    }
    context.globalAlpha = 1;
    // Drifting rocks, far behind the fight.
    for (const rock of state.rocks) {
      context.save();
      context.translate(rock.x, rock.y);
      context.rotate(rock.rot);
      context.fillStyle = '#232842';
      context.strokeStyle = '#3a4470';
      context.lineWidth = 2;
      context.beginPath();
      for (let i = 0; i < rock.verts.length; i += 1) {
        const a = (i / rock.verts.length) * Math.PI * 2;
        const r = rock.radius * rock.verts[i];
        if (i === 0) context.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      context.closePath();
      context.fill();
      context.stroke();
      context.restore();
    }
  }

  function drawPlayer(player, time) {
    const blink = player.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
    context.save();
    context.translate(player.x, player.y);
    if (blink) context.globalAlpha = 0.35;
    // Engine flame.
    const flame = 14 + player.thrust * 16 + Math.sin(time * 40) * 4;
    context.fillStyle = '#ff9a3d';
    context.beginPath();
    context.moveTo(-7, 16);
    context.lineTo(0, 16 + flame);
    context.lineTo(7, 16);
    context.closePath();
    context.fill();
    // Skiff hull: swept wings, cockpit, nose.
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.moveTo(0, -22);
    context.lineTo(9, 2);
    context.lineTo(26, 14);
    context.lineTo(12, 16);
    context.lineTo(6, 12);
    context.lineTo(-6, 12);
    context.lineTo(-12, 16);
    context.lineTo(-26, 14);
    context.lineTo(-9, 2);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.playerCore;
    context.beginPath();
    context.ellipse(0, -6, 5, 9, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#0b2b3a';
    context.beginPath();
    context.ellipse(0, -8, 2.6, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawEnemy(e) {
    context.save();
    context.translate(e.x, e.y);
    if (e.kind === KIND_DRIFTER) {
      context.rotate(Math.sin(e.age * 2 + e.phase) * 0.25);
      context.fillStyle = PALETTE.drifter;
      context.beginPath();
      context.moveTo(0, -18);
      context.lineTo(14, 0);
      context.lineTo(0, 18);
      context.lineTo(-14, 0);
      context.closePath();
      context.fill();
      circle(0, 0, 6, '#ffd7f6');
      context.fillStyle = '#7a1068';
      circle(0, 0, 2.5, '#7a1068');
    } else if (e.kind === KIND_WEAVER) {
      context.fillStyle = PALETTE.weaver;
      context.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + e.age * 1.5;
        const px = Math.cos(a) * 17;
        const py = Math.sin(a) * 17;
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      circle(0, 0, 7, '#ffe1b8');
      context.fillStyle = '#7a3c06';
      circle(0, 0, 3, '#7a3c06');
      // Twin prongs.
      context.fillStyle = PALETTE.weaver;
      context.fillRect(-14, 10, 5, 12);
      context.fillRect(9, 10, 5, 12);
    } else if (e.kind === KIND_BULWARK) {
      context.fillStyle = PALETTE.bulwark;
      context.fillRect(-28, -22, 56, 44);
      context.fillStyle = '#8f1626';
      context.fillRect(-28, -22, 56, 8);
      context.fillStyle = '#ffb3ba';
      for (const [rx, ry] of [[-20, -14], [20, -14], [-20, 14], [20, 14]]) {
        context.beginPath();
        context.arc(rx, ry, 3, 0, Math.PI * 2);
        context.fill();
      }
      // Damage shows: cracks as its hull wears down.
      const damage = 1 - e.hp / e.maxHp;
      if (damage > 0) {
        context.strokeStyle = '#ffd94a';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(-10, -20);
        context.lineTo(0, 0);
        context.lineTo(-6, 20);
        context.stroke();
      }
      circle(0, 0, 9, '#ffd7da');
      context.fillStyle = '#8f1626';
      circle(0, 0, 4, '#8f1626');
    } else if (e.kind === KIND_GOLDCORE) {
      context.rotate(e.age * 2.4);
      context.fillStyle = PALETTE.goldcore;
      context.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        const r = i % 2 === 0 ? 18 : 8;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      circle(0, 0, 5, '#fff6c9');
    }
    context.restore();
  }

  function drawHud(state, best) {
    // Score at the top, centre.
    text(scoreLabel(state.score), FIELD.width / 2, 44, 34, PALETTE.text, 'center', true);
    // Lives as little skiffs, top left.
    for (let i = 0; i < LIVES; i += 1) {
      const x = 36 + i * 34;
      const y = 34;
      context.save();
      context.translate(x, y);
      context.globalAlpha = i < state.lives ? 1 : 0.18;
      context.fillStyle = PALETTE.player;
      context.beginPath();
      context.moveTo(0, -11);
      context.lineTo(5, 2);
      context.lineTo(14, 8);
      context.lineTo(6, 9);
      context.lineTo(-6, 9);
      context.lineTo(-14, 8);
      context.lineTo(-5, 2);
      context.closePath();
      context.fill();
      context.restore();
    }
    text('LIVES', 30, 62, 13, PALETTE.muted, 'left', true);
    // Wave number, top right.
    text(waveLabel(state.wave), FIELD.width - 30, 44, 30, PALETTE.text, 'right', true);
    text(bestLabel(best), FIELD.width - 30, 66, 13, PALETTE.muted, 'right', true);
    // Combo multiplier under the score.
    if (state.multiplier > 1) {
      const w = 130;
      const x = FIELD.width / 2 - w / 2;
      context.fillStyle = '#1b2140';
      context.fillRect(x, 56, w, 10);
      context.fillStyle = PALETTE.goldcore;
      context.fillRect(x, 56, w * (state.combo % 8) / 8, 10);
      text(`COMBO x${state.multiplier}`, FIELD.width / 2, 86, 15, PALETTE.goldcore, 'center', true);
    }
  }

  function drawPanel(lines, prompt) {
    // The panel grows with its lines: each line takes its own size plus leading, so the
    // prompt below them never collides with the last line.
    const contentHeight = 58 + lines.reduce((sum, line) => sum + line.size + 16, 0);
    const height = PANEL.top + contentHeight + (prompt ? 64 : 30);
    const x = (FIELD.width - PANEL.width) / 2;
    context.fillStyle = 'rgba(5,6,15,0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, PANEL.top, PANEL.width, height - PANEL.top, 14);
    context.fill();
    context.stroke();
    let y = PANEL.top + 58;
    for (const line of lines) {
      text(line.text, FIELD.width / 2, y, line.size, line.color, 'center', line.bold);
      y += line.size + 16;
    }
    if (prompt) text(prompt, FIELD.width / 2, height - 26, 18, PALETTE.player, 'center', true);
  }

  function draw(state, screen, best) {
    context.save();
    // Screen shake on a hit.
    if (state.shake > 0) {
      const s = state.shake * 7;
      context.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);
    drawBackground(state);

    // Salvage cells.
    for (const c of state.cells) {
      context.save();
      context.translate(c.x, c.y);
      context.rotate(Math.PI / 4 + Math.sin(c.phase) * 0.3);
      context.fillStyle = c.gold ? PALETTE.goldcore : PALETTE.cell;
      const r = c.gold ? 11 : 8;
      context.fillRect(-r / 1.4, -r / 1.4, r * 1.4, r * 1.4);
      context.fillStyle = 'rgba(255,255,255,0.85)';
      context.fillRect(-2, -2, 4, 4);
      context.restore();
    }
    // Player bullets.
    for (const b of state.bullets) {
      context.fillStyle = PALETTE.bullet;
      context.fillRect(b.x - 2, b.y - 12, 4, 16);
      context.fillStyle = 'rgba(125,243,255,0.4)';
      context.fillRect(b.x - 4, b.y - 16, 8, 22);
    }
    // Enemy orbs.
    for (const b of state.enemyBullets) {
      context.fillStyle = PALETTE.enemyBullet;
      context.beginPath();
      context.arc(b.x, b.y, 8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffd7de';
      context.beginPath();
      context.arc(b.x, b.y, 3, 0, Math.PI * 2);
      context.fill();
    }
    for (const e of state.enemies) drawEnemy(e);
    drawPlayer(state.player, state.time);
    // Particles.
    for (const p of state.particles) {
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      circle(p.x, p.y, p.size, p.color);
    }
    context.globalAlpha = 1;

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best);
    if (state.banner !== null && screen === SCREEN_PLAY) {
      context.globalAlpha = Math.min(1, state.banner.timer);
      text(state.banner.title, FIELD.width / 2, 330, 52, PALETTE.text, 'center', true);
      if (state.banner.sub) text(state.banner.sub, FIELD.width / 2, 372, 20, PALETTE.muted, 'center');
      context.globalAlpha = 1;
    }
    if (state.flash > 0) {
      context.globalAlpha = state.flash * 1.4;
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.globalAlpha = 1;
    }

    if (screen === SCREEN_TITLE) {
      drawPanel(
        [
          { text: 'NOVA DRIFT', size: 64, color: PALETTE.player, bold: true },
          { text: '— SALVAGE RUN —', size: 22, color: PALETTE.goldcore, bold: true },
          { text: 'Blast the scrap drones. Catch the salvage they drop.', size: 20, color: PALETTE.text },
          { text: 'Chains build your combo multiplier — a hit resets it.', size: 20, color: PALETTE.text },
          { text: 'Golden cores are worth 500. Bulwarks shoot back.', size: 20, color: PALETTE.text },
          { text: 'Move: arrows / WASD / mouse    Fire: SPACE / click', size: 18, color: PALETTE.muted },
          { text: 'Pause: P     Mute: M     Restart: R', size: 18, color: PALETTE.muted },
        ],
        best > 0 ? `BEST ${best}  —  PRESS ENTER OR CLICK TO LAUNCH` : 'PRESS ENTER OR CLICK TO LAUNCH',
      );
    } else if (screen === SCREEN_PAUSED) {
      drawPanel(
        [
          { text: 'PAUSED', size: 52, color: PALETTE.text, bold: true },
          { text: `Score ${state.score}   •   Wave ${state.wave}`, size: 20, color: PALETTE.muted },
        ],
        'PRESS P TO KEEP FLYING',
      );
    } else if (screen === SCREEN_OVER) {
      drawPanel(
        [
          { text: 'SIGNAL LOST', size: 52, color: PALETTE.danger, bold: true },
          { text: 'the Kestrel went down in the drift', size: 20, color: PALETTE.muted },
          { text: `FINAL SCORE ${state.score}`, size: 30, color: PALETTE.text, bold: true },
          { text: `BEST ${best}   •   WAVE ${state.wave}   •   ${state.kills} DRONES DOWN`, size: 18, color: PALETTE.muted },
        ],
        'PRESS ENTER OR CLICK TO FLY AGAIN',
      );
    }
    context.restore();
  }

  return { draw, resize, toField };
}
