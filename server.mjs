import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3021;
const publicDir = path.join(__dirname, "public");

let arcadeCount = 42;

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
  <title>Aetherium Nexus // Phaser 4 Arcade</title>
  <script src="https://cdn.jsdelivr.net/npm/phaser@3.87.0/dist/phaser.min.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #04070d; color: #e2e8f0; font-family: 'Segoe UI', system-ui, sans-serif; overflow: hidden; }
    #hud {
      position: fixed; top: 14px; left: 16px; right: 16px; z-index: 20;
      display: flex; justify-content: space-between; align-items: center;
      background: rgba(8, 14, 26, 0.85); border: 1px solid rgba(0, 240, 255, 0.3);
      padding: 10px 18px; border-radius: 10px; backdrop-filter: blur(8px);
    }
    .title { font-family: monospace; font-weight: 800; letter-spacing: 0.12em; color: #00f0ff; font-size: 13px; }
    .links { display: flex; gap: 10px; }
    .btn {
      font-family: monospace; font-size: 11px; text-decoration: none; padding: 6px 12px;
      border-radius: 6px; border: 1px solid rgba(0, 240, 255, 0.4); color: #00f0ff;
      background: rgba(0, 240, 255, 0.1); cursor: pointer;
    }
    .btn:hover { background: rgba(0, 240, 255, 0.22); }
    #game-container { width: 100vw; height: 100vh; }
  </style>
</head>
<body>
  <div id="hud">
    <div class="title">AETHERIUM NEXUS // PHASER ARCADE (:3021) — DEVVIT + HONO NODE</div>
    <div class="links">
      <a class="btn" href="http://localhost:3014" target="_blank">MAZELET CITADEL (:3014)</a>
      <a class="btn" href="http://localhost:3015" target="_blank">SKY METROPOLIS (:3015)</a>
      <a class="btn" href="http://localhost:3023" target="_blank">GUILD HUB (:3023)</a>
    </div>
  </div>
  <div id="game-container"></div>
  <script>
    class MainScene extends Phaser.Scene {
      constructor() { super('MainScene'); this.count = 42; }
      preload() {
        this.load.image('background', '/assets/bg.png');
        this.load.image('logo', '/assets/logo.png');
      }
      async create() {
        const { width, height } = this.scale;
        this.bg = this.add.image(width / 2, height / 2, 'background').setAlpha(0.35);
        this.logo = this.add.image(width / 2, height * 0.28, 'logo').setScale(0.65);

        this.tweens.add({
          targets: this.logo,
          y: height * 0.28 - 12,
          duration: 1800,
          ease: 'Sine.easeInOut',
          yoyo: true,
          repeat: -1
        });

        this.countText = this.add.text(width / 2, height * 0.5, 'Resonance Count: ' + this.count, {
          fontFamily: 'Arial Black, sans-serif',
          fontSize: '42px',
          color: '#00f0ff',
          stroke: '#000000',
          strokeThickness: 8
        }).setOrigin(0.5);

        try {
          const r = await fetch('/api/init');
          const d = await r.json();
          this.count = d.count;
          this.countText.setText('Resonance Count: ' + this.count);
        } catch {}

        const makeBtn = (y, label, color, endpoint) => {
          const btn = this.add.text(width / 2, y, label, {
            fontFamily: 'monospace',
            fontSize: '24px',
            color,
            backgroundColor: '#0f172a',
            padding: { x: 24, y: 10 }
          }).setOrigin(0.5).setInteractive({ useHandCursor: true });

          btn.on('pointerdown', async () => {
            const res = await fetch(endpoint, { method: 'POST' });
            const data = await res.json();
            this.count = data.count;
            this.countText.setText('Resonance Count: ' + this.count);
          });
          return btn;
        };

        makeBtn(height * 0.64, '[ + AMPLIFY SIGNAL ]', '#34d399', '/api/increment');
        makeBtn(height * 0.74, '[ - ATTENUATE SIGNAL ]', '#f43f5e', '/api/decrement');
      }
    }

    new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game-container',
      backgroundColor: '#04070d',
      scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH, width: window.innerWidth, height: window.innerHeight },
      scene: [MainScene]
    });
  </script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://localhost:${PORT}`);

  if (url.pathname === "/api/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      status: "ok",
      service: "reddit-phaser_aetheriumnexus",
      port: PORT,
      count: arcadeCount,
      timestamp: new Date().toISOString()
    }));
    return;
  }

  if (url.pathname === "/api/init") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ type: "init", postId: "aetherium-arcade", count: arcadeCount, username: "Navigator_42" }));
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
  console.log(`[reddit-phaser_aetheriumnexus] Listening on http://localhost:${PORT}`);
});
