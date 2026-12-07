import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3021;
const publicDir = path.join(__dirname, "public");

let arcadeCount = 42;
let highScore = 1250;
let bombsFired = 0;
const leaderboard = [
  { callsign: "AETH-PRIME", score: 2840, wave: 6, date: "2026-10-26" },
  { callsign: "SEEKER-09", score: 1950, wave: 4, date: "2026-10-25" },
  { callsign: "KEEPER-77", score: 1420, wave: 3, date: "2026-10-24" },
  { callsign: "NAVIGATOR-42", score: 1250, wave: 3, date: "2026-10-23" },
  { callsign: "OBSERV-PILOT", score: 980, wave: 2, date: "2026-10-22" }
];

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml"
};

const ARCADE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AETHERIUM NEXUS // CYBER PULSE DEFENDER (PHASER 3)</title>
  <script src="/vendor/phaser.min.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
    body {
      background: #020617;
      color: #e2e8f0;
      font-family: 'JetBrains Mono', monospace;
      overflow: hidden;
      width: 100vw;
      height: 100vh;
    }
    .orbitron { font-family: 'Orbitron', sans-serif; }
    #top-bar {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 52px;
      z-index: 30;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0 16px;
      background: rgba(2, 6, 23, 0.88);
      border-bottom: 1px solid rgba(6, 182, 212, 0.3);
      backdrop-filter: blur(12px);
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 700;
      border: 1px solid rgba(6, 182, 212, 0.4);
      background: rgba(8, 51, 68, 0.5);
      color: #67e8f9;
    }
    .links { display: flex; gap: 8px; align-items: center; }
    .btn {
      font-family: 'Orbitron', sans-serif;
      font-size: 10px;
      font-weight: 700;
      text-decoration: none;
      padding: 6px 12px;
      border-radius: 8px;
      border: 1px solid rgba(6, 182, 212, 0.4);
      color: #22d3ee;
      background: rgba(6, 182, 212, 0.12);
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .btn:hover {
      background: rgba(6, 182, 212, 0.28);
      color: #ffffff;
      border-color: #38bdf8;
    }
    #game-container {
      width: 100vw;
      height: 100vh;
      position: absolute;
      top: 0;
      left: 0;
      z-index: 10;
    }
    #crt-overlay {
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 25;
      background: linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.25) 50%);
      background-size: 100% 4px;
      opacity: 0.6;
    }
    #controls-hint {
      position: fixed;
      bottom: 12px;
      left: 16px;
      z-index: 30;
      font-size: 11px;
      color: #94a3b8;
      background: rgba(2, 6, 23, 0.8);
      padding: 6px 12px;
      border-radius: 8px;
      border: 1px solid rgba(51, 65, 85, 0.6);
      pointer-events: none;
    }
  </style>
