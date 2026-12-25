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
    this.levelComplete = false;

    // Slow-moving ice creatures patrolling the frozen lake
    this.creatures = [
      new IceCreature(360, 200, 75, 24),
      new IceCreature(580, 430, 85, 26),
      new IceCreature(720, 220, 65, 22),
    ];

    // Basic manometer pressure-balancing stations
    this.stations = [
      { id: 1, x: 300, y: 470, p1: 114.0, p2: 101.3, solved: false },
      { id: 2, x: 650, y: 170, p1: 95.0, p2: 108.0, solved: false },
    ];
    this.exitGate = { x: 880, y: this.height / 2, radius: 34 };
  }

  update(dt) {
    this.environment.update(dt);
    if (this.levelComplete) return;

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

    // Handle pressure-balancing at nearby manometer stations
    const activeStation = this.getNearbyStation();
    if (activeStation && !activeStation.solved) {
      const rate = 12 * dt;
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
    this.drawStationsAndGate();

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
    ctx.fillText(`Level 1: Frozen Lake (${solvedCount}/${this.stations.length} Stations)`, 24, 72);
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
      ctx.fillText('LEVEL 1 COMPLETE!', this.width / 2, this.height / 2 - 8);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('All Frozen Lake manometer stations balanced.', this.width / 2, this.height / 2 + 18);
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
