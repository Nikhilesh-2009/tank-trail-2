const canvas = document.getElementById('manometerCanvas');
const ctx = canvas.getContext('2d');

const FLUIDS = {
  water: { name: 'Water', density: 1000, color: '#38bdf8', highlight: '#bae6fd' },
  oil: { name: 'Mineral Oil', density: 850, color: '#facc15', highlight: '#fef08a' },
  mercury: { name: 'Mercury', density: 13534, color: '#94a3b8', highlight: '#e2e8f0' },
};

const ATM_KPA = 101.3;
const MIN_KPA = 85;
const MAX_KPA = 135;
const WARNING_KPA = 120;
const CRITICAL_REDLINE_KPA = 128;
const BLOWOUT_LIMIT_SEC = 3.0;
const OBJECTIVE_TARGET_SEC = 15.0;
const G = 9.81;
const BASE_LIQUID_Y = 285;

const activeKeys = new Set();
let dragTarget = null; // 'left' | 'right' | null
let lastDragY = 0;

const state = {
  pressureA: ATM_KPA,
  pressureB: ATM_KPA,
  valveAOpen: true,
  valveBOpen: true,
  fluidKey: 'water',
  // Independent liquid column Y positions in pixels
  currentLeftY: BASE_LIQUID_Y,
  currentRightY: BASE_LIQUID_Y,
  targetLeftY: BASE_LIQUID_Y,
  targetRightY: BASE_LIQUID_Y,
  h1Cm: 0,
  h2Cm: 0,
  isBalanced: true,
  currentGaugeKPa: ATM_KPA,
  targetGaugeKPa: ATM_KPA,
  overpressureTimerA: 0,
  overpressureTimerB: 0,
  blownOut: false,
  blownTank: null,
  challengeActive: false,
  safeHoldSec: 0,
  objectiveComplete: false,
  tutorialActive: false,
  tutorialStep: 0,
};

// DOM elements
const pressureAInput = document.getElementById('pressureA');
const pressureBInput = document.getElementById('pressureB');
const pressureAVal = document.getElementById('pressureAVal');
const pressureBVal = document.getElementById('pressureBVal');
const valveABtn = document.getElementById('valveABtn');
const valveBBtn = document.getElementById('valveBBtn');
const ventABtn = document.getElementById('ventABtn');
const ventBBtn = document.getElementById('ventBBtn');
const fluidSelect = document.getElementById('fluidSelect');
const resetBtn = document.getElementById('resetBtn');

const deltaPReadout = document.getElementById('deltaPReadout');
const deltaHReadout = document.getElementById('deltaHReadout');
const densityReadout = document.getElementById('densityReadout');
const tankAStatus = document.getElementById('tankAStatus');
const tankBStatus = document.getElementById('tankBStatus');
const objectiveStatus = document.getElementById('objectiveStatus');
const objectiveText = document.getElementById('objectiveText');
const objectiveProgress = document.getElementById('objectiveProgress');
const challengeBtn = document.getElementById('challengeBtn');
const tutorialBadge = document.getElementById('tutorialBadge');
const tutorialText = document.getElementById('tutorialText');
const tutorialBtn = document.getElementById('tutorialBtn');

/**
 * Basic hydrostatic pressure calculation system:
 * deltaP = P1 - P2 = rho * g * deltaH
 */
function calculateManometerState(p1KPa, p2KPa, density) {
  const deltaPKPa = p1KPa - p2KPa;
  const deltaPPa = deltaPKPa * 1000;
  const deltaHMeters = deltaPPa / (density * G);
  const deltaHCm = deltaHMeters * 100;

  // Independent column heights relative to 0 cm datum
  const h1Cm = -deltaHCm / 2;
  const h2Cm = deltaHCm / 2;

  return { deltaPKPa, deltaHCm, h1Cm, h2Cm };
}

