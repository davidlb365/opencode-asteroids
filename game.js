'use strict';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = 800;
const H = 600;

// ── Input ─────────────────────────────────────────────────────────────────────
const keys = {};
const justPressed = {};

window.addEventListener('keydown', e => {
  justPressed[e.code] = !keys[e.code];
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
    e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

function pressed(code) {
  const val = justPressed[code];
  justPressed[code] = false;
  return val;
}

// ── Utils ─────────────────────────────────────────────────────────────────────
const wrap  = (v, max) => ((v % max) + max) % max;
const dist  = (a, b)   => Math.hypot(a.x - b.x, a.y - b.y);
const rand  = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));

// ── Bullet ────────────────────────────────────────────────────────────────────
class Bullet {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    const SPEED = 520;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
    this.ttl  = 1.1;
    this.radius = 2;
    this.dead = false;
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Asteroid ──────────────────────────────────────────────────────────────────
const RADII  = [0, 16, 30, 50];   // por tamaño 1, 2, 3
const SPEEDS = [0, 85, 55, 32];   // velocidad base por tamaño
const POINTS = [0, 100, 50, 20];  // puntos por tamaño

class Asteroid {
  constructor(x, y, size = 3) {
    this.x    = x;
    this.y    = y;
    this.size = size;
    this.radius = RADII[size];
    this.dead = false;

    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);

