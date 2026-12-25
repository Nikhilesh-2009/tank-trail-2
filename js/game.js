import { InputHandler } from './input.js';
import { Tank } from './entities/tank.js';
import { GlacierEnvironment } from './environment/glacierEnvironment.js';
import { IceCreature } from './entities/iceCreature.js';

export class Game {
  constructor(canvas, ctx) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.width = canvas.width;
    this.height = canvas.height;

    this.input = new InputHandler(canvas);
    this.environment = new GlacierEnvironment(this.width, this.height);
    this.player = new Tank(120, this.height / 2);
    this.projectiles = [];

    this.score = 0;
    this.health = 100;
    this.damageCooldown = 0;
    this.level = 1;
    this.levelComplete = false;
    this.loadLevel(1);
  }

  loadLevel(levelNum) {
    this.level = levelNum;
    this.levelComplete = false;
    this.player.x = 90;
    this.player.y = this.height / 2;

    if (levelNum === 1) {
      this.creatures = [
        new IceCreature(360, 200, 75, 24),
        new IceCreature(580, 430, 85, 26),
        new IceCreature(720, 220, 65, 22),
      ];
      this.icebergs = [];
      this.stations = [
        { id: 1, x: 300, y: 470, p1: 114.0, p2: 101.3, solved: false, drift: 0 },
        { id: 2, x: 650, y: 170, p1: 95.0, p2: 108.0, solved: false, drift: 0 },
      ];
    } else {
      // Level 2: Snowy Mountains, Frozen Bridges & Narrow Channels
      this.creatures = [
        new IceCreature(310, 220, 70, 52),
        new IceCreature(500, 420, 80, 58),
        new IceCreature(690, 260, 75, 62),
        new IceCreature(760, 460, 60, 55),
      ];
      this.icebergs = [
        { x: 260, y: 140, vy: 42, r: 26 },
        { x: 480, y: 500, vy: -48, r: 30 },
        { x: 660, y: 160, vy: 45, r: 24 },
      ];
      this.stations = [
        { id: 1, x: 240, y: 470, p1: 118.0, p2: 102.0, solved: false, drift: 1.4 },
        { id: 2, x: 490, y: 170, p1: 92.0, p2: 110.0, solved: false, drift: 1.8 },
        { id: 3, x: 740, y: 440, p1: 122.0, p2: 105.0, solved: false, drift: 2.0 },
      ];
    }
    this.exitGate = { x: 880, y: this.height / 2, radius: 34 };
  }

  update(dt) {
    this.environment.update(dt);
    if (this.levelComplete) {
      if (this.level === 1 && this.input.keys['KeyN']) {
        this.loadLevel(2);
      }
      return;
    }

    this.player.update(dt, this.input, this.width, this.height);
    if (this.damageCooldown > 0) this.damageCooldown -= dt;

    for (const c of this.creatures) {
      c.update(dt);
      const dist = Math.hypot(this.player.x - c.x, this.player.y - c.y);
      if (dist < c.radius + 22 && this.damageCooldown <= 0) {
        this.health = Math.max(0, this.health - 10);
        this.damageCooldown = 1.2;
        const healthEl = document.getElementById('health');
        if (healthEl) healthEl.textContent = this.health;
      }
    }

    // Moving iceberg obstacles (Level 2)
    for (const b of this.icebergs) {
      b.y += b.vy * dt;
      if (b.y < 110 || b.y > this.height - 90) b.vy *= -1;
      const dist = Math.hypot(this.player.x - b.x, this.player.y - b.y);
      if (dist < b.r + 22 && this.damageCooldown <= 0) {
        this.health = Math.max(0, this.health - 12);
        this.damageCooldown = 1.0;
        const healthEl = document.getElementById('health');
        if (healthEl) healthEl.textContent = this.health;
      }
    }

    // Handle pressure-balancing at nearby manometer stations
    const activeStation = this.getNearbyStation();
    if (activeStation && !activeStation.solved) {
      if (activeStation.drift) {
        activeStation.p2 =
          106 + Math.sin(performance.now() * 0.0015 * activeStation.drift) * 6;
      }
      const rate = 14 * dt;
      if (this.input.keys['KeyQ']) activeStation.p1 -= rate;
      if (this.input.keys['KeyE']) activeStation.p1 += rate;
      activeStation.p1 = Math.max(85, Math.min(135, activeStation.p1));

      if (Math.abs(activeStation.p1 - activeStation.p2) < 0.6) {
        activeStation.p1 = activeStation.p2;
        activeStation.solved = true;
        this.score += 100;
        const scoreEl = document.getElementById('score');
        if (scoreEl) scoreEl.textContent = this.score;
      }
    }

    // Check exit gate once all stations are balanced
    if (this.stations.every((s) => s.solved)) {
      const gateDist = Math.hypot(
        this.player.x - this.exitGate.x,
        this.player.y - this.exitGate.y
      );
      if (gateDist < this.exitGate.radius + 20) {
        this.levelComplete = true;
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.update(dt);
      if (p.isOutOfBounds(this.width, this.height)) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  render() {
    this.ctx.clearRect(0, 0, this.width, this.height);

    this.environment.draw(this.ctx);
    if (this.level === 2) this.drawLevel2Landscape();
    this.drawStationsAndGate();

    for (const b of this.icebergs) {
      this.ctx.save();
      this.ctx.translate(b.x, b.y);
      this.ctx.fillStyle = '#e0f2fe';
      this.ctx.strokeStyle = '#7dd3fc';
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.moveTo(-b.r, 4);
      this.ctx.lineTo(-b.r * 0.4, -b.r * 0.85);
      this.ctx.lineTo(b.r * 0.5, -b.r * 0.7);
      this.ctx.lineTo(b.r, 6);
      this.ctx.lineTo(b.r * 0.3, b.r * 0.8);
      this.ctx.closePath();
      this.ctx.fill();
      this.ctx.stroke();
      this.ctx.restore();
    }

    for (const c of this.creatures) {
      c.draw(this.ctx);
    }

    this.player.draw(this.ctx);

    for (const p of this.projectiles) {
      p.draw(this.ctx);
    }

    this.drawLevelOverlay();
  }

  getNearbyStation() {
    return this.stations.find(
      (s) => Math.hypot(this.player.x - s.x, this.player.y - s.y) < 75
    );
  }

  drawStationsAndGate() {
    const ctx = this.ctx;
    for (const s of this.stations) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.fillStyle = s.solved ? 'rgba(34, 197, 94, 0.2)' : 'rgba(56, 189, 248, 0.2)';
      ctx.strokeStyle = s.solved ? '#22c55e' : '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(s.solved ? 'BALANCED' : `M-${s.id}`, 0, 4);
      ctx.restore();
    }

    // Exit Gate
    const unlocked = this.stations.every((s) => s.solved);
    ctx.save();
    ctx.translate(this.exitGate.x, this.exitGate.y);
    ctx.fillStyle = unlocked ? 'rgba(34, 197, 94, 0.28)' : 'rgba(148, 163, 184, 0.15)';
    ctx.strokeStyle = unlocked ? '#4ade80' : '#64748b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, this.exitGate.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(unlocked ? 'EXIT OPEN' : 'LOCKED', 0, 4);
    ctx.restore();
  }

  drawLevel2Landscape() {
    const ctx = this.ctx;
    ctx.save();

    // Narrow icy channels
    ctx.fillStyle = 'rgba(14, 116, 144, 0.35)';
    ctx.fillRect(230, 80, 60, this.height - 160);
    ctx.fillRect(450, 80, 60, this.height - 160);
    ctx.fillRect(630, 80, 60, this.height - 160);

    // Frozen bridges across channels
    const bridges = [
      { x: 225, y: 290, w: 70, h: 60 },
      { x: 445, y: 200, w: 70, h: 60 },
      { x: 625, y: 360, w: 70, h: 60 },
    ];
    for (const br of bridges) {
      ctx.fillStyle = '#bae6fd';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.fillRect(br.x, br.y, br.w, br.h);
      ctx.strokeRect(br.x, br.y, br.w, br.h);
    }

    // Snowy mountain peaks along top border
    ctx.fillStyle = '#cbd5e1';
    for (let x = 40; x < this.width; x += 140) {
      ctx.beginPath();
      ctx.moveTo(x - 55, 70);
      ctx.lineTo(x, 12);
      ctx.lineTo(x + 55, 70);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(x - 20, 34);
      ctx.lineTo(x, 12);
      ctx.lineTo(x + 20, 34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
    }

    ctx.restore();
  }

  drawLevelOverlay() {
    const ctx = this.ctx;
    const solvedCount = this.stations.filter((s) => s.solved).length;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(14, 52, 310, 56);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1;
    ctx.strokeRect(14, 52, 310, 56);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    const levelName = this.level === 1 ? 'Level 1: Frozen Lake' : 'Level 2: Snowy Mountains';
    ctx.fillText(`${levelName} (${solvedCount}/${this.stations.length} Stations)`, 24, 72);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('Drive near M-1 / M-2 and hold Q / E to balance P₁ = P₂', 24, 92);

    const active = this.getNearbyStation();
    if (active && !active.solved) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(this.width / 2 - 140, this.height - 68, 280, 52);
      ctx.strokeStyle = '#fbbf24';
      ctx.strokeRect(this.width / 2 - 140, this.height - 68, 280, 52);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `Station M-${active.id}: P₁ ${active.p1.toFixed(1)} kPa | Target P₂ ${active.p2.toFixed(1)} kPa`,
        this.width / 2,
        this.height - 45
      );
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText('Hold Q (-) or E (+) to balance', this.width / 2, this.height - 26);
    }

    if (this.levelComplete) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(this.width / 2 - 180, this.height / 2 - 45, 360, 90);
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2;
      ctx.strokeRect(this.width / 2 - 180, this.height / 2 - 45, 360, 90);
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`LEVEL ${this.level} COMPLETE!`, this.width / 2, this.height / 2 - 8);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(
        this.level === 1
          ? 'Press N to enter Level 2: Snowy Mountains.'
          : 'All Snowy Mountain manometer stations balanced!',
        this.width / 2,
        this.height / 2 + 18
      );
    }
    ctx.restore();
  }

  drawGrid() {
    const gridSize = 40;
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    this.ctx.lineWidth = 1;

    this.ctx.beginPath();
    for (let x = 0; x <= this.width; x += gridSize) {
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, this.height);
    }
    for (let y = 0; y <= this.height; y += gridSize) {
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(this.width, y);
    }
    this.ctx.stroke();
  }
}