function updatePhysicsTarget() {
  const effectiveA = state.valveAOpen ? state.pressureA : ATM_KPA;
  const effectiveB = state.valveBOpen ? state.pressureB : ATM_KPA;
  const density = FLUIDS[state.fluidKey].density;

  const { deltaPKPa, deltaHCm, h1Cm, h2Cm } = calculateManometerState(
    effectiveA,
    effectiveB,
    density
  );

  state.h1Cm = h1Cm;
  state.h2Cm = h2Cm;
  state.isBalanced = Math.abs(deltaPKPa) < 0.05;
  state.targetGaugeKPa = (effectiveA + effectiveB) / 2;

  // Map independent cm heights to canvas Y positions (clamped to tube bounds)
  const pxPerCm = state.fluidKey === 'mercury' ? 3.2 : 0.35;
  const clampOffset = (offset) => Math.max(-105, Math.min(105, offset));

  state.targetLeftY = BASE_LIQUID_Y - clampOffset(h1Cm * pxPerCm);
  state.targetRightY = BASE_LIQUID_Y - clampOffset(h2Cm * pxPerCm);

  deltaPReadout.textContent = `${deltaPKPa.toFixed(2)} kPa`;
  deltaHReadout.textContent = `${deltaHCm.toFixed(1)} cm`;
  densityReadout.textContent = `${density.toLocaleString()} kg/m³`;
}

function getTankSafetyStatus(pressure, isBlown) {
  if (isBlown) return { label: 'BLOWN', cls: 'crit' };
  if (pressure >= CRITICAL_REDLINE_KPA) return { label: 'CRITICAL', cls: 'crit' };
  if (pressure >= WARNING_KPA) return { label: 'WARNING', cls: 'warn' };
  return { label: 'SAFE', cls: 'safe' };
}

function syncUI() {
  pressureAInput.value = state.pressureA;
  pressureBInput.value = state.pressureB;
  pressureAVal.textContent = `${state.pressureA.toFixed(1)} kPa`;
  pressureBVal.textContent = `${state.pressureB.toFixed(1)} kPa`;

  valveABtn.textContent = state.valveAOpen ? 'Valve A: OPEN' : 'Valve A: CLOSED';
  valveABtn.className = `valve-btn ${state.valveAOpen ? 'active' : 'closed'}`;

  valveBBtn.textContent = state.valveBOpen ? 'Valve B: OPEN' : 'Valve B: CLOSED';
  valveBBtn.className = `valve-btn ${state.valveBOpen ? 'active' : 'closed'}`;

  const statusA = getTankSafetyStatus(state.pressureA, state.blownTank === 'A');
  tankAStatus.textContent = statusA.label;
  tankAStatus.className = `status-badge ${statusA.cls}`;

  const statusB = getTankSafetyStatus(state.pressureB, state.blownTank === 'B');
  tankBStatus.textContent = statusB.label;
  tankBStatus.className = `status-badge ${statusB.cls}`;

  updatePhysicsTarget();
}

pressureAInput.addEventListener('input', (e) => {
  state.pressureA = parseFloat(e.target.value);
  syncUI();
});

pressureBInput.addEventListener('input', (e) => {
  state.pressureB = parseFloat(e.target.value);
  syncUI();
});

valveABtn.addEventListener('click', () => {
  state.valveAOpen = !state.valveAOpen;
  syncUI();
});

valveBBtn.addEventListener('click', () => {
  state.valveBOpen = !state.valveBOpen;
  syncUI();
});

ventABtn.addEventListener('click', () => {
  state.pressureA = ATM_KPA;
  syncUI();
});

ventBBtn.addEventListener('click', () => {
  state.pressureB = ATM_KPA;
  syncUI();
});

fluidSelect.addEventListener('change', (e) => {
  state.fluidKey = e.target.value;
  syncUI();
});

function equalizePressures() {
  if (state.blownOut) {
    state.pressureA = ATM_KPA;
    state.pressureB = ATM_KPA;
  } else {
    const avg = (state.pressureA + state.pressureB) / 2;
    state.pressureA = avg;
    state.pressureB = avg;
  }
  state.valveAOpen = true;
  state.valveBOpen = true;
  state.overpressureTimerA = 0;
  state.overpressureTimerB = 0;
  state.blownOut = false;
  state.blownTank = null;
  if (!state.challengeActive) {
    state.safeHoldSec = 0;
    state.objectiveComplete = false;
    objectiveStatus.textContent = 'STANDBY';
    objectiveStatus.className = 'status-badge safe';
    objectiveProgress.style.width = '0%';
  }
  syncUI();
}

challengeBtn.addEventListener('click', () => {
  state.blownOut = false;
  state.blownTank = null;
  state.overpressureTimerA = 0;
  state.overpressureTimerB = 0;
  state.pressureA = ATM_KPA + 8;
  state.pressureB = ATM_KPA + 10;
  state.valveAOpen = true;
  state.valveBOpen = true;
  state.challengeActive = true;
  state.safeHoldSec = 0;
  state.objectiveComplete = false;
  challengeBtn.textContent = 'Restart Safety Challenge';
  objectiveStatus.textContent = 'ACTIVE';
  objectiveStatus.className = 'status-badge warn';
  syncUI();
});

