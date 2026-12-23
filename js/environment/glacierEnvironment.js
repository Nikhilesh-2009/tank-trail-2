export class GlacierEnvironment {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.time = 0;

    // Pre-generate drifting snow particles
    this.snowflakes = Array.from({ length: 70 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 1 + Math.random() * 2.2,
      speedY: 18 + Math.random() * 32,
      speedX: -12 + Math.random() * 24,
      alpha: 0.25 + Math.random() * 0.55,
    }));

    // Pre-generate floating ice floes in the fjord water
    this.iceFloes = [
      { x: 160, y: 190, w: 46, h: 24, angle: 0.2, drift: 6 },
      { x: 470, y: 310, w: 58, h: 28, angle: -0.15, drift: -5 },
      { x: 760, y: 440, w: 42, h: 22, angle: 0.35, drift: 4 },
      { x: 310, y: 520, w: 50, h: 24, angle: -0.25, drift: 5 },
    ];

    // Define frozen mountain ridges & glacier cliffs framing narrow fjord channels
    this.mountains = [
      // Top-left glacier massif
      {
        points: [
          [0, 0], [300, 0], [260, 95], [190, 145], [110, 130], [45, 195], [0, 210],
        ],
        ridge: [[0, 60], [110, 130], [190, 145], [220, 40]],
      },
      // Top-right frozen peak
      {
        points: [
          [620, 0], [960, 0], [960, 220], [860, 185], [770, 210], [690, 140], [650, 75],
        ],
        ridge: [[690, 140], [790, 95], [860, 185], [920, 60]],
      },
      // Center-left fjord peninsula
      {
        points: [
          [0, 320], [120, 290], [230, 340], [270, 420], [180, 480], [60, 460], [0, 500],
        ],
        ridge: [[30, 380], [120, 290], [180, 410], [270, 420]],
      },
      // Center-right glacier island / ridge
      {
        points: [
          [560, 200], [680, 180], [740, 255], [700, 340], [585, 360], [520, 290],
        ],
        ridge: [[560, 200], [635, 265], [700, 340]],
      },
      // Bottom-right mountain range
      {
        points: [
          [610, 640], [670, 540], [780, 510], [880, 550], [960, 490], [960, 640],
        ],
        ridge: [[670, 540], [780, 510], [850, 595], [960, 540]],
      },
      // Bottom-left icy shelf
      {
        points: [
          [0, 560], [140, 545], [220, 600], [250, 640], [0, 640],
        ],
        ridge: [[40, 600], [140, 545], [200, 640]],
      },
    ];
  }

  update(dt) {
    this.time += dt;

    for (const flake of this.snowflakes) {
      flake.y += flake.speedY * dt;
      flake.x += (flake.speedX + Math.sin(this.time * 1.5 + flake.y * 0.02) * 8) * dt;

      if (flake.y > this.height) {
        flake.y = -4;
        flake.x = Math.random() * this.width;
      }
      if (flake.x < -4) flake.x = this.width + 4;
      if (flake.x > this.width + 4) flake.x = -4;
    }

    for (const floe of this.iceFloes) {
      floe.x += Math.sin(this.time * 0.4 + floe.y) * floe.drift * dt;
    }
  }

  draw(ctx) {
    this.drawIcyWater(ctx);
    this.drawFjordCurrents(ctx);
    this.drawIceFloes(ctx);
    this.drawFrozenMountains(ctx);
    this.drawMistAndSnow(ctx);
  }

  drawIcyWater(ctx) {
    const waterGrad = ctx.createLinearGradient(0, 0, this.width, this.height);
    waterGrad.addColorStop(0, '#092032');
    waterGrad.addColorStop(0.5, '#0e344f');
    waterGrad.addColorStop(1, '#081c2c');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  drawFjordCurrents(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.08)';
    ctx.lineWidth = 2;

    for (let i = 0; i < 6; i++) {
      const yBase = 80 + i * 100;
      ctx.beginPath();
      for (let x = 0; x <= this.width; x += 24) {
        const wave = Math.sin(x * 0.015 + this.time * 1.2 + i) * 6;
        if (x === 0) ctx.moveTo(x, yBase + wave);
        else ctx.lineTo(x, yBase + wave);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawIceFloes(ctx) {
    for (const floe of this.iceFloes) {
      ctx.save();
      ctx.translate(floe.x, floe.y);
      ctx.rotate(floe.angle);

      // Shadow in water
      ctx.fillStyle = 'rgba(4, 18, 30, 0.45)';
      ctx.beginPath();
      ctx.ellipse(3, 5, floe.w * 0.52, floe.h * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ice floe surface
      const grad = ctx.createLinearGradient(-floe.w / 2, -floe.h / 2, floe.w / 2, floe.h / 2);
      grad.addColorStop(0, '#e0f2fe');
      grad.addColorStop(1, '#7dd3fc');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-floe.w * 0.45, -floe.h * 0.2);
      ctx.lineTo(-floe.w * 0.1, -floe.h * 0.5);
      ctx.lineTo(floe.w * 0.42, -floe.h * 0.3);
      ctx.lineTo(floe.w * 0.48, floe.h * 0.25);
      ctx.lineTo(0, floe.h * 0.48);
      ctx.lineTo(-floe.w * 0.4, floe.h * 0.3);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
  }

  drawFrozenMountains(ctx) {
    for (const m of this.mountains) {
      ctx.save();

      // Drop shadow into fjord water
      ctx.fillStyle = 'rgba(3, 12, 22, 0.55)';
      ctx.beginPath();
      m.points.forEach(([x, y], idx) => {
        if (idx === 0) ctx.moveTo(x + 6, y + 8);
        else ctx.lineTo(x + 6, y + 8);
      });
      ctx.closePath();
      ctx.fill();

      // Main glacier/mountain body
      const grad = ctx.createLinearGradient(0, 0, this.width, this.height);
      grad.addColorStop(0, '#bae6fd');
      grad.addColorStop(0.5, '#38bdf8');
      grad.addColorStop(1, '#0369a1');
      ctx.fillStyle = grad;

      ctx.beginPath();
      m.points.forEach(([x, y], idx) => {
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fill();

      // Crisp icy shoreline border
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Snow ridge highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      m.ridge.forEach(([x, y], idx) => {
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      ctx.restore();
    }
  }

  drawMistAndSnow(ctx) {
    // Subtle arctic mist at top
    const mist = ctx.createLinearGradient(0, 0, 0, 120);
    mist.addColorStop(0, 'rgba(186, 230, 253, 0.14)');
    mist.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, this.width, 120);

    // Falling snow particles
    ctx.save();
    for (const flake of this.snowflakes) {
      ctx.fillStyle = `rgba(240, 249, 255, ${flake.alpha})`;
      ctx.beginPath();
      ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
