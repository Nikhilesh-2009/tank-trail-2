import { InputHandler } from './input.js';
import { Tank } from './entities/tank.js';
import { GlacierEnvironment } from './environment/glacierEnvironment.js';

export class Game {
  constructor(canvas, ctx) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.width = canvas.width;
    this.height = canvas.height;

    this.input = new InputHandler(canvas);
    this.environment = new GlacierEnvironment(this.width, this.height);
    this.player = new Tank(this.width / 2, this.height / 2);
    this.projectiles = [];

    this.score = 0;
  }

  update(dt) {
    this.environment.update(dt);
    this.player.update(dt, this.input, this.width, this.height);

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
    this.player.draw(this.ctx);

    for (const p of this.projectiles) {
      p.draw(this.ctx);
    }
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
