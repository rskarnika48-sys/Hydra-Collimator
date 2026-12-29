(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // UI Elements
  const hud = document.getElementById('hud');
  const startScreen = document.getElementById('start-screen');
  const pauseScreen = document.getElementById('pause-screen');
  const levelCompleteScreen = document.getElementById('level-complete-screen');
  const gameoverScreen = document.getElementById('gameover-screen');

  const scoreVal = document.getElementById('score-val');
  const waveVal = document.getElementById('wave-val');
  const comboVal = document.getElementById('combo-val');
  const hullBar = document.getElementById('hull-bar');
  const hullText = document.getElementById('hull-text');
  const energyBar = document.getElementById('energy-bar');
  const energyText = document.getElementById('energy-text');

  const finalScoreEl = document.getElementById('final-score');
  const finalWaveEl = document.getElementById('final-wave');
  const highScoreEl = document.getElementById('high-score');
  const endBadgeEl = document.getElementById('end-badge');
  const endTitleEl = document.getElementById('end-title');

  const startBtn = document.getElementById('start-btn');
  const resumeBtn = document.getElementById('resume-btn');
  const restartPauseBtn = document.getElementById('restart-pause-btn');
  const menuPauseBtn = document.getElementById('menu-pause-btn');
  const nextLevelBtn = document.getElementById('next-level-btn');
  const menuCompleteBtn = document.getElementById('menu-complete-btn');
  const completedLevelNumEl = document.getElementById('completed-level-num');
  const completedLevelMsgEl = document.getElementById('completed-level-msg');
  const restartBtn = document.getElementById('restart-btn');
  const menuGameoverBtn = document.getElementById('menu-gameover-btn');
  const hudResetBtn = document.getElementById('hud-reset-btn');
  const hudMenuBtn = document.getElementById('hud-menu-btn');
  const muteBtn = document.getElementById('mute-btn');
  const levelBtns = document.querySelectorAll('.level-btn');

  // Audio Synthesizer (Web Audio API)
  let audioCtx = null;
  let isMuted = false;

  function initAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function playSound(type) {
    if (isMuted || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'shoot') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.09);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (type === 'beam') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140 + Math.random() * 30, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (type === 'explosion') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(35, now + 0.22);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.22);
    } else if (type === 'nova') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(90, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.35);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (type === 'powerup') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.16);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.16);
    }
  }

  // Canvas Resize
  let width = window.innerWidth;
  let height = window.innerHeight;
  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;
  }
  window.addEventListener('resize', resize);
  resize();

  // Game State
  let state = 'START'; // START, PLAYING, PAUSED, GAMEOVER
  let score = 0;
  let highScore = Number(localStorage.getItem('hydra_collimator_highscore') || 0);
  let maxUnlockedLevel = Number(localStorage.getItem('hydra_collimator_unlocked') || 1);
  let selectedLevel = 1;
  let wave = 1;
  let combo = 1;
  let comboTimer = 0;
  let screenShake = 0;
  let gridOffset = 0;

  // Input State
  const keys = {};
  const mouse = { x: width / 2, y: height / 2, left: false, right: false };

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (code === 'Space' || code.startsWith('Arrow')) {
      e.preventDefault();
    }
    keys[code] = true;
    if ((code === 'KeyP' || code === 'Escape') && (state === 'PLAYING' || state === 'PAUSED')) {
      togglePause();
    }
    if (code === 'KeyE' && state === 'PLAYING') {
      triggerNova();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) mouse.left = true;
    if (e.button === 2) mouse.right = true;
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.left = false;
    if (e.button === 2) mouse.right = false;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Entities
  let player;
  let wingmen = [];
  let bullets = [];
  let enemyBullets = [];
  let enemies = [];
  let particles = [];
  let powerups = [];
  let floatingTexts = [];
  let novaWaves = [];
  let stars = [];

  function initStars() {
    stars = [];
    for (let i = 0; i < 110; i++) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: Math.random() * 1.8 + 0.4,
        alpha: Math.random() * 0.7 + 0.2,
        speed: Math.random() * 18 + 6
      });
    }
  }
  initStars();

  function resetGame(startLevel = selectedLevel) {
    score = 0;
    wave = startLevel;
    combo = 1;
    comboTimer = 0;
    screenShake = 0;

    player = {
      x: width / 2,
      y: height / 2,
      vx: 0,
      vy: 0,
      radius: 16,
      angle: 0,
      hull: 100,
      maxHull: 100,
      energy: 100,
      maxEnergy: 100,
      fireCooldown: 0,
      invuln: 0,
      beamActive: false
    };

    wingmen = [
      { offsetAngle: -Math.PI / 2, dist: 36, cooldown: 0, angle: 0 },
      { offsetAngle: Math.PI / 2, dist: 36, cooldown: 0.2, angle: 0 }
    ];

    bullets = [];
    enemyBullets = [];
    enemies = [];
    particles = [];
    powerups = [];
    floatingTexts = [];
    novaWaves = [];

    spawnWave(wave);
    updateHUD();
  }

  const LEVEL_CONFIG = {
    1: { name: 'EASY', count: 6, hpMult: 0.75, speedMult: 0.8, tier3Chance: 0.1, tier2Chance: 0.35, color: '#00ff9d' },
    2: { name: 'MEDIUM', count: 8, hpMult: 0.85, speedMult: 0.9, tier3Chance: 0.18, tier2Chance: 0.42, color: '#ffb800' }
  };

  function spawnWave(waveNum) {
    const cfg = LEVEL_CONFIG[waveNum] || LEVEL_CONFIG[2];
    for (let i = 0; i < cfg.count; i++) {
      const r = Math.random();
      const tier = r < cfg.tier3Chance ? 3 : (r < cfg.tier3Chance + cfg.tier2Chance ? 2 : 1);
      spawnEnemyAtEdge(tier);
    }
    addFloatingText(width / 2, height * 0.25, `LEVEL ${waveNum}/2 — ${cfg.name}`, cfg.color, 24);
    if (waveNum === 2) {
      addFloatingText(width / 2, height * 0.32, 'WINGMAN DRONES DEPLOYED', '#00ff9d', 16);
    }
  }

  function spawnEnemyAtEdge(tier) {
    let x, y;
    const side = Math.floor(Math.random() * 4);
    const pad = 40;
    if (side === 0) { x = Math.random() * width; y = -pad; }
    else if (side === 1) { x = width + pad; y = Math.random() * height; }
    else if (side === 2) { x = Math.random() * width; y = height + pad; }
    else { x = -pad; y = Math.random() * height; }

    createEnemy(x, y, tier);
  }

  function createEnemy(x, y, tier) {
    const lvl = LEVEL_CONFIG[wave] || LEVEL_CONFIG[2];
    const configs = {
      3: { radius: 28, hp: Math.round(95 * lvl.hpMult), speed: Math.round(70 * lvl.speedMult), color: '#ff2a85', score: 150 },
      2: { radius: 18, hp: Math.round(42 * lvl.hpMult), speed: Math.round(110 * lvl.speedMult), color: '#ffb800', score: 80 },
      1: { radius: 11, hp: Math.round(18 * lvl.hpMult), speed: Math.round(160 * lvl.speedMult), color: '#b84dff', score: 40 }
    };
    const cfg = configs[tier];
    enemies.push({
      x, y,
      tier,
      radius: cfg.radius,
      hp: cfg.hp,
      maxHp: cfg.hp,
      speed: cfg.speed,
      color: cfg.color,
      score: cfg.score,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 3,
      shootTimer: Math.random() * 2.5 + 1.5
    });
  }

  function addFloatingText(x, y, text, color = '#fff', size = 15) {
    floatingTexts.push({ x, y, text, color, size, life: 1.0, vy: -35 });
  }

  function spawnParticles(x, y, color, count = 12, speed = 180) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = Math.random() * speed + 30;
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: Math.random() * 3 + 1.2,
        color,
        life: 1.0,
        decay: Math.random() * 1.4 + 0.9
      });
    }
  }

  function triggerNova() {
    if (player.energy < 60) {
      addFloatingText(player.x, player.y - 26, 'LOW ENERGY', '#ff2a85', 13);
      return;
    }
    player.energy -= 60;
    screenShake = 14;
    playSound('nova');

    novaWaves.push({ x: player.x, y: player.y, radius: 10, maxRadius: 280, life: 1.0 });
    enemyBullets = [];

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const dist = Math.hypot(e.x - player.x, e.y - player.y);
      if (dist < 280) {
        e.hp -= 120;
        spawnParticles(e.x, e.y, '#00f0ff', 10, 220);
        if (e.hp <= 0) {
          killEnemy(i, true);
        }
      }
    }
  }

  function killEnemy(index, vaporizedByBeam) {
    const e = enemies[index];
    enemies.splice(index, 1);

    playSound('explosion');
    screenShake = Math.min(screenShake + e.tier * 2.5, 14);
    spawnParticles(e.x, e.y, e.color, 12 + e.tier * 6, 200);

    // Combo & Score
    combo = Math.min(combo + 1, 12);
    comboTimer = 2.6;
    const pts = e.score * combo;
    score += pts;
    addFloatingText(e.x, e.y, `+${pts}`, vaporizedByBeam ? '#00f0ff' : '#ffb800', 15);

    // Split mechanic if NOT vaporized by Collimator Beam
    if (!vaporizedByBeam && e.tier > 1) {
      for (let s = 0; s < 2; s++) {
        const offsetAngle = Math.random() * Math.PI * 2;
        createEnemy(
          e.x + Math.cos(offsetAngle) * 14,
          e.y + Math.sin(offsetAngle) * 14,
          e.tier - 1
        );
      }
    }

    // Powerup drop chance
    if (Math.random() < 0.14) {
      powerups.push({
        x: e.x,
        y: e.y,
        type: Math.random() < 0.5 ? 'hull' : 'energy',
        radius: 10,
        life: 9.0
      });
    }
  }

  function updateHUD() {
    const lvl = LEVEL_CONFIG[wave] || LEVEL_CONFIG[2];
    scoreVal.textContent = String(score).padStart(6, '0');
    waveVal.textContent = `${wave}/2 ${lvl.name}`;
    comboVal.textContent = `x${combo}`;

    const hullPct = Math.max(0, Math.round((player.hull / player.maxHull) * 100));
    const energyPct = Math.max(0, Math.round((player.energy / player.maxEnergy) * 100));

    hullBar.style.width = `${hullPct}%`;
    hullText.textContent = `${hullPct}%`;
    energyBar.style.width = `${energyPct}%`;
    energyText.textContent = `${energyPct}%`;
  }

  function togglePause() {
    if (state === 'PLAYING') {
      state = 'PAUSED';
      pauseScreen.classList.remove('hidden');
    } else if (state === 'PAUSED') {
      state = 'PLAYING';
      pauseScreen.classList.add('hidden');
    }
  }

  function endGame(isVictory = false) {
    state = 'GAMEOVER';
    if (score > highScore) {
      highScore = score;
      localStorage.setItem('hydra_collimator_highscore', String(highScore));
    }
    if (isVictory) {
      endBadgeEl.textContent = 'SECTOR SECURED';
      endBadgeEl.classList.remove('danger');
      endTitleEl.innerHTML = 'MISSION <span>COMPLETE</span>';
    } else {
      endBadgeEl.textContent = 'CORE BREACH DETECTED';
      endBadgeEl.classList.add('danger');
      endTitleEl.innerHTML = 'SYSTEM <span>OFFLINE</span>';
    }
    finalScoreEl.textContent = score.toLocaleString();
    finalWaveEl.textContent = `${wave} / 2`;
    highScoreEl.textContent = highScore.toLocaleString();
    hud.classList.add('hidden');
    gameoverScreen.classList.remove('hidden');
  }

  // Update Loop
  function update(dt) {
    gridOffset = (gridOffset + dt * 28) % 50;

    // Stars
    for (const s of stars) {
      s.y += s.speed * dt;
      if (s.y > height) {
        s.y = 0;
        s.x = Math.random() * width;
      }
    }

    if (state !== 'PLAYING') return;

    // Screen shake decay
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 28);

    // Combo decay
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 1;
    }

    // Player Movement
    let mx = 0, my = 0;
    if (keys['KeyW'] || keys['ArrowUp']) my -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) my += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) mx += 1;

    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      mx /= len;
      my /= len;
      const accel = 1350;
      player.vx += mx * accel * dt;
      player.vy += my * accel * dt;

      // Thruster particles
      if (Math.random() < 0.7) {
        particles.push({
          x: player.x - Math.cos(player.angle) * 14,
          y: player.y - Math.sin(player.angle) * 14,
          vx: -mx * 90 + (Math.random() - 0.5) * 40,
          vy: -my * 90 + (Math.random() - 0.5) * 40,
          radius: Math.random() * 2.5 + 1,
          color: '#00f0ff',
          life: 0.45,
          decay: 1.8
        });
      }
    }

    // Friction & Clamp
    player.vx *= Math.pow(0.06, dt);
    player.vy *= Math.pow(0.06, dt);
    player.x = Math.max(player.radius, Math.min(width - player.radius, player.x + player.vx * dt));
    player.y = Math.max(player.radius, Math.min(height - player.radius, player.y + player.vy * dt));
    player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

    if (player.invuln > 0) player.invuln -= dt;
    if (player.fireCooldown > 0) player.fireCooldown -= dt;

    // Collimator Beam (Right Click or Shift)
    const wantsBeam = mouse.right || keys['ShiftLeft'] || keys['ShiftRight'];
    if (wantsBeam && player.energy > 2) {
      player.beamActive = true;
      player.energy = Math.max(0, player.energy - 34 * dt);
      if (Math.random() < 0.35) playSound('beam');

      // Raycast beam against enemies
      const bx = Math.cos(player.angle);
      const by = Math.sin(player.angle);
      const beamLen = Math.max(width, height) * 1.2;

      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        const dx = e.x - player.x;
        const dy = e.y - player.y;
        const proj = dx * bx + dy * by;
        if (proj > 0 && proj < beamLen) {
          const perp = Math.abs(dx * by - dy * bx);
          if (perp < e.radius + 7) {
            e.hp -= 165 * dt;
            if (Math.random() < 0.3) spawnParticles(e.x, e.y, '#00f0ff', 2, 90);
            if (e.hp <= 0) {
              killEnemy(i, true);
            }
          }
        }
      }
    } else {
      player.beamActive = false;
      player.energy = Math.min(player.maxEnergy, player.energy + 16 * dt);
    }

    // Primary Pulse Fire (Left Click or Space)
    if ((mouse.left || keys['Space']) && !player.beamActive && player.fireCooldown <= 0) {
      player.fireCooldown = 0.13;
      const spd = 720;
      bullets.push({
        x: player.x + Math.cos(player.angle) * 18,
        y: player.y + Math.sin(player.angle) * 18,
        vx: Math.cos(player.angle) * spd,
        vy: Math.sin(player.angle) * spd,
        radius: 4,
        life: 1.5
      });
      playSound('shoot');
    }

    // Update Two Wingman Shooters (active from Level 2+)
    if (wave >= 2) {
      for (const w of wingmen) {
        w.x = player.x + Math.cos(player.angle + w.offsetAngle) * w.dist;
        w.y = player.y + Math.sin(player.angle + w.offsetAngle) * w.dist;
        if (w.cooldown > 0) w.cooldown -= dt;

        if (enemies.length > 0) {
          let nearest = enemies[0];
          let minDist = Math.hypot(nearest.x - w.x, nearest.y - w.y);
          for (let i = 1; i < enemies.length; i++) {
            const d = Math.hypot(enemies[i].x - w.x, enemies[i].y - w.y);
            if (d < minDist) {
              minDist = d;
              nearest = enemies[i];
            }
          }
          w.angle = Math.atan2(nearest.y - w.y, nearest.x - w.x);
          if (w.cooldown <= 0 && minDist < 520) {
            w.cooldown = 0.42;
            const spd = 640;
            bullets.push({
              x: w.x + Math.cos(w.angle) * 10,
              y: w.y + Math.sin(w.angle) * 10,
              vx: Math.cos(w.angle) * spd,
              vy: Math.sin(w.angle) * spd,
              radius: 3.2,
              life: 1.2
            });
          }
        } else {
          w.angle = player.angle;
        }
      }
    }

    // Update Bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > width + 20 || b.y < -20 || b.y > height + 20) {
        bullets.splice(i, 1);
        continue;
      }

      for (let j = enemies.length - 1; j >= 0; j--) {
        const e = enemies[j];
        if (Math.hypot(b.x - e.x, b.y - e.y) < b.radius + e.radius) {
          e.hp -= 24;
          spawnParticles(b.x, b.y, '#00f0ff', 4, 100);
          bullets.splice(i, 1);
          if (e.hp <= 0) {
            killEnemy(j, false);
          }
          break;
        }
      }
    }

    // Update Enemy Bullets
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
      const eb = enemyBullets[i];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      eb.life -= dt;
      if (eb.life <= 0) {
        enemyBullets.splice(i, 1);
        continue;
      }
      if (player.invuln <= 0 && Math.hypot(eb.x - player.x, eb.y - player.y) < eb.radius + player.radius) {
        damagePlayer(12);
        enemyBullets.splice(i, 1);
      }
    }

    // Update Enemies
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const ang = Math.atan2(player.y - e.y, player.x - e.x);
      e.x += Math.cos(ang) * e.speed * dt;
      e.y += Math.sin(ang) * e.speed * dt;
      e.angle += e.spin * dt;

      // Tier 3 occasionally fires plasma orbs
      if (e.tier === 3) {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.shootTimer = Math.max(1.4, 3.2 - wave * 0.1);
          enemyBullets.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(ang) * 230,
            vy: Math.sin(ang) * 230,
            radius: 5,
            life: 4.0
          });
        }
      }

      // Player collision
      if (player.invuln <= 0 && Math.hypot(e.x - player.x, e.y - player.y) < e.radius + player.radius - 2) {
        damagePlayer(15 + e.tier * 5);
        killEnemy(i, true);
      }
    }

    // Powerups
    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i];
      p.life -= dt;
      if (p.life <= 0) {
        powerups.splice(i, 1);
        continue;
      }
      if (Math.hypot(p.x - player.x, p.y - player.y) < p.radius + player.radius + 6) {
        playSound('powerup');
        if (p.type === 'hull') {
          player.hull = Math.min(player.maxHull, player.hull + 25);
          addFloatingText(p.x, p.y, '+25 HULL', '#00ff9d', 15);
        } else {
          player.energy = Math.min(player.maxEnergy, player.energy + 40);
          addFloatingText(p.x, p.y, '+40 ENERGY', '#00f0ff', 15);
        }
        powerups.splice(i, 1);
      }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= pt.decay * dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    // Nova Waves
    for (let i = novaWaves.length - 1; i >= 0; i--) {
      const nw = novaWaves[i];
      nw.radius += 680 * dt;
      nw.life = 1 - nw.radius / nw.maxRadius;
      if (nw.life <= 0) novaWaves.splice(i, 1);
    }

    // Floating Texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt * 1.1;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    // Next Level or Victory
    if (enemies.length === 0) {
      if (wave < 2) {
        completeLevel();
      } else {
        endGame(true);
      }
    }

    updateHUD();
  }

  function damagePlayer(amount) {
    player.hull -= amount;
    player.invuln = 0.65;
    screenShake = 16;
    combo = 1;
    playSound('explosion');
    spawnParticles(player.x, player.y, '#ff2a85', 18, 220);
    addFloatingText(player.x, player.y - 20, `-${amount}`, '#ff2a85', 18);
    if (player.hull <= 0) {
      player.hull = 0;
      updateHUD();
      endGame();
    }
  }

  // Render Loop
  function draw() {
    ctx.save();
    ctx.fillStyle = '#040711';
    ctx.fillRect(0, 0, width, height);

    if (screenShake > 0) {
      ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
    }

    // Cyber Grid
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.06)';
    ctx.lineWidth = 1;
    const step = 50;
    for (let x = 0; x < width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = gridOffset; y < height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Stars
    for (const s of stars) {
      ctx.fillStyle = `rgba(200, 235, 255, ${s.alpha})`;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }

    if (state === 'START') {
      ctx.restore();
      return;
    }

    // Nova Waves
    for (const nw of novaWaves) {
      ctx.beginPath();
      ctx.arc(nw.x, nw.y, nw.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(0, 240, 255, ${nw.life})`;
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    // Powerups
    for (const p of powerups) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = p.type === 'hull' ? '#00ff9d' : '#00f0ff';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#040711';
      ctx.font = 'bold 12px Orbitron';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.type === 'hull' ? '+' : '⚡', 0, 1);
      ctx.restore();
    }

    // Collimator Beam
    if (player.beamActive) {
      const beamLen = Math.max(width, height) * 1.2;
      const ex = player.x + Math.cos(player.angle) * beamLen;
      const ey = player.y + Math.sin(player.angle) * beamLen;

      ctx.save();
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Muzzle flare
      ctx.fillStyle = '#00f0ff';
      ctx.beginPath();
      ctx.arc(player.x + Math.cos(player.angle) * 18, player.y + Math.sin(player.angle) * 18, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Bullets
    ctx.save();
    ctx.fillStyle = '#00f0ff';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 10;
    for (const b of bullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Enemy Bullets
    ctx.save();
    ctx.fillStyle = '#ff2a85';
    ctx.shadowColor = '#ff2a85';
    ctx.shadowBlur = 10;
    for (const eb of enemyBullets) {
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, eb.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Enemies
    for (const e of enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);
      ctx.strokeStyle = e.color;
      ctx.fillStyle = 'rgba(10, 16, 34, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = e.color;
      ctx.shadowBlur = 14;

      const sides = e.tier === 3 ? 6 : (e.tier === 2 ? 4 : 3);
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        const px = Math.cos(a) * e.radius;
        const py = Math.sin(a) * e.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner core
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();

      // Hydra orbiting heads/tendrils for Tier 2 & 3
      if (e.tier >= 2) {
        const heads = e.tier === 3 ? 3 : 2;
        for (let h = 0; h < heads; h++) {
          const ha = (h / heads) * Math.PI * 2 + e.angle * 1.5;
          const hx = Math.cos(ha) * (e.radius + 7);
          const hy = Math.sin(ha) * (e.radius + 7);
          ctx.beginPath();
          ctx.arc(hx, hy, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Health bar for damaged Tier 2 & 3 enemies
      if (e.tier >= 2 && e.hp < e.maxHp) {
        const barW = e.radius * 1.8;
        const barH = 4;
        const bx = e.x - barW / 2;
        const by = e.y - e.radius - 14;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(bx, by, barW, barH);
        ctx.fillStyle = e.color;
        ctx.fillRect(bx, by, barW * Math.max(0, e.hp / e.maxHp), barH);
      }
    }

    // Player Ship
    if (player.invuln <= 0 || Math.floor(player.invuln * 20) % 2 === 0) {
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);
      ctx.strokeStyle = '#00f0ff';
      ctx.fillStyle = '#0a1930';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 16;

      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(-14, -13);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-14, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cockpit glow
      ctx.fillStyle = '#00f0ff';
      ctx.beginPath();
      ctx.arc(3, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw Two Attached Wingman Shooters (Level 2+)
    if (wave >= 2) {
      for (const w of wingmen) {
        if (w.x === undefined) continue;
        // Energy tether attaching drone to player ship
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 255, 157, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(player.x, player.y);
        ctx.lineTo(w.x, w.y);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.translate(w.x, w.y);
        ctx.rotate(w.angle);
        ctx.strokeStyle = '#00ff9d';
        ctx.fillStyle = '#081a24';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#00ff9d';
        ctx.shadowBlur = 10;

        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-7, -6);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-7, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Particles
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating Texts
    for (const ft of floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.fillStyle = ft.color;
      ctx.font = `bold ${ft.size}px Orbitron`;
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // Collimator Targeting Reticle
    ctx.save();
    ctx.translate(mouse.x, mouse.y);
    const reticleRadius = player.beamActive ? 12 : 18;
    ctx.strokeStyle = player.beamActive ? '#ffffff' : 'rgba(0, 240, 255, 0.75)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, reticleRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-reticleRadius - 6, 0);
    ctx.lineTo(-reticleRadius + 3, 0);
    ctx.moveTo(reticleRadius - 3, 0);
    ctx.lineTo(reticleRadius + 6, 0);
    ctx.moveTo(0, -reticleRadius - 6);
    ctx.lineTo(0, -reticleRadius + 3);
    ctx.moveTo(0, reticleRadius - 3);
    ctx.lineTo(0, reticleRadius + 6);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  // Main Loop
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Button Handlers
  startBtn.addEventListener('click', () => {
    initAudio();
    startScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    resetGame();
    state = 'PLAYING';
  });

  resumeBtn.addEventListener('click', togglePause);

  restartPauseBtn.addEventListener('click', () => {
    pauseScreen.classList.add('hidden');
    resetGame();
    state = 'PLAYING';
  });

  restartBtn.addEventListener('click', () => {
    gameoverScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    resetGame();
    state = 'PLAYING';
  });

  function updateLevelButtons() {
    levelBtns.forEach((btn) => {
      const lvl = Number(btn.dataset.level);
      const diffLabel = LEVEL_CONFIG[lvl].name;
      const diffSpan = btn.querySelector('.lvl-diff');
      if (lvl <= maxUnlockedLevel) {
        btn.disabled = false;
        btn.classList.remove('locked');
        btn.classList.add('unlocked');
        diffSpan.textContent = diffLabel;
      } else {
        btn.disabled = true;
        btn.classList.add('locked');
        btn.classList.remove('unlocked');
        diffSpan.textContent = `🔒 ${diffLabel}`;
      }
      btn.classList.toggle('selected', lvl === selectedLevel);
    });
  }
  updateLevelButtons();

  levelBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const lvl = Number(btn.dataset.level);
      if (lvl <= maxUnlockedLevel) {
        selectedLevel = lvl;
        updateLevelButtons();
      }
    });
  });

  function goToMainMenu() {
    state = 'START';
    pauseScreen.classList.add('hidden');
    levelCompleteScreen.classList.add('hidden');
    gameoverScreen.classList.add('hidden');
    hud.classList.add('hidden');
    updateLevelButtons();
    startScreen.classList.remove('hidden');
  }

  muteBtn.addEventListener('click', () => {
    isMuted = !isMuted;
    muteBtn.textContent = isMuted ? '🔇' : '🔊';
  });

  function completeLevel() {
    state = 'LEVEL_COMPLETE';
    const nextLvl = wave + 1;
    if (nextLvl <= 2 && nextLvl > maxUnlockedLevel) {
      maxUnlockedLevel = nextLvl;
      localStorage.setItem('hydra_collimator_unlocked', String(maxUnlockedLevel));
    }
    completedLevelNumEl.textContent = wave;
    completedLevelMsgEl.textContent = `Level ${nextLvl} (${LEVEL_CONFIG[nextLvl].name}) is now unlocked!`;
    levelCompleteScreen.classList.remove('hidden');
  }

  nextLevelBtn.addEventListener('click', () => {
    levelCompleteScreen.classList.add('hidden');
    wave += 1;
    selectedLevel = wave;
    player.hull = Math.min(player.maxHull, player.hull + 20);
    player.energy = player.maxEnergy;
    bullets = [];
    enemyBullets = [];
    powerups = [];
    spawnWave(wave);
    updateHUD();
    state = 'PLAYING';
  });

  menuCompleteBtn.addEventListener('click', goToMainMenu);
  menuPauseBtn.addEventListener('click', goToMainMenu);
  menuGameoverBtn.addEventListener('click', goToMainMenu);
  hudMenuBtn.addEventListener('click', goToMainMenu);
  hudResetBtn.addEventListener('click', () => {
    resetGame();
    state = 'PLAYING';
  });
})();
