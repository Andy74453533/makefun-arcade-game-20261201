// The whole game state and its rules: the skiff, the scrap drones, the salvage cells, the
// waves, the combo multiplier and the score. No drawing and no input here — step() takes a
// steering direction, a firing flag and the pointer's field position, and returns event flags
// the loop turns into sound and announcements.
import { CELL, COMBO, ENEMY, FIELD, LIVES, PLAYER, POINTS, WAVE_GAP } from './config.js';
import { pick, range } from './random.js';

export const EVENT_KILL = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_CELL = 8;
export const EVENT_WAVE_CLEAR = 16;
export const EVENT_GOLD = 32;
export const EVENT_SHOOT = 64;

export const KIND_DRIFTER = 'drifter';
export const KIND_WEAVER = 'weaver';
export const KIND_BULWARK = 'bulwark';
export const KIND_GOLDCORE = 'goldcore';

const KINDS_BY_WAVE = [
  [KIND_DRIFTER],
  [KIND_DRIFTER, KIND_DRIFTER, KIND_WEAVER],
  [KIND_DRIFTER, KIND_WEAVER, KIND_BULWARK],
  [KIND_DRIFTER, KIND_WEAVER, KIND_WEAVER, KIND_BULWARK],
];

function waveMix(wave) {
  return KINDS_BY_WAVE[Math.min(wave - 1, KINDS_BY_WAVE.length - 1)];
}

function makeStars(random) {
  const stars = [];
  for (let i = 0; i < 110; i += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      layer: 1 + Math.floor(random() * 3),
      size: 1 + random() * 1.8,
      twinkle: random() * Math.PI * 2,
    });
  }
  return stars;
}

function makeRocks(random) {
  const rocks = [];
  for (let i = 0; i < 6; i += 1) {
    const verts = [];
    const n = 7 + Math.floor(random() * 3);
    for (let v = 0; v < n; v += 1) verts.push(0.7 + random() * 0.6);
    rocks.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      radius: 22 + random() * 30,
      speed: 12 + random() * 18,
      rot: random() * Math.PI * 2,
      spin: (random() - 0.5) * 0.3,
      verts,
    });
  }
  return rocks;
}

