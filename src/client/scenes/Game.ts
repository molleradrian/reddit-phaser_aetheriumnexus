import { Scene } from 'phaser';

export class Game extends Scene {
  score: number = 0;
  highScore: number = 1250;
  wave: number = 1;
  playerHealth: number = 100;
  bombStock: number = 2;
  laserLevel: number = 1;
  gameOver: boolean = false;
  lastFired: number = 0;
  fireRateMs: number = 180;

  player!: Phaser.Physics.Arcade.Sprite;
  playerLasers!: Phaser.Physics.Arcade.Group;
  enemyLasers!: Phaser.Physics.Arcade.Group;
  enemies!: Phaser.Physics.Arcade.Group;
  pickups!: Phaser.Physics.Arcade.Group;
  starfield: Phaser.GameObjects.Arc[] = [];

  hudScore!: Phaser.GameObjects.Text;
  hudWave!: Phaser.GameObjects.Text;
  hudHealth!: Phaser.GameObjects.Text;
  hudBombs!: Phaser.GameObjects.Text;

  cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  keyW!: Phaser.Input.Keyboard.Key;
  keyA!: Phaser.Input.Keyboard.Key;
  keyS!: Phaser.Input.Keyboard.Key;
  keyD!: Phaser.Input.Keyboard.Key;
  keySpace!: Phaser.Input.Keyboard.Key;
  keyB!: Phaser.Input.Keyboard.Key;
  keyR!: Phaser.Input.Keyboard.Key;

  constructor() {
    super('Game');
  }

  create() {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor(0x020617);

    // Parallax Starfield
    for (let i = 0; i < 90; i++) {
      const star = this.add.circle(
        Phaser.Math.Between(0, width),
        Phaser.Math.Between(0, height),
        Phaser.Math.FloatBetween(0.8, 2.4),
        0x38bdf8,
        Phaser.Math.FloatBetween(0.3, 0.9)
      );
      (star as any).speed = star.radius * 0.9;
      this.starfield.push(star);
    }

    // Player Ship (Procedural Cyan Vessel)
    this.player = this.physics.add.sprite(width / 2, height - 100, 'playerShip');
    this.player.setCollideWorldBounds(true);
    this.player.setDrag(800);
    this.player.setMaxVelocity(380);

    // Physics Groups
    this.playerLasers = this.physics.add.group();
    this.enemyLasers = this.physics.add.group();
    this.enemies = this.physics.add.group();
    this.pickups = this.physics.add.group();

    // Input Keys
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keyW = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
      this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.keyS = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
      this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
      this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.keyB = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.B);
      this.keyR = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);
    }

    // HUD Text
    this.hudScore = this.add.text(24, 24, 'SCORE: 0', {
      fontFamily: 'monospace',
      fontSize: '18px',
      color: '#22d3ee',
    });

    this.hudWave = this.add.text(24, 50, 'WAVE: 1', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#a855f7',
    });

    this.hudHealth = this.add.text(width - 220, 24, 'SHIELD: 100%', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#10b981',
    });

    this.hudBombs = this.add.text(width - 220, 50, '40Hz BOMBS: ⚡ ⚡', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#f59e0b',
    });
  }

  update(time: number) {
    if (this.gameOver) return;

    // Movement
    let vx = 0;
    let vy = 0;
    const speed = 320;

    if (this.cursors?.left.isDown || this.keyA?.isDown) vx -= speed;
    if (this.cursors?.right.isDown || this.keyD?.isDown) vx += speed;
    if (this.cursors?.up.isDown || this.keyW?.isDown) vy -= speed;
    if (this.cursors?.down.isDown || this.keyS?.isDown) vy += speed;

    this.player.setVelocity(vx, vy);

    // Firing Weapons
    if (this.keySpace?.isDown && time > this.lastFired + this.fireRateMs) {
      this.fireLaser();
      this.lastFired = time;
    }

    // Kinetic Stomp Bomb
    if (Phaser.Input.Keyboard.JustDown(this.keyB)) {
      this.triggerKineticBomb();
    }
  }

  fireLaser() {
    const x = this.player.x;
    const y = this.player.y - 20;
    const b1 = this.playerLasers.create(x - 12, y, 'playerLaser');
    const b2 = this.playerLasers.create(x + 12, y, 'playerLaser');
    b1.setVelocityY(-620);
    b2.setVelocityY(-620);
  }

  triggerKineticBomb() {
    if (this.bombStock <= 0) return;
    this.bombStock -= 1;
    this.hudBombs.setText('40Hz BOMBS: ' + '⚡ '.repeat(this.bombStock));

    fetch('/api/stomp-bomb', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: 120.0, x: this.player.x, y: this.player.y })
    }).catch(() => {});
  }
}
