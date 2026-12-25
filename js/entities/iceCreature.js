export class IceCreature {
  constructor(x, y, patrolRadius = 90, speed = 28) {
    this.originX = x;
    this.originY = y;
    this.x = x;
    this.y = y;
    this.patrolRadius = patrolRadius;
    this.speed = speed;
    this.radius = 18;
    this.angle = Math.random() * Math.PI * 2;
    this.pulsePhase = Math.random() * Math.PI * 2;
  }

  update(dt) {
    this.angle += (this.speed / this.patrolRadius) * dt;
    this.pulsePhase += dt * 2.5;
    this.x = this.originX + Math.cos(this.angle) * this.patrolRadius;
    this.y = this.originY + Math.sin(this.angle * 0.7) * (this.patrolRadius * 0.6);
  }

  draw(ctx) {
    const pulse = 0.5 + 0.5 * Math.sin(this.pulsePhase);
    ctx.save();
    ctx.translate(this.x, this.y);

    // Frost aura
    ctx.fillStyle = `rgba(125, 211, 252, ${0.12 + 0.08 * pulse})`;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 8, 0, Math.PI * 2);
    ctx.fill();

    // Crystalline body
    ctx.fillStyle = '#bae6fd';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + this.pulsePhase * 0.2;
      const r = i % 2 === 0 ? this.radius : this.radius * 0.72;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing eyes
    ctx.fillStyle = '#0c4a6e';
    ctx.beginPath();
    ctx.arc(-5, -2, 2.5, 0, Math.PI * 2);
    ctx.arc(5, -2, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