    // Polígono irregular
    const n = randInt(8, 13);
    this.verts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1.0);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  update(dt) {
    this.x   = wrap(this.x + this.vx * dt, W);
    this.y   = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split() {
    if (this.size <= 1) return [];
    return [
      new Asteroid(this.x, this.y, this.size - 1),
      new Asteroid(this.x, this.y, this.size - 1),
    ];
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';
    ctx.beginPath();
    ctx.moveTo(this.verts[0][0], this.verts[0][1]);
    for (let i = 1; i < this.verts.length; i++)
      ctx.lineTo(this.verts[i][0], this.verts[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

// ── Estrella fugaz ────────────────────────────────────────────────────────────
class ShootingStar extends Asteroid {
  constructor(x, y) {
    super(x, y, 1);
    const angle = rand(0, Math.PI * 2);
    const speed = rand(190, 240);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.ttl = rand(4, 6);
    this.life = this.ttl;
    this.points = 150;
  }

  update(dt) {
    super.update(dt);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  split() {
    return [];
  }

  draw() {
    const alpha = Math.max(0, Math.min(1, this.ttl));
    if (alpha <= 0) return;

    const speed = Math.hypot(this.vx, this.vy);
    const tailX = this.x - (this.vx / speed) * 55;
    const tailY = this.y - (this.vy / speed) * 55;

    ctx.save();
    ctx.globalAlpha = alpha;

    // Estela amarillo → naranja → transparente
    const grad = ctx.createLinearGradient(this.x, this.y, tailX, tailY);
    grad.addColorStop(0, 'rgba(255,215,0,0.9)');
    grad.addColorStop(0.5, 'rgba(255,140,0,0.4)');
    grad.addColorStop(1, 'rgba(255,120,0,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(tailX, tailY);
    ctx.stroke();

    // Cabeza amarilla
    ctx.fillStyle = '#FFD700';
    ctx.beginPath();
    ctx.arc(this.x, this.y, 3.5, 0, Math.PI * 2);
    ctx.fill();

    super.draw();
    ctx.restore();
  }
}

// ── Skins de la nave ──────────────────────────────────────────────────────────
// `scale` y `scoreMultiplier` son opcionales (por defecto 1).
// Todas comparten nariz (20, 0) y radio base 12 antes de aplicar `scale`.
const SKINS = [
  {
    name: 'CLÁSICA', stroke: '#fff', fill: null,
    flame: 'rgba(255, 130, 0, 0.85)', flameX: -8,
    points: [[20, 0], [-12, -9], [-7, 0], [-12, 9]],
  },
  {
    name: 'DARDO', stroke: '#00e5ff', fill: 'rgba(0, 229, 255, 0.15)',
    flame: 'rgba(0, 229, 255, 0.85)', flameX: -5,
    points: [[20, 0], [-10, -6], [-5, 0], [-10, 6]],
  },
  {
    name: 'INTERCEPTORA', stroke: '#ffd700', fill: 'rgba(255, 215, 0, 0.15)',
    flame: 'rgba(255, 90, 0, 0.9)', flameX: -12,
    points: [[20, 0], [-14, -12], [-8, -4], [-12, 0], [-8, 4], [-14, 12]],
  },
  {
    name: 'ESPECTRO', stroke: '#c586ff', fill: 'rgba(197, 134, 255, 0.15)',
    flame: 'rgba(255, 80, 200, 0.85)', flameX: -7,
    points: [[20, 0], [-2, -11], [-10, -7], [-7, 0], [-10, 7], [-2, 11]],
  },
  {
    name: 'MORADA', stroke: '#b84dff', fill: 'rgba(184, 77, 255, 0.2)',
    flame: 'rgba(200, 100, 255, 0.9)', flameX: -9,
    scale: 2, scoreMultiplier: 2,
    points: [[20, 0], [-12, -11], [-8, 0], [-12, 11]],
  },
];

const SKIN_STORAGE_KEY = 'asteroids.skinIndex';

function loadSkinIndex() {
  try {
    const parsed = Number.parseInt(window.localStorage.getItem(SKIN_STORAGE_KEY), 10);
    return Number.isInteger(parsed) && parsed >= 0 && parsed < SKINS.length ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveSkinIndex() {
  try {
    window.localStorage.setItem(SKIN_STORAGE_KEY, String(skinIndex));
  } catch {
    // Sin almacenamiento disponible: la skin dura solo la sesión.
  }
}

// Preferencia global: no vive en Ship, así sobrevive a reset/initGame.
let skinIndex = loadSkinIndex();

function currentSkin() {
  return SKINS[skinIndex];
}

function currentScale() {
  return currentSkin().scale ?? 1;
}

function currentScoreMultiplier() {
  return currentSkin().scoreMultiplier ?? 1;
}

function cycleSkin() {
  skinIndex = (skinIndex + 1) % SKINS.length;
  saveSkinIndex();
}

function traceSkinPath(skin) {
  ctx.beginPath();
  ctx.moveTo(skin.points[0][0], skin.points[0][1]);
  for (let i = 1; i < skin.points.length; i++)
    ctx.lineTo(skin.points[i][0], skin.points[i][1]);
  ctx.closePath();
}

// ── Ship ──────────────────────────────────────────────────────────────────────
const SPEED_DURATION   = 5;  // s
const SPEED_MULTIPLIER = 2;
const TRIPLE_DURATION  = 5;     // s
const TRIPLE_SPREAD    = 0.12;  // rad (~7°) a cada lado
const SHIELD_DURATION  = 8;  // s

class Ship {
  constructor() { this.reset(); }

  reset() {
    this.x      = W / 2;
    this.y      = H / 2;
    this.angle  = -Math.PI / 2;
    this.vx     = 0;
    this.vy     = 0;
    this.thrusting     = false;
    this.invincible    = 3;
    this.shootCooldown = 0;
    this.speedTimer    = 0;
    this.tripleTimer   = 0;
    this.shieldTimer   = 0;
    this.dead          = false;
  }

  get radius() {
    return 12 * currentScale();
  }

  update(dt) {
    if (this.dead) return;
    if (this.invincible    > 0) this.invincible    -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.speedTimer    > 0) this.speedTimer    -= dt;
    if (this.tripleTimer   > 0) this.tripleTimer   -= dt;
    if (this.shieldTimer   > 0) this.shieldTimer   -= dt;

    const ROT    = 3.5;   // rad/s
    const THRUST = 260 * (this.speedTimer > 0 ? SPEED_MULTIPLIER : 1);  // px/s²
    const DRAG   = 0.987;

    if (keys['ArrowLeft'])  this.angle -= ROT * dt;
    if (keys['ArrowRight']) this.angle += ROT * dt;

    this.thrusting = !!keys['ArrowUp'];
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    this.vx *= DRAG;
    this.vy *= DRAG;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  activateSpeed() {
    this.speedTimer = SPEED_DURATION;
  }

  activateTripleShot() {
    this.tripleTimer = TRIPLE_DURATION;
  }

  activateShield() {
    this.shieldTimer = SHIELD_DURATION;
  }

  consumeShield() {
    if (this.shieldTimer <= 0) return false;
    this.shieldTimer = 0;
    return true;
  }

  tryShoot() {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = 21 * currentScale();
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    if (this.tripleTimer > 0) {
      return [-TRIPLE_SPREAD, 0, TRIPLE_SPREAD]
        .map(off => new Bullet(ox, oy, this.angle + off));
    }
    return [new Bullet(ox, oy, this.angle)];
  }

  draw() {
    if (this.dead) return;
    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;

    // Escudo: parpadea en los últimos 2 s
    if (this.shieldTimer > 0 &&
        !(this.shieldTimer <= 2 && Math.floor(this.shieldTimer * 8) % 2 === 1)) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(this.x, this.y, 26 * currentScale(), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(74, 222, 128, 0.12)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    const skin = currentSkin();
    const scale = currentScale();

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.scale(scale, scale);
    ctx.lineWidth = 1.5 / scale;
    ctx.lineJoin  = 'round';

    traceSkinPath(skin);
    if (skin.fill) {
      ctx.fillStyle = skin.fill;
      ctx.fill();
    }
    ctx.strokeStyle = skin.stroke;
    ctx.stroke();

    // Llama del propulsor
    if (this.thrusting && Math.random() > 0.35) {
      ctx.beginPath();
      ctx.moveTo(skin.flameX, -4);
      ctx.lineTo(skin.flameX - rand(6, 14), 0);
      ctx.lineTo(skin.flameX, 4);
      ctx.strokeStyle = skin.flame;
      ctx.stroke();
    }

    ctx.restore();
  }
}

// ── Partículas (explosión) ────────────────────────────────────────────────────
class Particle {
  constructor(x, y) {
    this.x  = x;
    this.y  = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx   = Math.cos(angle) * speed;
    this.vy   = Math.sin(angle) * speed;
    this.life = rand(0.4, 1.1);
    this.ttl  = this.life;
    this.dead = false;
  }

  update(dt) {
    this.x  += this.vx * dt;
    this.y  += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    const alpha = this.ttl / this.life;
    ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
  }
}

// ── Power-ups ─────────────────────────────────────────────────────────────────
const POWERUP_TYPES = {
  speed:  { letter: 'V', color: '#00e5ff' },
  triple: { letter: 'T', color: '#ff9f1c' },
  shield: { letter: 'E', color: '#4ade80' },
};
class PowerUp {
  constructor(x, y, type = 'speed') {
    this.x      = x;
    this.y      = y;
    this.type   = POWERUP_TYPES[type] ? type : 'speed';
    this.radius = 14;
    this.ttl    = 10;
    this.dead   = false;
  }

  update(dt) {
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    const { letter, color } = POWERUP_TYPES[this.type];
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.strokeStyle = color;
    ctx.fillStyle   = color;
    ctx.lineWidth   = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font         = 'bold 15px monospace';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 0, 1);
    ctx.restore();
  }
}

// ── Estado del juego ──────────────────────────────────────────────────────────
let ship, bullets, asteroids, particles, powerups;
let score, lives, level;
let state;      // 'playing' | 'dead' | 'gameover'
let deadTimer;
let shootingStarTimer;

function randomSafePosition() {
  const SAFE_DIST = 130;
  let x, y;
  do {
    x = rand(0, W);
    y = rand(0, H);
  } while (Math.hypot(x - ship.x, y - ship.y) < SAFE_DIST);
  return { x, y };
}

function spawnAsteroids(count) {
  for (let i = 0; i < count; i++) {
    const { x, y } = randomSafePosition();
    asteroids.push(new Asteroid(x, y, 3));
  }
}

function spawnShootingStar() {
  if (asteroids.some(a => a instanceof ShootingStar)) return;
  const { x, y } = randomSafePosition();
  asteroids.push(new ShootingStar(x, y));
}

function initGame() {
  ship          = new Ship();
  bullets   = [];
  asteroids = [];
  particles = [];
  powerups  = [];
  score  = 0;
  lives  = 3;
  level  = 1;
  state  = 'playing';
  shootingStarTimer = rand(6, 10);
  spawnAsteroids(4);
}

function nextLevel() {
  level++;
  bullets   = [];
  particles = [];
  powerups  = [];
  ship.reset();
  shootingStarTimer = rand(10, 18);
  spawnAsteroids(3 + level);
}

function explode(x, y, count = 8) {
  for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
}

function killShip() {
  explode(ship.x, ship.y, 14);
  ship.dead = true;
  lives--;
  if (lives <= 0) {
    state = 'gameover';
  } else {
    state     = 'dead';
    deadTimer = 2;
  }
}

// ── Update ────────────────────────────────────────────────────────────────────
function update(dt) {
  if (pressed('KeyC')) cycleSkin();

  if (state === 'gameover') {
    if (pressed('Space')) initGame();
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    return;
  }

  if (state === 'dead') {
    deadTimer -= dt;
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    asteroids.forEach(a => a.update(dt));
    asteroids = asteroids.filter(a => !a.dead);
    if (deadTimer <= 0) { state = 'playing'; ship.reset(); }
    return;
  }

  // Disparar
  if (pressed('Space')) {
    bullets.push(...ship.tryShoot());
  }

  // Estrella fugaz
  shootingStarTimer -= dt;
  if (shootingStarTimer <= 0) {
    spawnShootingStar();
    shootingStarTimer = rand(10, 18);
  }

  ship.update(dt);
  bullets.forEach(b => b.update(dt));
  asteroids.forEach(a => a.update(dt));
  particles.forEach(p => p.update(dt));
  powerups.forEach(p => p.update(dt));

  bullets   = bullets.filter(b => !b.dead);
  particles = particles.filter(p => !p.dead);
  powerups  = powerups.filter(p => !p.dead);

  // Bala vs asteroide
  const newAsteroids = [];
  for (const b of bullets) {
    for (const a of asteroids) {
      if (!a.dead && !b.dead && dist(b, a) < a.radius) {
        b.dead = true;
        a.dead = true;
        score += (a.points ?? POINTS[a.size]) * currentScoreMultiplier();
        explode(a.x, a.y, a.size * 5);
        newAsteroids.push(...a.split());
        if (powerups.length === 0) {
          const type = ['speed', 'triple', 'shield'][Math.floor(Math.random() * 3)];
          powerups.push(new PowerUp(a.x, a.y, type));
        }
      }
    }
  }
  asteroids = asteroids.filter(a => !a.dead).concat(newAsteroids);
  bullets   = bullets.filter(b => !b.dead);

  // Nave vs power-up
  for (const p of powerups) {
    if (!p.dead && dist(ship, p) < ship.radius + p.radius) {
      p.dead = true;
      if (p.type === 'triple') ship.activateTripleShot();
      else if (p.type === 'shield') ship.activateShield();
      else ship.activateSpeed();
      explode(p.x, p.y, 8);
    }
  }
  powerups = powerups.filter(p => !p.dead);

  // Nave vs asteroide
  if (ship.invincible <= 0) {
    for (const a of asteroids) {
      if (dist(ship, a) < ship.radius + a.radius * 0.82) {
        if (ship.consumeShield()) {
          // El escudo absorbe el impacto: sin split ni puntos, y con gracia breve
          a.dead = true;
          ship.invincible = 1;
          explode(a.x, a.y, a.size * 5);
        } else {
          killShip();
        }
        break;
      }
    }
  }
  asteroids = asteroids.filter(a => !a.dead);

  // Nivel completado
  if (asteroids.length === 0) nextLevel();
}

// ── Draw ──────────────────────────────────────────────────────────────────────
function drawLifeIcon(x, y) {
  const skin = currentSkin();
  const scale = 0.45 / (skin.scale ?? 1);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.scale(scale, scale);
  ctx.lineWidth = 1.2 / scale;   // compensa la escala para mantener ~1.2 px
  ctx.lineJoin  = 'round';

  traceSkinPath(skin);
  if (skin.fill) {
    ctx.fillStyle = skin.fill;
    ctx.fill();
  }
  ctx.strokeStyle = skin.stroke;
  ctx.stroke();
  ctx.restore();
}

function drawHUD() {
  ctx.fillStyle = '#fff';
  ctx.font = '15px monospace';

  ctx.textAlign = 'left';
  ctx.fillText(`SCORE  ${score}`, 14, 26);

  if (ship.speedTimer > 0) {
    ctx.fillStyle = POWERUP_TYPES.speed.color;
    ctx.fillText(`VELOCIDAD ${Math.ceil(ship.speedTimer)}s`, 14, 46);
    ctx.fillStyle = '#fff';
  }

  if (ship.tripleTimer > 0) {
    ctx.fillStyle = POWERUP_TYPES.triple.color;
    ctx.fillText(`TRIPLE ${Math.ceil(ship.tripleTimer)}s`, 14, 66);
    ctx.fillStyle = '#fff';
  }

  if (ship.shieldTimer > 0) {
    ctx.fillStyle = POWERUP_TYPES.shield.color;
    ctx.fillText(`ESCUDO ${Math.ceil(ship.shieldTimer)}s`, 14, 86);
    ctx.fillStyle = '#fff';
  }

  ctx.textAlign = 'center';
  ctx.fillText(`NIVEL ${level}`, W / 2, 26);

  for (let i = 0; i < lives; i++)
    drawLifeIcon(W - 16 - i * 22, 18);

  ctx.textAlign = 'left';
  const mult = currentScoreMultiplier();
  const multLabel = mult > 1 ? `  x${mult} PUNTOS` : '';
  ctx.fillText(`SKIN: ${currentSkin().name}${multLabel}  [C]`, 14, H - 14);
}

function drawOverlay(title, sub) {
  ctx.textAlign   = 'center';
  ctx.fillStyle   = '#fff';
  ctx.font        = 'bold 46px monospace';
  ctx.fillText(title, W / 2, H / 2 - 18);
  ctx.font        = '18px monospace';
  ctx.fillStyle   = 'rgba(255,255,255,0.65)';
  ctx.fillText(sub, W / 2, H / 2 + 22);
}

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  particles.forEach(p => p.draw());
  asteroids.forEach(a => a.draw());
  powerups.forEach(p => p.draw());
  bullets.forEach(b => b.draw());
  ship.draw();

  drawHUD();

  if (state === 'gameover')
    drawOverlay('GAME OVER', `PUNTAJE: ${score}   —   ESPACIO PARA REINICIAR`);
}

// ── Loop principal ────────────────────────────────────────────────────────────
let lastTime = null;

function loop(ts) {
  const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
  lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

initGame();
requestAnimationFrame(loop);