const TUTORIAL_STEPS = [
  {
    prompt: 'Step 1/4: Raise Tank A (P₁) above 108.0 kPa using the slider, W key, or left-column drag.',
    check: () => state.pressureA >= 108.0,
  },
  {
    prompt: 'Step 2/4: Balance the manometer! Match Tank B (P₂) to Tank A (|ΔP| < 0.5 kPa) or press E.',
    check: () => Math.abs(state.pressureA - state.pressureB) < 0.5 && state.pressureA >= 107.0,
  },
  {
    prompt: 'Step 3/4: Isolate a tank by clicking Valve A or Valve B to close it.',
    check: () => !state.valveAOpen || !state.valveBOpen,
  },
  {
    prompt: 'Step 4/4: Reopen valves and vent either tank to Atm (101.3 kPa) using Vent to Atm or R.',
    check: () =>
      state.valveAOpen &&
      state.valveBOpen &&
      (Math.abs(state.pressureA - ATM_KPA) < 0.2 || Math.abs(state.pressureB - ATM_KPA) < 0.2),
  },
];

function updateTutorial() {
  if (!state.tutorialActive) return;
  const step = TUTORIAL_STEPS[state.tutorialStep];
  if (!step) return;

  if (step.check()) {
    state.tutorialStep += 1;
    if (state.tutorialStep >= TUTORIAL_STEPS.length) {
      state.tutorialActive = false;
      tutorialBadge.textContent = 'COMPLETE';
      tutorialBadge.className = 'status-badge safe';
      tutorialText.textContent = 'Tutorial complete! You are ready for the Safety Challenge.';
      tutorialBtn.textContent = 'Replay Guided Tutorial';
    } else {
      tutorialBadge.textContent = `STEP ${state.tutorialStep + 1}/4`;
      tutorialText.textContent = TUTORIAL_STEPS[state.tutorialStep].prompt;
    }
  }
}

tutorialBtn.addEventListener('click', () => {
  state.challengeActive = false;
  state.blownOut = false;
  state.blownTank = null;
  state.pressureA = ATM_KPA;
  state.pressureB = ATM_KPA;
  state.valveAOpen = true;
  state.valveBOpen = true;
  state.tutorialActive = true;
  state.tutorialStep = 0;
  tutorialBadge.textContent = 'STEP 1/4';
  tutorialBadge.className = 'status-badge warn';
  tutorialText.textContent = TUTORIAL_STEPS[0].prompt;
  tutorialBtn.textContent = 'Restart Guided Tutorial';
  syncUI();
});

resetBtn.addEventListener('click', equalizePressures);

function clampPressure(val) {
  return Math.max(MIN_KPA, Math.min(MAX_KPA, val));
}

// Keyboard controls for smooth, accurate pressure/level adjustment
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyE') {
    equalizePressures();
    return;
  }
  if (e.code === 'KeyR') {
    state.pressureA = ATM_KPA;
    state.pressureB = ATM_KPA;
    syncUI();
    return;
  }
  activeKeys.add(e.code);
});

window.addEventListener('keyup', (e) => {
  activeKeys.delete(e.code);
});

// Mouse drag on left/right columns or tanks
canvas.addEventListener('mousedown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
  dragTarget = x < canvas.width / 2 ? 'left' : 'right';
  lastDragY = e.clientY;
});

window.addEventListener('mousemove', (e) => {
  if (!dragTarget) return;
  const dy = e.clientY - lastDragY;
  lastDragY = e.clientY;
  // Dragging down increases pressure (pushes column down); Shift = fine control
  const sensitivity = e.shiftKey ? 0.03 : 0.12;
  if (dragTarget === 'left') {
    state.pressureA = clampPressure(state.pressureA + dy * sensitivity);
  } else {
    state.pressureB = clampPressure(state.pressureB + dy * sensitivity);
  }
  syncUI();
});

window.addEventListener('mouseup', () => {
  dragTarget = null;
});

// Mouse wheel fine adjustment
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
  const step = (e.shiftKey ? 0.05 : 0.25) * (e.deltaY < 0 ? 1 : -1);
  if (x < canvas.width / 2) {
    state.pressureA = clampPressure(state.pressureA + step);
  } else {
    state.pressureB = clampPressure(state.pressureB + step);
  }
  syncUI();
}, { passive: false });

