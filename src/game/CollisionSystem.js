// CollisionSystem.js
// Circle-vs-polygon collision detection — pure math, zero rendering.
//
// APPROACH (and why it counts as SAT):
// For a circle vs a convex polygon, the Separating Axis Theorem says the
// only axes you need to test are the polygon's edge normals plus the axis
// from the circle center to the nearest vertex. For a circle, all of that
// collapses into one equivalent, simpler question:
//
//   "What is the closest point on the polygon's PERIMETER to the circle's
//    center, and is it closer than the radius?"
//
// If yes, they overlap; the collision normal is the direction from that
// closest point to the circle center, and penetration = radius − distance.
// Because we treat the polygon as a chain of edges (not a filled convex
// shape), this also works for our CONCAVE digit outlines and for bouncing
// around INSIDE the inner holes — the ball simply collides with whatever
// wall segment it gets near, from either side.
//
// The one edge case the perimeter test misses: the ball moving fast enough
// that its CENTER ends up fully inside a filled region in a single frame.
// We catch that with a point-in-polygon test and eject the ball along the
// nearest edge normal.

import {
  closestPointOnSegment,
  pointInPolygon,
  vecNormalize,
} from '../utils/MathUtils.js';

/**
 * Test a circle against one closed polygon.
 *
 * @param {number} cx, cy  circle center (absolute screen coords)
 * @param {number} r       circle radius
 * @param {Array<{x,y}>} poly  closed polygon in absolute screen coords
 *                             (last point implicitly connects to the first)
 * @param {boolean} solid  if true, a center fully inside the polygon counts
 *                         as a collision (used for outer silhouettes); if
 *                         false, inside = no hit (used for holes, where the
 *                         ball legitimately lives inside the ring).
 * @returns {{hit: boolean, normal: {x,y}, penetration: number, contact: {x,y}}}
 */
export function circleVsPolygon(cx, cy, r, poly, solid = true) {
  const center = { x: cx, y: cy };
  let bestDistSq = Infinity;
  let bestPoint = null;

  // Walk every edge of the polygon and remember the overall closest point.
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length]; // wrap to close the loop
    const p = closestPointOnSegment(center, a, b);
    const dx = cx - p.x;
    const dy = cy - p.y;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestPoint = p;
    }
  }

  const dist = Math.sqrt(bestDistSq);
  const inside = solid && pointInPolygon(center, poly);

  if (dist <= r || inside) {
    // Normal points from the surface toward the ball center. If the center
    // tunneled inside a solid shape, flip it so we eject OUTWARD instead of
    // pulling further in.
    let normal = vecNormalize({ x: cx - bestPoint.x, y: cy - bestPoint.y });
    if (inside) {
      normal = { x: -normal.x, y: -normal.y };
    }
    // Penetration: how far we must push the ball along `normal` to separate.
    // When inside, we must travel dist + r (cross the wall, then clear it).
    const penetration = inside ? dist + r : r - dist;
    return { hit: true, normal, penetration, contact: bestPoint };
  }

  return { hit: false, normal: { x: 0, y: 0 }, penetration: 0, contact: bestPoint };
}

/**
 * Test the ball against a full paddle hitbox: one outer polygon plus zero
 * or more inner-hole polygons. Returns the FIRST hit found (outer first —
 * the common case — then holes).
 *
 * @param {{x:number, y:number, radius:number}} ball
 * @param {{outer: Array, inners: Array<Array>}} hitbox  absolute-space polygons
 * @returns collision result, with an extra `surface` field:
 *          'outer' | 'inner' | null
 */
export function ballVsPaddleHitbox(ball, hitbox) {
  // Outer silhouette: solid — the ball must never sit inside the glyph body.
  const outerResult = circleVsPolygon(
    ball.x, ball.y, ball.radius, hitbox.outer, /* solid */ true
  );
  if (outerResult.hit) {
    return { ...outerResult, surface: 'outer' };
  }

  // Inner holes: NOT solid — being inside a hole is legal; we only bounce
  // off the hole's walls. This is what makes the 0/6/8/9 "bowl" traps work.
  for (const hole of hitbox.inners) {
    const holeResult = circleVsPolygon(
      ball.x, ball.y, ball.radius, hole, /* solid */ false
    );
    if (holeResult.hit) {
      return { ...holeResult, surface: 'inner' };
    }
  }

  return { hit: false, normal: { x: 0, y: 0 }, penetration: 0, contact: null, surface: null };
}
