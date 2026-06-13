// MathUtils.js
// Small, dependency-free math helpers. Pure functions only — no game state,
// no rendering. Anything that operates on numbers or {x, y} vectors and is
// needed in more than one file lives here.

export const TWO_PI = Math.PI * 2;

/** Clamp `v` into the inclusive range [min, max]. */
export function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}

/** Linear interpolation: t=0 → a, t=1 → b. */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Random float in [min, max). */
export function randRange(min, max) {
  return min + Math.random() * (max - min);
}

/** Random choice of -1 or +1 — used for serve direction etc. */
export function randSign() {
  return Math.random() < 0.5 ? -1 : 1;
}

/** Degrees → radians. */
export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

/** Length of vector {x, y}. */
export function vecLen(v) {
  return Math.hypot(v.x, v.y);
}

/**
 * Normalize vector {x, y}. Returns a NEW vector; if the input is zero-length,
 * returns {x: 0, y: 0} rather than NaN (which would silently corrupt physics).
 */
export function vecNormalize(v) {
  const len = Math.hypot(v.x, v.y);
  if (len === 0) return { x: 0, y: 0 };
  return { x: v.x / len, y: v.y / len };
}

/** Dot product of two {x, y} vectors. */
export function vecDot(a, b) {
  return a.x * b.x + a.y * b.y;
}

/**
 * Reflect velocity `v` about unit surface normal `n`.
 * Formula: v' = v − 2(v·n)n — the standard mirror bounce.
 * `n` MUST be normalized or the bounce gains/loses energy.
 */
export function vecReflect(v, n) {
  const d = vecDot(v, n);
  return { x: v.x - 2 * d * n.x, y: v.y - 2 * d * n.y };
}

/**
 * Distance from point `p` to the closest point on segment a→b, plus the
 * closest point itself. Used by the collision system (ball = circle, paddle
 * hitbox = chain of segments).
 */
export function closestPointOnSegment(p, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  // Degenerate segment (a == b): closest point is just `a`.
  let t = 0;
  if (lenSq > 0) {
    // Project p onto the infinite line, then clamp to the segment.
    t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq, 0, 1);
  }
  return { x: a.x + abx * t, y: a.y + aby * t };
}

/**
 * Standard even-odd ray-cast point-in-polygon test.
 * `poly` is an array of {x, y}. Used to detect the rare case where the ball's
 * center tunnels fully inside a hitbox in one frame.
 */
export function pointInPolygon(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const pi = poly[i];
    const pj = poly[j];
    const intersects =
      (pi.y > p.y) !== (pj.y > p.y) &&
      p.x < ((pj.x - pi.x) * (p.y - pi.y)) / (pj.y - pi.y) + pi.x;
    if (intersects) inside = !inside;
  }
  return inside;
}