function handleKeyboardInput() {
  if (activeKeys.size === 0) return;
  const fine = activeKeys.has('ShiftLeft') || activeKeys.has('ShiftRight');
  const step = fine ? 0.05 : 0.25;
  let changed = false;

  if (activeKeys.has('KeyW') || activeKeys.has('ArrowUp')) {
    state.pressureA = clampPressure(state.pressureA + step);
    changed = true;
  }
  if (activeKeys.has('KeyS') || activeKeys.has('ArrowDown')) {
    state.pressureA = clampPressure(state.pressureA - step);
    changed = true;
  }
  if (activeKeys.has('KeyD') || activeKeys.has('ArrowRight')) {
    state.pressureB = clampPressure(state.pressureB + step);
    changed = true;
  }
  if (activeKeys.has('KeyA') || activeKeys.has('ArrowLeft')) {
    state.pressureB = clampPressure(state.pressureB - step);
    changed = true;
  }

  if (changed) syncUI();
}

function drawTank(x, y, w, h, label, pressure, accentColor, isOpen) {
  ctx.save();

  // Tank body
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(0.5, '#334155');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.5;

  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();

  // Internal pressure fill indicator
  const fillRatio = (pressure - 85) / (135 - 85);
  const fillH = Math.max(12, fillRatio * (h - 24));
  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.roundRect(x + 8, y + h - 10 - fillH, w - 16, fillH, 8);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Tank label & pressure
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + 28);

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(`${pressure.toFixed(1)} kPa`, x + w / 2, y + h / 2 + 6);

  // Analog pressure gauge on top of tank
  const gx = x + w / 2;
  const gy = y - 28;
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(gx, gy, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const needleAngle = -Math.PI * 0.8 + fillRatio * Math.PI * 1.6;
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + Math.cos(needleAngle) * 14, gy + Math.sin(needleAngle) * 14);
  ctx.stroke();

  // Status badge
  ctx.fillStyle = isOpen ? '#22c55e' : '#ef4444';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(isOpen ? 'CONNECTED' : 'ISOLATED', x + w / 2, y + h - 16);

  ctx.restore();
}

function drawValve(x, y, isOpen) {
  ctx.save();
  ctx.fillStyle = isOpen ? '#0284c7' : '#991b1b';
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Valve handle
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (isOpen) {
    ctx.moveTo(x - 10, y);
    ctx.lineTo(x + 10, y);
  } else {
    ctx.moveTo(x, y - 10);
    ctx.lineTo(x, y + 10);
  }
  ctx.stroke();
  ctx.restore();
}

function drawUTubeManometer() {
  const cx = canvas.width / 2;
  const tubeRadius = 18;
  const armSpacing = 95;
  const leftX = cx - armSpacing;
  const rightX = cx + armSpacing;
  const topY = 130;
  const bottomY = 420;
  const leftSurfaceY = state.currentLeftY;
  const rightSurfaceY = state.currentRightY;
  const fluid = FLUIDS[state.fluidKey];

  // Connecting pipes from tanks to U-tube
  ctx.save();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Left pipe
  ctx.beginPath();
  ctx.moveTo(180, 240);
  ctx.lineTo(leftX, 240);
  ctx.lineTo(leftX, topY);
  ctx.stroke();

  // Right pipe
  ctx.beginPath();
  ctx.moveTo(720, 240);
  ctx.lineTo(rightX, 240);
  ctx.lineTo(rightX, topY);
  ctx.stroke();
  ctx.restore();

  // Draw valves on pipes
  drawValve(265, 240, state.valveAOpen);
  drawValve(635, 240, state.valveBOpen);

  // Draw liquid inside U-tube
  ctx.save();
  ctx.strokeStyle = fluid.color;
  ctx.lineWidth = tubeRadius * 2 - 6;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(leftX, leftSurfaceY);
  ctx.lineTo(leftX, bottomY - armSpacing);
  ctx.arc(cx, bottomY - armSpacing, armSpacing, Math.PI, 0, true);
  ctx.lineTo(rightX, rightSurfaceY);
  ctx.stroke();

  // Meniscus highlights
  ctx.fillStyle = fluid.highlight;
  ctx.fillRect(leftX - tubeRadius + 4, leftSurfaceY - 2, (tubeRadius - 4) * 2, 4);
  ctx.fillRect(rightX - tubeRadius + 4, rightSurfaceY - 2, (tubeRadius - 4) * 2, 4);
  ctx.restore();

  // Glass U-tube outline
  ctx.save();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(leftX - tubeRadius, topY);
  ctx.lineTo(leftX - tubeRadius, bottomY - armSpacing);
  ctx.arc(cx, bottomY - armSpacing, armSpacing + tubeRadius, Math.PI, 0, true);
  ctx.lineTo(rightX + tubeRadius, topY);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(leftX + tubeRadius, topY);
  ctx.lineTo(leftX + tubeRadius, bottomY - armSpacing);
  ctx.arc(cx, bottomY - armSpacing, armSpacing - tubeRadius, Math.PI, 0, true);
  ctx.lineTo(rightX - tubeRadius, topY);
  ctx.stroke();
  ctx.restore();

  // Center measurement scale
  ctx.save();
  ctx.strokeStyle = '#64748b';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let y = 160; y <= 380; y += 20) {
    const isZero = y === 280;
    ctx.lineWidth = isZero ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx - (isZero ? 18 : 10), y);
    ctx.lineTo(cx + (isZero ? 18 : 10), y);
    ctx.stroke();
  }
  // Visual feedback when pressure is balanced
  if (state.isBalanced) {
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(leftX - tubeRadius - 12, BASE_LIQUID_Y);
    ctx.lineTo(rightX + tubeRadius + 12, BASE_LIQUID_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(21, 128, 61, 0.9)';
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cx - 82, 72, 164, 28, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f0fdf4';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PRESSURE BALANCED', cx, 90);
    ctx.restore();
  }
}