export function createWorld(random) {
  const state = {
    score: 0,
    lives: LIVES,
    wave: 1,
    combo: 0,
    multiplier: 1,
    time: 0,
    player: { x: FIELD.width / 2, y: 640, vx: 0, vy: 0, invulnerable: 0, fireCooldown: 0, thrust: 0 },
    bullets: [],
    enemies: [],
    enemyBullets: [],
    cells: [],
    particles: [],
    stars: makeStars(random),
    rocks: makeRocks(random),
    spawnQueue: [],
    spawnTimer: 0,
    waveGapTimer: 0,
    banner: null,
    shake: 0,
    flash: 0,
    over: false,
    kills: 0,
  };

  function buildWave(wave) {
    const mix = waveMix(wave);
    const count = 8 + wave * 3;
    const queue = [];
    for (let i = 0; i < count; i += 1) {
      queue.push(pick(random, mix));
    }
    // One golden core hides in every wave from the third on.
    if (wave >= 3 && random() < 0.8) queue.splice(Math.floor(random() * queue.length), 0, KIND_GOLDCORE);
    return queue;
  }

  function spawnEnemy(kind) {
    const spec = ENEMY[kind];
    const speedScale = 1 + (state.wave - 1) * 0.045;
    const enemy = {
      kind,
      x: range(random, 60, FIELD.width - 60),
      y: -40,
      baseX: 0,
      radius: spec.radius,
      hp: spec.hp,
      maxHp: spec.hp,
      speed: spec.speed * speedScale * range(random, 0.9, 1.1),
      phase: random() * Math.PI * 2,
      fireTimer: range(random, 1.2, 2.6),
      age: 0,
    };
    enemy.baseX = enemy.x;
    state.enemies.push(enemy);
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const v = range(random, speed * 0.3, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: range(random, 0.35, 0.8),
        maxLife: 0.8,
        color,
        size: range(random, 2, 5),
      });
    }
  }

  function dropCells(x, y, count, gold) {
    for (let i = 0; i < count; i += 1) {
      state.cells.push({
        x: x + range(random, -24, 24),
        y: y + range(random, -8, 8),
        vx: range(random, -30, 30),
        vy: range(random, 20, 60),
        phase: random() * Math.PI * 2,
        gold: !!gold,
      });
    }
  }

  function startWave(wave) {
    state.wave = wave;
    state.spawnQueue = buildWave(wave);
    state.spawnTimer = 0.6;
    state.banner = { title: `WAVE ${wave}`, sub: wave === 1 ? 'scrap drones inbound — blast them, catch the salvage' : '', timer: 1.8 };
  }

  function award(points) {
    state.score += points * state.multiplier;
  }

  function hitPlayer() {
    const player = state.player;
    if (player.invulnerable > 0 || state.over) return 0;
    state.lives -= 1;
    state.combo = 0;
    state.multiplier = 1;
    state.shake = 1;
    state.flash = 0.35;
    burst(player.x, player.y, '#37e6ff', 26, 260);
    burst(player.x, player.y, '#ff5d7a', 18, 200);
    if (state.lives <= 0) {
      state.over = true;
      return EVENT_HIT | EVENT_OVER;
    }
    player.x = FIELD.width / 2;
    player.y = 640;
    player.invulnerable = PLAYER.invulnerable;
    return EVENT_HIT;
  }

  function reset() {
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 0;
    state.multiplier = 1;
    state.time = 0;
    state.player.x = FIELD.width / 2;
    state.player.y = 640;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.invulnerable = 0;
    state.player.fireCooldown = 0;
    state.bullets.length = 0;
    state.enemies.length = 0;
    state.enemyBullets.length = 0;
    state.cells.length = 0;
    state.particles.length = 0;
    state.spawnQueue = [];
    state.spawnTimer = 0;
    state.waveGapTimer = 0;
    state.banner = null;
    state.shake = 0;
    state.flash = 0;
    state.over = false;
    state.kills = 0;
    startWave(1);
  }

  function stepBackground(dt) {
    for (const star of state.stars) {
      star.y += star.layer * 9 * dt;
      star.twinkle += dt * 2;
      if (star.y > FIELD.height + 2) {
        star.y = -2;
        star.x = random() * FIELD.width;
      }
    }
    for (const rock of state.rocks) {
      rock.y += rock.speed * dt;
      rock.rot += rock.spin * dt;
      if (rock.y - rock.radius > FIELD.height) {
        rock.y = -rock.radius;
        rock.x = random() * FIELD.width;
      }
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
    if (state.banner !== null) {
      state.banner.timer -= dt;
      if (state.banner.timer <= 0) state.banner = null;
    }
  }

  /** The title screen's living backdrop: drones drift by, nothing shoots, nothing can die. */
  function attract(dt) {
    state.time += dt;
    stepBackground(dt);
    if (random() < dt * 0.7 && state.enemies.length < 7) {
      spawnEnemy(pick(random, [KIND_DRIFTER, KIND_WEAVER]));
    }
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const e = state.enemies[i];
      e.age += dt;
      e.y += e.speed * 0.55 * dt;
      e.x = e.baseX + Math.sin(e.age * 1.4 + e.phase) * 26;
      if (e.y > FIELD.height + 60) state.enemies.splice(i, 1);
    }
    const player = state.player;
    player.y = 640 + Math.sin(state.time * 1.6) * 6;
    player.thrust = 0.5 + Math.sin(state.time * 9) * 0.2;
  }

  function step(dt, steer, firing, pointer) {
    if (state.over) {
      stepBackground(dt);
      return 0;
    }
    state.time += dt;
    stepBackground(dt);
    let events = 0;
    const player = state.player;

    // --- steering: keys, or glide toward the pointer when the mouse is steering ---
    let mx = steer.x;
    let my = steer.y;
    if (mx === 0 && my === 0 && pointer !== null) {
      const dx = pointer.x - player.x;
      const dy = pointer.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 8) {
        mx = dx / dist;
        my = dy / dist;
      }
    }
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    player.vx = mx * PLAYER.speed;
    player.vy = my * PLAYER.speed;
    player.x = Math.min(FIELD.width - 24, Math.max(24, player.x + player.vx * dt));
    player.y = Math.min(PLAYER.maxY, Math.max(PLAYER.minY, player.y + player.vy * dt));
    player.thrust = len > 0.1 ? 1 : 0.4 + Math.sin(state.time * 9) * 0.15;
    if (player.invulnerable > 0) player.invulnerable -= dt;
    if (player.fireCooldown > 0) player.fireCooldown -= dt;

    if (firing && player.fireCooldown <= 0) {
      player.fireCooldown = PLAYER.fireCooldown;
      state.bullets.push({ x: player.x - 10, y: player.y - 18, vx: 0, vy: -PLAYER.bulletSpeed });
      state.bullets.push({ x: player.x + 10, y: player.y - 18, vx: 0, vy: -PLAYER.bulletSpeed });
      events |= EVENT_SHOOT;
    }

    // --- spawning ---
    if (state.waveGapTimer > 0) {
      state.waveGapTimer -= dt;
      if (state.waveGapTimer <= 0) startWave(state.wave + 1);
    } else if (state.spawnQueue.length > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnEnemy(state.spawnQueue.shift());
        state.spawnTimer = Math.max(0.32, 1.05 - state.wave * 0.06) * range(random, 0.8, 1.2);
      }
    } else if (state.enemies.length === 0 && state.waveGapTimer <= 0) {
      // Wave cleared: bonus, then the next wave after a breather.
      const bonus = 250 * state.wave;
      state.score += bonus;
      state.banner = { title: `WAVE ${state.wave} CLEAR`, sub: `salvage bonus +${bonus}`, timer: 2.2 };
      state.waveGapTimer = WAVE_GAP;
      events |= EVENT_WAVE_CLEAR;
    }

    // --- bullets ---
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20) state.bullets.splice(i, 1);
    }
    for (let i = state.enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = state.enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y > FIELD.height + 20 || b.x < -20 || b.x > FIELD.width + 20) {
        state.enemyBullets.splice(i, 1);
        continue;
      }
      const dx = b.x - player.x;
      const dy = b.y - player.y;
      if (player.invulnerable <= 0 && dx * dx + dy * dy < (10 + PLAYER.radius) * (10 + PLAYER.radius)) {
        state.enemyBullets.splice(i, 1);
        events |= hitPlayer();
        if (state.over) return events;
      }
    }

    // --- enemies ---
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const e = state.enemies[i];
      e.age += dt;
      if (e.kind === KIND_WEAVER) {
        e.y += e.speed * 0.85 * dt;
        e.x = e.baseX + Math.sin(e.age * 2.6 + e.phase) * 90;
      } else if (e.kind === KIND_GOLDCORE) {
        e.y += 60 * dt;
        e.x = e.baseX + Math.sin(e.age * 1.1 + e.phase) * 420;
      } else {
        e.y += e.speed * dt;
        e.x = e.baseX + Math.sin(e.age * 1.2 + e.phase) * (e.kind === KIND_DRIFTER ? 30 : 8);
      }
      e.x = Math.min(FIELD.width - e.radius, Math.max(e.radius, e.x));

      // Bulwarks and weavers shoot back once the waves get going.
      if ((e.kind === KIND_BULWARK || (e.kind === KIND_WEAVER && state.wave >= 3)) && e.y > 40 && e.y < 420) {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          e.fireTimer = e.kind === KIND_BULWARK ? 2.4 : 3.2;
          const dx = player.x - e.x;
          const dy = player.y - e.y;
          const d = Math.hypot(dx, dy) || 1;
          state.enemyBullets.push({ x: e.x, y: e.y + e.radius, vx: (dx / d) * 250, vy: (dy / d) * 250 });
        }
      }

      // Bullets hit the enemy.
      for (let j = state.bullets.length - 1; j >= 0; j -= 1) {
        const b = state.bullets[j];
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        if (dx * dx + dy * dy < (e.radius + 6) * (e.radius + 6)) {
          state.bullets.splice(j, 1);
          e.hp -= 1;
          burst(b.x, b.y, '#ffd94a', 4, 120);
          break;
        }
      }
      if (e.hp <= 0) {
        state.enemies.splice(i, 1);
        state.kills += 1;
        state.combo += 1;
        state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / COMBO.perMultiplier));
        award(ENEMY[e.kind].score);
        burst(e.x, e.y, e.kind === KIND_GOLDCORE ? '#ffd94a' : '#ff4fd8', 22, 280);
        if (e.kind === KIND_GOLDCORE) {
          dropCells(e.x, e.y, 4, true);
          events |= EVENT_GOLD;
        } else {
          dropCells(e.x, e.y, e.kind === KIND_BULWARK ? 2 : 1, false);
          events |= EVENT_KILL;
        }
        continue;
      }

      // The enemy reaches the skiff.
      const pdx = e.x - player.x;
      const pdy = e.y - player.y;
      if (player.invulnerable <= 0 && pdx * pdx + pdy * pdy < (e.radius + PLAYER.radius - 4) * (e.radius + PLAYER.radius - 4)) {
        state.enemies.splice(i, 1);
        burst(e.x, e.y, '#ff4fd8', 16, 240);
        events |= hitPlayer();
        if (state.over) return events;
        continue;
      }

      if (e.y > FIELD.height + 60) state.enemies.splice(i, 1);
    }

    // --- salvage cells drift down, tug toward the skiff when close, pay on catch ---
    for (let i = state.cells.length - 1; i >= 0; i -= 1) {
      const c = state.cells[i];
      c.phase += dt * 3;
      const dx = player.x - c.x;
      const dy = player.y - c.y;
      const dist = Math.hypot(dx, dy);
      if (dist < CELL.magnetRadius) {
        c.vx += (dx / (dist || 1)) * CELL.magnetPull * dt;
        c.vy += (dy / (dist || 1)) * CELL.magnetPull * dt;
      }
      c.x += (c.vx + Math.sin(c.phase) * 18) * dt;
      c.y += (c.vy + CELL.fallSpeed) * dt;
      if (dist < PLAYER.radius + CELL.radius + 4) {
        state.cells.splice(i, 1);
        state.combo += 1;
        state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / COMBO.perMultiplier));
        award(POINTS.cell * (c.gold ? 4 : 1));
        burst(c.x, c.y, CELL.gold ? '#ffd94a' : '#4affc3', 8, 140);
        events |= EVENT_CELL;
        continue;
      }
      if (c.y > FIELD.height + 20) state.cells.splice(i, 1);
    }

    return events;
  }

  reset();
  return { state, step, attract, reset };
}
