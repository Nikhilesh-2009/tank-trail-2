import { clamp, angleBetween } from '../utils/math.js';

export class Tank {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.width = 40;
    this.height = 30;
    this.speed = 180;
    this.bodyAngle = 0;
    this.turretAngle = 0;
    this.color = '#4ade80';
  }

  update(dt, input, boundsWidth, boundsHeight) {
    let dx = 0;
    let dy = 0;

    if (input.isKeyDown('KeyW') || input.isKeyDown('ArrowUp')) dy -= 1;
    if (input.isKeyDown('KeyS') || input.isKeyDown('ArrowDown')) dy += 1;
    if (input.isKeyDown('KeyA') || input.isKeyDown('ArrowLeft')) dx -= 1;
    if (input.isKeyDown('KeyD') || input.isKeyDown('ArrowRight')) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const length = Math.hypot(dx, dy);
      dx /= length;
      dy /= length;
      this.x += dx * this.speed * dt;
      this.y += dy * this.speed * dt;
      this.bodyAngle = Math.atan2(dy, dx);
    }

    this.x = clamp(this.x, this.width / 2, boundsWidth - this.width / 2);
    this.y = clamp(this.y, this.height / 2, boundsHeight - this.height / 2);

    this.turretAngle = angleBetween(this.x, this.y, input.mouse.x, input.mouse.y);
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Tank body
    ctx.save();
    ctx.rotate(this.bodyAngle);
    ctx.fillStyle = this.color;
    ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
    ctx.strokeStyle = '#166534';
    ctx.lineWidth = 2;
    ctx.strokeRect(-this.width / 2, -this.height / 2, this.width, this.height);
    ctx.restore();

    // Turret
    ctx.save();
    ctx.rotate(this.turretAngle);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(0, -4, 26, 8);
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }
}