</head>
<body>
  <div id="top-bar">
    <div style="display: flex; align-items: center; gap: 12px;">
      <span class="badge orbitron">⚡ PORT 3021</span>
      <h1 class="orbitron" style="font-size: 14px; font-weight: 900; letter-spacing: 0.08em; color: #22d3ee;">
        CYBER PULSE DEFENDER // PHASER ARCADE
      </h1>
      <span style="font-size: 11px; color: #a855f7; font-weight: 700;" id="hud-pulse-status">● 40Hz MESH LINKED</span>
    </div>
    <div class="links">
      <a class="btn" href="http://localhost:3014/arcade-city.html" target="_blank">ARCADE CITY (:3014)</a>
      <a class="btn" href="http://localhost:3023" target="_blank">GUILD HUB (:3023)</a>
      <button class="btn" onclick="toggleAudio()" id="btn-audio">AUDIO: ON</button>
    </div>
  </div>

  <div id="controls-hint">
    <span style="color: #38bdf8; font-weight: 700;">[WASD / ARROWS]</span> Move | 
    <span style="color: #38bdf8; font-weight: 700;">[SPACE]</span> Fire Blaster | 
    <span style="color: #f59e0b; font-weight: 700;">[B]</span> 40Hz Kinetic Bomb | 
    <span style="color: #10b981; font-weight: 700;">[R]</span> Restart
  </div>

  <div id="crt-overlay"></div>
  <div id="game-container"></div>

  <script>
    // --- Procedural WebAudio Synthesizer ---
    let audioCtx = null;
    let audioMuted = false;

    function initAudio() {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
    }

    function toggleAudio() {
      audioMuted = !audioMuted;
      document.getElementById('btn-audio').innerText = audioMuted ? 'AUDIO: MUTED' : 'AUDIO: ON';
    }

    function playSound(type) {
      if (audioMuted) return;
      initAudio();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;

      if (type === 'laser') {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.12);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.12);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.12);
      } else if (type === 'hit') {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.linearRampToValueAtTime(60, now + 0.08);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.08);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.08);
      } else if (type === 'explosion') {
        const bufferSize = audioCtx.sampleRate * 0.35;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(600, now);
        filter.frequency.exponentialRampToValueAtTime(50, now + 0.35);
        const gain = audioCtx.createGain();
        gain.gain.setValueAtTime(0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(audioCtx.destination);
        noise.start(now);
      } else if (type === 'crystal') {
        [523.25, 659.25, 783.99, 1046.50].forEach((freq, idx) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.04);
          gain.gain.setValueAtTime(0.12, now + idx * 0.04);
          gain.gain.linearRampToValueAtTime(0.001, now + idx * 0.04 + 0.18);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(now + idx * 0.04);
          osc.stop(now + idx * 0.04 + 0.18);
        });
      } else if (type === 'bomb') {
        // Deep 40Hz sub-harmonic shockwave
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(40, now + 0.7);
        gain.gain.setValueAtTime(0.6, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.8);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.8);
      }
    }

    // --- Procedural Asset Generation in Phaser 3 ---
    function createProceduralTextures(scene) {
      // 1. Player Interceptor (Cyan & Gold Cyber Vessel)
      const gShip = scene.make.graphics({ x: 0, y: 0, add: false });
      gShip.fillStyle(0x06b6d4, 1);
      gShip.beginPath();
      gShip.moveTo(24, 0);
      gShip.lineTo(48, 40);
      gShip.lineTo(36, 34);
      gShip.lineTo(24, 44);
      gShip.lineTo(12, 34);
      gShip.lineTo(0, 40);
      gShip.closePath();
      gShip.fillPath();

      // Cockpit & Trim
      gShip.fillStyle(0x38bdf8, 1);
      gShip.fillRect(21, 14, 6, 16);
      gShip.fillStyle(0xf59e0b, 1);
      gShip.fillRect(10, 30, 4, 8);
      gShip.fillRect(34, 30, 4, 8);
      gShip.generateTexture('playerShip', 48, 48);

      // 2. Cyan Plasma Bolt
      const gBolt = scene.make.graphics({ x: 0, y: 0, add: false });
      gBolt.fillStyle(0x38bdf8, 1);
      gBolt.fillRoundedRect(0, 0, 6, 18, 3);
      gBolt.fillStyle(0xffffff, 1);
      gBolt.fillRect(2, 2, 2, 14);
      gBolt.generateTexture('playerLaser', 6, 18);

      // 3. Enemy Scout (Glitch Drone)
      const gScout = scene.make.graphics({ x: 0, y: 0, add: false });
      gScout.fillStyle(0xf43f5e, 1);
      gScout.beginPath();
      gScout.moveTo(18, 36);
      gScout.lineTo(36, 0);
      gScout.lineTo(26, 8);
      gScout.lineTo(18, 2);
      gScout.lineTo(10, 8);
      gScout.lineTo(0, 0);
      gScout.closePath();
      gScout.fillPath();
      gScout.fillStyle(0xfbbf24, 1);
      gScout.fillCircle(18, 16, 5);
      gScout.generateTexture('enemyScout', 36, 36);

      // 4. Enemy Cruiser (Heavy Armor)
      const gCruiser = scene.make.graphics({ x: 0, y: 0, add: false });
      gCruiser.fillStyle(0xa855f7, 1);
      gCruiser.beginPath();
      gCruiser.moveTo(28, 56);
      gCruiser.lineTo(56, 14);
      gCruiser.lineTo(44, 0);
      gCruiser.lineTo(12, 0);
      gCruiser.lineTo(0, 14);
      gCruiser.closePath();
      gCruiser.fillPath();
      gCruiser.fillStyle(0xef4444, 1);
      gCruiser.fillRect(22, 20, 12, 18);
      gCruiser.generateTexture('enemyCruiser', 56, 56);

      // 5. Enemy Laser
      const gEnLaser = scene.make.graphics({ x: 0, y: 0, add: false });
      gEnLaser.fillStyle(0xf43f5e, 1);
      gEnLaser.fillCircle(4, 4, 4);
      gEnLaser.generateTexture('enemyLaser', 8, 8);

      // 6. Phonon Crystal Pickup
      const gCryst = scene.make.graphics({ x: 0, y: 0, add: false });
      gCryst.fillStyle(0x06b6d4, 1);
      gCryst.beginPath();
      gCryst.moveTo(12, 0);
      gCryst.lineTo(24, 12);
      gCryst.lineTo(12, 24);
      gCryst.lineTo(0, 12);
      gCryst.closePath();
      gCryst.fillPath();
      gCryst.fillStyle(0xffffff, 0.9);
      gCryst.fillCircle(12, 12, 4);
      gCryst.generateTexture('pickupCrystal', 24, 24);

      // 7. Kinetic Stomp Bomb Pickup
      const gBomb = scene.make.graphics({ x: 0, y: 0, add: false });
      gBomb.fillStyle(0xf59e0b, 1);
      gBomb.fillCircle(14, 14, 14);
      gBomb.fillStyle(0x020617, 1);
      gBomb.fillCircle(14, 14, 8);
      gBomb.fillStyle(0xfbbf24, 1);
      gBomb.fillCircle(14, 14, 4);
      gBomb.generateTexture('pickupBomb', 28, 28);

      // 8. Particle Spark
      const gSpark = scene.make.graphics({ x: 0, y: 0, add: false });
      gSpark.fillStyle(0x38bdf8, 1);
      gSpark.fillCircle(3, 3, 3);
      gSpark.generateTexture('spark', 6, 6);

      // 9. Shockwave Ring
      const gWave = scene.make.graphics({ x: 0, y: 0, add: false });
      gWave.lineStyle(4, 0x06b6d4, 1);
      gWave.strokeCircle(64, 64, 60);
      gWave.generateTexture('shockwave', 128, 128);
    }

    // --- Main Phaser Arcade Scene ---
    class DefenderScene extends Phaser.Scene {
      constructor() {
        super('DefenderScene');
        this.score = 0;
        this.highScore = 1250;
        this.wave = 1;
        this.playerHealth = 100;
        this.bombStock = 2;
        this.laserLevel = 1;
        this.gameOver = false;
        this.lastFired = 0;
        this.fireRateMs = 180;
      }

      preload() {
        this.load.image('bg', '/assets/bg.png');
        this.load.image('logo', '/assets/logo.png');
      }

      create() {
        createProceduralTextures(this);
        const { width, height } = this.scale;

        // Parallax Starfield & Background
        this.bg = this.add.image(width / 2, height / 2, 'bg').setAlpha(0.22);
        this.starfield = [];
        for (let i = 0; i < 90; i++) {
          const star = this.add.circle(
            Phaser.Math.Between(0, width),
            Phaser.Math.Between(0, height),
            Phaser.Math.FloatBetween(0.8, 2.4),
            Phaser.Utils.Array.GetRandom([0x38bdf8, 0x06b6d4, 0xffffff, 0xa855f7]),
            Phaser.Math.FloatBetween(0.3, 0.9)
          );
          star.speed = star.radius * 0.9;
          this.starfield.push(star);
        }

        // Particle Emitter for Ship Trail
        this.particles = this.add.particles(0, 0, 'spark', {
          speed: { min: 40, max: 80 },
          scale: { start: 0.8, end: 0 },
          alpha: { start: 0.9, end: 0 },
          lifespan: 300,
          blendMode: 'ADD'
        });

        // Player Ship
        this.player = this.physics.add.sprite(width / 2, height - 100, 'playerShip');
        this.player.setCollideWorldBounds(true);
        this.player.setDrag(800);
        this.player.setMaxVelocity(380);
        this.particles.startFollow(this.player, 0, 22);

        // Physics Groups
        this.playerLasers = this.physics.add.group();
        this.enemyLasers = this.physics.add.group();
        this.enemies = this.physics.add.group();
        this.pickups = this.physics.add.group();

        // Overlap Handlers
        this.physics.add.overlap(this.playerLasers, this.enemies, this.hitEnemy, null, this);
        this.physics.add.overlap(this.player, this.enemyLasers, this.hitPlayerByLaser, null, this);
        this.physics.add.overlap(this.player, this.enemies, this.hitPlayerByEnemy, null, this);
        this.physics.add.overlap(this.player, this.pickups, this.collectPickup, null, this);

        // Input Controls
        this.cursors = this.input.keyboard.createCursorKeys();
        this.keyW = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
        this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
        this.keyS = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
        this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
        this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
        this.keyB = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.B);
        this.keyR = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);

        // Pointer controls
        this.input.on('pointerdown', (pointer) => {
          if (this.gameOver) {
            this.restartGame();
            return;
          }
          this.fireLaser();
        });

        // HUD Elements
        this.hudScore = this.add.text(24, 68, 'SCORE: 0', {
          fontFamily: 'Orbitron',
          fontSize: '18px',
          color: '#22d3ee',
          fontStyle: 'bold'
        });

        this.hudWave = this.add.text(24, 94, 'WAVE: 1', {
          fontFamily: 'JetBrains Mono',
          fontSize: '14px',
          color: '#a855f7'
        });

        this.hudHealth = this.add.text(width - 200, 68, 'SHIELD: 100%', {
          fontFamily: 'JetBrains Mono',
          fontSize: '14px',
          color: '#10b981',
          fontStyle: 'bold'
        });

        this.hudBombs = this.add.text(width - 200, 94, '40Hz BOMBS: ⚡ ⚡', {
          fontFamily: 'JetBrains Mono',
          fontSize: '14px',
          color: '#f59e0b',
          fontStyle: 'bold'
        });

        // Spawn Timers
        this.enemyTimer = this.time.addEvent({
          delay: 1200,
          callback: this.spawnEnemyWave,
          callbackScope: this,
          loop: true
        });

        // Initialize state from backend API
        this.fetchBackendState();
      }

      async fetchBackendState() {
        try {
          const res = await fetch('/api/init');
          const data = await res.json();
          if (data.highScore) {
            this.highScore = data.highScore;
          }
        } catch {}
      }

      update(time, delta) {
        if (this.gameOver) {
          if (Phaser.Input.Keyboard.JustDown(this.keyR)) {
            this.restartGame();
          }
          return;
        }

        // Starfield Scrolling
        for (const star of this.starfield) {
          star.y += star.speed;
          if (star.y > this.scale.height) {
            star.y = 0;
            star.x = Phaser.Math.Between(0, this.scale.width);
          }
        }

        // Movement Controls
        let vx = 0;
        let vy = 0;
        const speed = 320;

        if (this.cursors.left.isDown || this.keyA.isDown) vx -= speed;
        if (this.cursors.right.isDown || this.keyD.isDown) vx += speed;
        if (this.cursors.up.isDown || this.keyW.isDown) vy -= speed;
        if (this.cursors.down.isDown || this.keyS.isDown) vy += speed;

        this.player.setVelocity(vx, vy);

        // Bank tilt animation
        if (vx < 0) this.player.angle = -12;
        else if (vx > 0) this.player.angle = 12;
        else this.player.angle = 0;

        // Firing Weapons
        if ((this.keySpace.isDown || this.input.activePointer.isDown) && time > this.lastFired + this.fireRateMs) {
          this.fireLaser();
          this.lastFired = time;
        }

        // 40Hz Kinetic Bomb Trigger
        if (Phaser.Input.Keyboard.JustDown(this.keyB)) {
          this.triggerKineticStompBomb();
        }

        // Clean out-of-bounds lasers
        this.playerLasers.children.each((laser) => {
          if (laser && laser.y < -20) laser.destroy();
        });
        this.enemyLasers.children.each((laser) => {
          if (laser && laser.y > this.scale.height + 20) laser.destroy();
        });
        this.enemies.children.each((enemy) => {
          if (enemy && enemy.y > this.scale.height + 40) {
            enemy.destroy();
            this.playerHealth = Math.max(0, this.playerHealth - 5);
            this.updateHealthHud();
            if (this.playerHealth <= 0) this.triggerGameOver();
          }
        });
      }

      fireLaser() {
        if (this.gameOver) return;
        playSound('laser');

        const x = this.player.x;
        const y = this.player.y - 20;

        if (this.laserLevel === 1) {
          const b1 = this.playerLasers.create(x - 12, y, 'playerLaser');
          const b2 = this.playerLasers.create(x + 12, y, 'playerLaser');
          b1.setVelocityY(-620);
          b2.setVelocityY(-620);
        } else if (this.laserLevel >= 2) {
          // Triple spread
          const bMid = this.playerLasers.create(x, y - 6, 'playerLaser');
          const bLeft = this.playerLasers.create(x - 16, y, 'playerLaser');
          const bRight = this.playerLasers.create(x + 16, y, 'playerLaser');
          bMid.setVelocityY(-650);
          bLeft.setVelocity(-80, -620);
          bRight.setVelocity(80, -620);
        }
      }

      spawnEnemyWave() {
        if (this.gameOver) return;
        const { width } = this.scale;
        const count = Phaser.Math.Between(1, 2 + Math.floor(this.wave / 2));

        for (let i = 0; i < count; i++) {
          const ex = Phaser.Math.Between(40, width - 40);
          const isHeavy = Phaser.Math.Between(1, 100) > 75;

          const enemy = this.enemies.create(
            ex,
            -30 - i * 40,
            isHeavy ? 'enemyCruiser' : 'enemyScout'
          );
          enemy.isHeavy = isHeavy;
          enemy.hp = isHeavy ? 4 : 1;

          const vy = Phaser.Math.Between(90, 160 + this.wave * 10);
          const vx = Phaser.Math.Between(-40, 40);
          enemy.setVelocity(vx, vy);

          // Enemy firing
          if (isHeavy) {
            this.time.delayedCall(Phaser.Math.Between(600, 1500), () => {
              if (enemy && enemy.active) {
                const el = this.enemyLasers.create(enemy.x, enemy.y + 20, 'enemyLaser');
                el.setVelocityY(280);
              }
            });
          }
        }
      }

      hitEnemy(laser, enemy) {
        laser.destroy();
        enemy.hp -= 1;
        playSound('hit');

        if (enemy.hp <= 0) {
          playSound('explosion');
          this.createExplosion(enemy.x, enemy.y, enemy.isHeavy ? 1.4 : 0.9);

          const pts = enemy.isHeavy ? 60 : 25;
          this.score += pts;
          this.hudScore.setText('SCORE: ' + this.score.toLocaleString());

          // Chance to drop Phonon Crystal or Bomb
          const roll = Phaser.Math.Between(1, 100);
          if (roll > 82) {
            const p = this.pickups.create(enemy.x, enemy.y, 'pickupCrystal');
            p.type = 'crystal';
            p.setVelocityY(100);
          } else if (roll < 12) {
            const b = this.pickups.create(enemy.x, enemy.y, 'pickupBomb');
            b.type = 'bomb';
            b.setVelocityY(90);
          }

          enemy.destroy();

          // Wave advancement
          if (this.score >= this.wave * 350) {
            this.wave += 1;
            this.hudWave.setText('WAVE: ' + this.wave);
            this.cameras.main.flash(250, 6, 182, 212);
            // Post wave score sync to backend
            fetch('/api/score', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ score: this.score, wave: this.wave })
            }).catch(() => {});
          }
        }
      }

      collectPickup(player, pickup) {
        const type = pickup.type;
        pickup.destroy();

        if (type === 'crystal') {
          playSound('crystal');
          this.laserLevel = 2;
          this.fireRateMs = 130;
          this.time.delayedCall(10000, () => {
            this.laserLevel = 1;
            this.fireRateMs = 180;
          });
          this.cameras.main.flash(180, 56, 189, 248);
        } else if (type === 'bomb') {
          playSound('crystal');
          this.bombStock = Math.min(4, this.bombStock + 1);
          this.updateBombHud();
        }
      }

      hitPlayerByLaser(player, laser) {
        laser.destroy();
        playSound('hit');
        this.playerHealth = Math.max(0, this.playerHealth - 15);
        this.updateHealthHud();
        this.cameras.main.shake(120, 0.015);
        if (this.playerHealth <= 0) this.triggerGameOver();
      }

      hitPlayerByEnemy(player, enemy) {
        enemy.destroy();
        playSound('explosion');
        this.createExplosion(enemy.x, enemy.y, 1.0);
        this.playerHealth = Math.max(0, this.playerHealth - 25);
        this.updateHealthHud();
        this.cameras.main.shake(180, 0.025);
        if (this.playerHealth <= 0) this.triggerGameOver();
      }

      updateHealthHud() {
        this.hudHealth.setText('SHIELD: ' + this.playerHealth + '%');
        if (this.playerHealth < 30) this.hudHealth.setColor('#ef4444');
        else if (this.playerHealth < 60) this.hudHealth.setColor('#f59e0b');
        else this.hudHealth.setColor('#10b981');
      }

      updateBombHud() {
        let bStr = '40Hz BOMBS: ';
        for (let i = 0; i < this.bombStock; i++) bStr += '⚡ ';
        this.hudBombs.setText(bStr);
      }

      triggerKineticStompBomb() {
        if (this.bombStock <= 0 || this.gameOver) return;
        this.bombStock -= 1;
        this.updateBombHud();

        playSound('bomb');
        this.cameras.main.shake(400, 0.04);
        this.cameras.main.flash(500, 245, 158, 11);

        // Visual expanding shockwave
        const shock = this.add.image(this.player.x, this.player.y, 'shockwave').setScale(0.2);
        this.tweens.add({
          targets: shock,
          scale: 8.0,
          alpha: 0,
          duration: 650,
          ease: 'Cubic.easeOut',
          onComplete: () => shock.destroy()
        });

        // Destroy all enemies on screen
        this.enemies.children.each((enemy) => {
          if (enemy && enemy.active) {
            this.createExplosion(enemy.x, enemy.y, 1.2);
            this.score += 30;
            enemy.destroy();
          }
        });
        this.enemyLasers.clear(true, true);
        this.hudScore.setText('SCORE: ' + this.score.toLocaleString());

        // Dispatch real kinetic stomp packet to Arcade City (3014) & UE5
        fetch('/api/stomp-bomb', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            force: 120.0,
            x: this.player.x,
            y: this.player.y,
            score: this.score
          })
        }).then(() => {
          document.getElementById('hud-pulse-status').innerText = '● 120N PULSE TRANSMITTED!';
          setTimeout(() => {
            document.getElementById('hud-pulse-status').innerText = '● 40Hz MESH LINKED';
          }, 3500);
        }).catch(() => {});
      }

      createExplosion(x, y, scale = 1.0) {
        const count = Math.floor(18 * scale);
        for (let i = 0; i < count; i++) {
          const spark = this.physics.add.sprite(x, y, 'spark');
          const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
          const spd = Phaser.Math.FloatBetween(80, 240) * scale;
          spark.setVelocity(Math.cos(angle) * spd, Math.sin(angle) * spd);
          this.tweens.add({
            targets: spark,
            alpha: 0,
            scale: 0.2,
            duration: Phaser.Math.Between(300, 600),
            onComplete: () => spark.destroy()
          });
        }
      }

      triggerGameOver() {
        this.gameOver = true;
        this.player.setTint(0xef4444);
        playSound('explosion');
        this.cameras.main.shake(300, 0.03);

        const { width, height } = this.scale;
        this.add.text(width / 2, height * 0.42, 'HULL BREACH // SYSTEM OFFLINE', {
          fontFamily: 'Orbitron',
          fontSize: '32px',
          color: '#f43f5e',
          fontStyle: 'bold'
        }).setOrigin(0.5);

        this.add.text(width / 2, height * 0.50, 'FINAL SCORE: ' + this.score.toLocaleString() + '  |  WAVE: ' + this.wave, {
          fontFamily: 'JetBrains Mono',
          fontSize: '18px',
          color: '#38bdf8'
        }).setOrigin(0.5);

        this.add.text(width / 2, height * 0.58, '[ PRESS R OR CLICK TO RESTART ]', {
          fontFamily: 'Orbitron',
          fontSize: '15px',
          color: '#f59e0b',
          fontStyle: 'bold'
        }).setOrigin(0.5);

        // Submit final score
        fetch('/api/score', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ score: this.score, wave: this.wave, gameOver: true })
        }).catch(() => {});
      }

      restartGame() {
        this.scene.restart();
        this.score = 0;
        this.wave = 1;
        this.playerHealth = 100;
        this.bombStock = 2;
        this.laserLevel = 1;
        this.gameOver = false;
        this.lastFired = 0;
      }
    }

    // Launch Phaser 3 Game Instance
    const config = {
      type: Phaser.AUTO,
      parent: 'game-container',
      backgroundColor: '#020617',
      physics: {
        default: 'arcade',
        arcade: { gravity: { y: 0 }, debug: false }
      },
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: window.innerWidth,
        height: window.innerHeight
      },
      scene: [DefenderScene]
    };

    const game = new Phaser.Game(config);
    window.addEventListener('resize', () => {
      game.scale.resize(window.innerWidth, window.innerHeight);
    });
  </script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader("Access-Control-Allow-Private-Network", "true");
  res.setHeader("Content-Security-Policy", "frame-ancestors *");
  res.setHeader("X-Frame-Options", "ALLOWALL");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://localhost:${PORT}`);

  if (url.pathname === "/vendor/phaser.min.js" && req.method === "GET") {
    const phaserBundlePath = path.join(__dirname, "node_modules", "phaser3", "dist", "phaser.min.js");
    if (!fs.existsSync(phaserBundlePath)) {
      res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("The local Phaser dependency is not installed. Run npm install in this app directory.");
      return;
    }
    res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=31536000, immutable" });
    fs.createReadStream(phaserBundlePath).pipe(res);
    return;
  }

  if (url.pathname === "/api/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      status: "ok",
      service: "reddit-phaser_aetheriumnexus",
      gameTitle: "Cyber Pulse Defender",
      engine: "Phaser 3.87",
      port: PORT,
      count: arcadeCount,
      highScore: highScore,
      bombsFired: bombsFired,
      timestamp: new Date().toISOString()
    }));
    return;
  }

  if (url.pathname === "/api/init") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      type: "init",
      postId: "aetherium-arcade",
      count: arcadeCount,
      highScore: highScore,
      username: "AETH-PRIME",
      leaderboard: leaderboard
    }));
    return;
  }

  if (url.pathname === "/api/score" && req.method === "POST") {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", async () => {
      try {
        const payload = JSON.parse(body || "{}");
        const s = Number(payload.score) || 0;
        const w = Number(payload.wave) || 1;
        if (s > highScore) {
          highScore = s;
          leaderboard.unshift({ callsign: "AETH-PRIME", score: s, wave: w, date: new Date().toISOString().split("T")[0] });
          if (leaderboard.length > 5) leaderboard.pop();
        }

        // Forward telemetry to Multi-Game Guild Hub (3023)
        fetch("http://localhost:3023/api/telemetry/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gameId: "phaser-arcade",
            pilot: "AETH-PRIME",
            eventType: "PHASER_DEFENDER_SCORE",
            summary: `Cyber Pulse Defender Score: ${s.toLocaleString()} pts (Wave ${w})`,
            xpAwarded: Math.min(300, Math.max(50, Math.floor(s / 10)))
          })
        }).catch(() => {});

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ success: true, score: s, highScore, rank: "Sovereign Pilot" }));
      } catch (err) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 40Hz Kinetic Stomp Bomb Forwarding
  if (url.pathname === "/api/stomp-bomb" && req.method === "POST") {
    bombsFired += 1;
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", async () => {
      try {
        const payload = JSON.parse(body || "{}");
        const force = Number(payload.force) || 120.0;

        // 1. Forward kinetic stomp to Arcade City (3014)
        fetch("http://localhost:3014/api/fleet/arcade-city/stomp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pedalForce: force,
            sourceNode: "phaser-stomp-bomb",
            pulseTag: "PHASER_ARCADE_BOMB_BURST"
          })
        }).catch(() => {});

        // 2. Dispatch Miracle Burst to UE5 Companion (8080)
        fetch("http://localhost:3014/api/fleet/companion/feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reward_signal: 1.0,
            context: "PHASER_KINETIC_SHOCKWAVE_MIRACLE"
          })
        }).catch(() => {});

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ success: true, force, bombsFired }));
      } catch (err) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  if (url.pathname === "/api/increment" && req.method === "POST") {
    arcadeCount += 1;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ type: "increment", postId: "aetherium-arcade", count: arcadeCount }));
    return;
  }

  if (url.pathname === "/api/decrement" && req.method === "POST") {
    arcadeCount -= 1;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ type: "decrement", postId: "aetherium-arcade", count: arcadeCount }));
    return;
  }

  const filePath = path.join(publicDir, url.pathname);
  if (url.pathname !== "/" && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(ARCADE_HTML);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`[Cyber Pulse Defender // Phaser Arcade] Listening on http://localhost:${PORT}`);
});