function drawCentralPressureGauge() {
  const cx = canvas.width / 2;
  const cy = 472;
  const r = 48;
  const ratio = (state.currentGaugeKPa - MIN_KPA) / (MAX_KPA - MIN_KPA);
  const startAngle = Math.PI * 0.75;
  const endAngle = Math.PI * 2.25;
  const needleAngle = startAngle + ratio * (endAngle - startAngle);
  const redlineRatio = (CRITICAL_REDLINE_KPA - MIN_KPA) / (MAX_KPA - MIN_KPA);
  const redlineAngle = startAngle + redlineRatio * (endAngle - startAngle);

  const isCritical = state.currentGaugeKPa >= CRITICAL_REDLINE_KPA;
  const isWarning = !isCritical && state.currentGaugeKPa >= WARNING_KPA;
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.01);

  ctx.save();

  // Gauge housing (pulses red at critical redline)
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = isCritical
    ? `rgba(239, 68, 68, ${0.55 + 0.45 * pulse})`
    : isWarning
      ? '#f59e0b'
      : '#475569';
  ctx.lineWidth = isCritical ? 4.5 : 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Color-coded pressure zone arcs (Low: blue, Normal: green, High: red)
  const zones = [
    { from: 0, to: 0.25, color: '#38bdf8' },
    { from: 0.25, to: 0.65, color: '#22c55e' },
    { from: 0.65, to: 1, color: '#ef4444' },
  ];
  for (const z of zones) {
    ctx.strokeStyle = z.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(
      cx,
      cy,
      r - 8,
      startAngle + z.from * (endAngle - startAngle),
      startAngle + z.to * (endAngle - startAngle)
    );
    ctx.stroke();
  }

  // Dial tick marks
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 10; i++) {
    const a = startAngle + (i / 10) * (endAngle - startAngle);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 13), cy + Math.sin(a) * (r - 13));
    ctx.lineTo(cx + Math.cos(a) * (r - 5), cy + Math.sin(a) * (r - 5));
    ctx.stroke();
  }

  // Critical redline limit marker
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(redlineAngle) * (r - 17), cy + Math.sin(redlineAngle) * (r - 17));
  ctx.lineTo(cx + Math.cos(redlineAngle) * (r - 2), cy + Math.sin(redlineAngle) * (r - 2));
  ctx.stroke();

  // Animated needle
  ctx.strokeStyle = isCritical ? '#ef4444' : isWarning ? '#fbbf24' : '#f8fafc';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needleAngle) * (r - 14), cy + Math.sin(needleAngle) * (r - 14));
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Digital readout & label
  ctx.fillStyle = isCritical ? '#f87171' : isWarning ? '#fbbf24' : '#f8fafc';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.currentGaugeKPa.toFixed(1)} kPa`, cx, cy + 26);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText('SYSTEM PRESSURE', cx, cy + r + 14);

  // Warning / Critical Overpressure indicator banner
  if (isCritical || isWarning) {
    const label = isCritical ? 'CRITICAL OVERPRESSURE' : 'HIGH PRESSURE WARNING';
    ctx.fillStyle = isCritical
      ? `rgba(153, 27, 27, ${0.75 + 0.25 * pulse})`
      : 'rgba(146, 64, 14, 0.9)';
    ctx.strokeStyle = isCritical ? '#ef4444' : '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cx - 98, 32, 196, 26, 13);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef2f2';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(label, cx, 49);
  }

  ctx.restore();
}

let lastFrameTime = performance.now();

function updateSafetyAndObjectives(dtSec) {
  if (state.blownOut) {
    objectiveStatus.textContent = 'BLOWOUT';
    objectiveStatus.className = 'status-badge crit';
    objectiveText.textContent = `Tank ${state.blownTank} ruptured! Click Equalize & Reset Rig to recover.`;
    return;
  }

  // Track continuous critical overpressure per tank
  state.overpressureTimerA =
    state.pressureA >= CRITICAL_REDLINE_KPA ? state.overpressureTimerA + dtSec : 0;
  state.overpressureTimerB =
    state.pressureB >= CRITICAL_REDLINE_KPA ? state.overpressureTimerB + dtSec : 0;

  if (state.overpressureTimerA >= BLOWOUT_LIMIT_SEC || state.overpressureTimerB >= BLOWOUT_LIMIT_SEC) {
    state.blownOut = true;
    state.blownTank = state.overpressureTimerA >= BLOWOUT_LIMIT_SEC ? 'A' : 'B';
    if (state.blownTank === 'A') state.pressureA = ATM_KPA;
    else state.pressureB = ATM_KPA;
    state.challengeActive = false;
    syncUI();
    return;
  }

  if (state.challengeActive && !state.objectiveComplete) {
    const t = performance.now() * 0.001;
    state.pressureA = clampPressure(state.pressureA + (1.7 + 0.5 * Math.sin(t * 1.3)) * dtSec);
    state.pressureB = clampPressure(state.pressureB + (1.8 + 0.5 * Math.cos(t * 1.1)) * dtSec);

    const bothSafe =
      state.pressureA < CRITICAL_REDLINE_KPA && state.pressureB < CRITICAL_REDLINE_KPA;
    if (bothSafe) {
      state.safeHoldSec = Math.min(OBJECTIVE_TARGET_SEC, state.safeHoldSec + dtSec);
    } else {
      state.safeHoldSec = Math.max(0, state.safeHoldSec - dtSec * 1.5);
    }

    const pct = (state.safeHoldSec / OBJECTIVE_TARGET_SEC) * 100;
    objectiveProgress.style.width = `${pct.toFixed(1)}%`;
    objectiveText.textContent = `Hold both tanks < 128.0 kPa: ${state.safeHoldSec.toFixed(1)}s / ${OBJECTIVE_TARGET_SEC.toFixed(0)}s`;

    if (state.safeHoldSec >= OBJECTIVE_TARGET_SEC) {
      state.objectiveComplete = true;
      state.challengeActive = false;
      objectiveStatus.textContent = 'COMPLETE';
      objectiveStatus.className = 'status-badge safe';
      objectiveText.textContent = 'Objective complete! Safe pressure levels maintained.';
    }
    syncUI();
  }
}

function render(now = performance.now()) {
  const dtSec = Math.min(0.1, (now - lastFrameTime) / 1000);
  lastFrameTime = now;

  handleKeyboardInput();
  updateSafetyAndObjectives(dtSec);
  updateTutorial();
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Subtle lab grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Smoothly animate independent liquid columns & central gauge needle
  state.currentLeftY += (state.targetLeftY - state.currentLeftY) * 0.12;
  state.currentRightY += (state.targetRightY - state.currentRightY) * 0.12;
  state.currentGaugeKPa += (state.targetGaugeKPa - state.currentGaugeKPa) * 0.12;

  drawUTubeManometer();
  drawCentralPressureGauge();
  drawTank(50, 170, 130, 160, 'TANK A', state.pressureA, '#38bdf8', state.valveAOpen);
  drawTank(720, 170, 130, 160, 'TANK B', state.pressureB, '#fb923c', state.valveBOpen);

  requestAnimationFrame(render);
}

syncUI();
requestAnimationFrame(render);
