export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function angleBetween(x1, y1, x2, y2) {
  return Math.atan2(y2 - y1, x2 - x1);
}
