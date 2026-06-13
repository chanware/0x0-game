// HitboxData.js
// Normalized polygon definitions for each digit.
// All coordinates are in 0.0–1.0 space relative to the paddle bounding box,
// where (0,0) is the TOP-LEFT corner of the box.
// Scale at runtime: point.x * CONFIG.paddleWidth, point.y * CONFIG.paddleHeight
// (Paddle.js does this in getHitbox()).
//
// DESIGN NOTES
// ------------
// The visual digit is a Source Code Pro Bold glyph rendered by PixiJS Text.
// These polygons are hand-tuned APPROXIMATIONS of those glyph outlines —
// close enough that the ball visibly bounces off the glowing stroke, loose
// enough to stay tuneable. Curved sections are built with the `arc()` helper
// below using 12–20 vertices so reflections off curves feel smooth: the
// collision system reflects the ball off whichever tiny edge it touched, so
// more vertices = finer-grained surface normals = rounder-feeling bounces.
//
// Each digit is:
//   outer: a single closed polygon tracing the glyph's outer silhouette
//   inner: a closed polygon (or array of polygons, for '8') tracing each
//          enclosed hole — or null if the digit has no hole.
// The collision system tests BOTH. A ball that drifts into a hole bounces
// off the hole's walls, which is where the weird/fun physics comes from.
//
// TUNING: tweak any number here and refresh. Nothing else needs to change.

import { degToRad, TWO_PI } from '../utils/MathUtils.js';

/**
 * Generate `segments + 1` points along an ellipse arc.
 * cx, cy   — ellipse center (normalized 0–1 space)
 * rx, ry   — radii
 * startDeg, endDeg — arc range in degrees. 0° = +x (right), 90° = +y (DOWN,
 *            because screen-space y grows downward). Sweep goes from start
 *            to end, so to travel "the other way around" just order them
 *            accordingly (e.g. 180 → -180 sweeps over the top).
 */
function arc(cx, cy, rx, ry, startDeg, endDeg, segments) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const a = degToRad(startDeg + ((endDeg - startDeg) * i) / segments);
    pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  return pts;
}

/** Full closed ellipse as a polygon (used for 0's ring and the holes). */
function ellipse(cx, cy, rx, ry, segments) {
  const pts = [];
  for (let i = 0; i < segments; i++) {
    const a = (TWO_PI * i) / segments;
    pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  return pts;
}

/** Shorthand: turn [x, y, x, y, ...] pairs into [{x, y}, ...]. */
function pts(...coords) {
  const out = [];
  for (let i = 0; i < coords.length; i += 2) {
    out.push({ x: coords[i], y: coords[i + 1] });
  }
  return out;
}

export const HITBOX_DATA = {

  // ── 0 ─────────────────────────────────────────────────────────────────
  // Collision personality: a big convex oval. The facing half is one long
  // continuous curve, so contact position smoothly steers the rebound angle
  // — high hits deflect up, low hits deflect down, dead center returns flat.
  // The friendliest paddle in the game; fitting for a starting score.
  // Inner ring: if the ball ever slips inside, it rattles around the hole.
  '0': {
    outer: ellipse(0.5, 0.5, 0.42, 0.46, 24),
    inner: ellipse(0.5, 0.5, 0.22, 0.30, 20),
  },

  // ── 1 ─────────────────────────────────────────────────────────────────
  // Collision personality: tall, narrow, mostly flat — the most "classic
  // Pong" paddle, but a much smaller target than 0. The little diagonal
  // flag at the top-left and the wide base bar add two surprise surfaces:
  // the flag deflects downward shots oddly, the base catches low balls.
  '1': {
    outer: pts(
      0.40, 0.04,  // top-left of the vertical stem
      0.62, 0.04,  // top-right of the stem
      0.62, 0.86,  // stem meets the base bar
      0.80, 0.86,  // base bar, right end (top edge)
      0.80, 0.96,  // base bar, right end (bottom edge)
      0.22, 0.96,  // base bar, left end (bottom edge)
      0.22, 0.86,  // base bar, left end (top edge)
      0.40, 0.86,  // back up the stem's left side
      0.40, 0.26,  // where the flag departs from the stem
      0.22, 0.34,  // flag tip (lower)
      0.22, 0.20,  // flag tip (upper) — diagonal serif
    ),
    inner: null,
  },

  // ── 2 ─────────────────────────────────────────────────────────────────
  // Collision personality: three very different surfaces in one digit —
  // a round dome on top, a long diagonal spine through the middle, and a
  // flat base. Balls hitting the diagonal get launched at steep angles;
  // the open notch under the dome (left side) is a concave pocket that can
  // pinball the ball before releasing it.
  '2': {
    outer: [
      // Outer dome: sweep over the top from left shoulder to right shoulder.
      ...arc(0.5, 0.30, 0.38, 0.27, 180, 360, 14),
      // Right shoulder dips, then the spine's right edge dives down-left.
      ...pts(
        0.88, 0.40,
        0.36, 0.84,  // spine reaches the base bar
        0.90, 0.84,  // run right along the top of the base bar
        0.90, 0.96,  // base bar bottom-right
        0.10, 0.96,  // base bar bottom-left
        0.10, 0.84,  // base bar top-left
      ),
      // Spine's LEFT edge climbing back up toward the dome's underside.
      ...pts(0.58, 0.46),
      // Inner curve of the dome (counterclockwise back to the left opening).
      ...arc(0.5, 0.30, 0.20, 0.13, 25, 180, 8),
      // Left opening: short flat lip back out to the outer-left start point.
      ...pts(0.30, 0.34),
    ],
    inner: null,
  },

  // ── 3 ─────────────────────────────────────────────────────────────────
  // Collision personality: two convex bulges facing the RIGHT, stacked,
  // with a pinch at the waist. For a left-side player these bulges are the
  // active face — twin curved bumpers. For a right-side player the open
  // BACKS of the arcs face the court: deep concave bowls that can catch a
  // ball and spit it out at a wild angle.
  '3': {
    outer: [
      // Flat-ish top lip on the left.
      ...pts(0.16, 0.10, 0.45, 0.04),
      // Upper bulge: over the top, around the right, into the waist.
      ...arc(0.42, 0.27, 0.42, 0.23, 280, 430, 10), // 430° == 70°, past 3 o'clock
      // Waist pinch.
      ...pts(0.50, 0.48),
      // Lower bulge: from waist around the right and under the bottom.
      ...arc(0.42, 0.70, 0.46, 0.26, 290, 470, 12), // ends ~110°, lower-left
      // Bottom-left tail.
      ...pts(0.16, 0.90, 0.24, 0.78),
      // Climb the INNER face (the concave backs of both arcs) back to top:
      ...arc(0.42, 0.70, 0.24, 0.13, 90, -20, 6),   // inside of lower bulge
      ...pts(0.38, 0.46),                            // inner waist
      ...arc(0.42, 0.27, 0.22, 0.12, 30, 150, 6),   // inside of upper bulge
      ...pts(0.26, 0.20),
    ],
    inner: null,
  },

  // ── 4 ─────────────────────────────────────────────────────────────────
  // Collision personality: all straight lines and hard angles — the
  // "honest" digit. The long diagonal sends balls sharply up or down. The
  // enclosed triangle (inner) is a tiny chaos chamber: a ball squeezing in
  // ricochets between three flat walls before escaping.
  '4': {
    outer: pts(
      0.62, 0.04,  // top of the vertical stem (left corner)
      0.06, 0.62,  // diagonal down to the far left
      0.06, 0.74,  // left end of the crossbar (bottom edge)
      0.58, 0.74,  // crossbar meets the stem
      0.58, 0.96,  // stem continues to the floor
      0.80, 0.96,  // stem bottom-right
      0.80, 0.74,  // back up to crossbar height
      0.94, 0.74,  // crossbar right stub (bottom)
      0.94, 0.62,  // crossbar right stub (top)
      0.80, 0.62,  // back to the stem's right side
      0.80, 0.04,  // top of the stem (right corner)
    ),
    inner: pts(
      // The enclosed triangle between stem, diagonal, and crossbar.
      0.58, 0.20,
      0.58, 0.62,
      0.24, 0.62,
    ),
  },

  // ── 5 ─────────────────────────────────────────────────────────────────
  // Collision personality: a flat top bar, a vertical left wall, and a big
  // round belly at the bottom.
  // NOTE: The gap in the upper-right of the 5 where the top bar ends
  // and the curve begins creates a concave pocket. A ball entering this
  // region will bounce unpredictably. This is intentional and fun.
  '5': {
    outer: [
      ...pts(
        0.14, 0.04,  // top bar, left
        0.88, 0.04,  // top bar, right
        0.88, 0.16,  // top bar underside, right
        0.34, 0.16,  // top bar underside, back to the left stem
        0.34, 0.38,  // down the stem to where the belly begins
      ),
      // Belly OUTER curve: from its upper lip, around the right, under the
      // bottom, to the lower-left hook tip.
      ...arc(0.48, 0.66, 0.42, 0.30, 285, 460, 14), // ends ~100°, bottom-left
      ...pts(0.12, 0.88, 0.20, 0.78),
      // Belly INNER curve, traced backward (this is the wall a right-side
      // ball can roll around inside the bowl).
      ...arc(0.48, 0.66, 0.22, 0.15, 120, -50, 10),
      // Close the pocket: step back to the left wall and up to the start.
      ...pts(0.26, 0.44, 0.14, 0.44),
    ],
    inner: null,
  },

  // ── 6 ─────────────────────────────────────────────────────────────────
  // Collision personality: a sweeping hook up top and a full closed loop
  // at the bottom. The loop's outer wall is a clean curved bumper; the
  // hook's underside forms an overhang that knocks rising balls back down.
  // Inner: the loop's hole — a circular trap with smooth walls.
  '6': {
    outer: [
      // Hook outer edge: from upper-right tip, over the top, down the left.
      ...arc(0.62, 0.52, 0.52, 0.50, 270, 180, 10), // tip → top → mid-left
      ...pts(0.10, 0.55),
      // Bottom loop outer: down-left, under the bottom, up the right side,
      // closing at the loop's top-right shoulder.
      ...arc(0.50, 0.68, 0.40, 0.28, 165, -15, 14),
      // Hook inner edge (underside), traced back toward the tip.
      ...arc(0.62, 0.40, 0.30, 0.26, 200, 285, 8),
    ],
    inner: ellipse(0.50, 0.68, 0.19, 0.14, 16),
  },

  // ── 7 ─────────────────────────────────────────────────────────────────
  // Collision personality: one flat roof and one long, steep ramp. The
  // diagonal is the whole show — almost every hit converts horizontal ball
  // speed into vertical, making 7 the digit most likely to produce screamers
  // toward the top/bottom walls. Very thin: easy to whiff entirely.
  '7': {
    outer: pts(
      0.10, 0.04,  // roof, left
      0.90, 0.04,  // roof, right
      0.90, 0.18,  // right edge drops to where the diagonal begins
      0.42, 0.96,  // diagonal's RIGHT edge down to the floor
      0.20, 0.96,  // foot of the stroke
      0.66, 0.18,  // diagonal's LEFT edge back up
      0.10, 0.18,  // underside of the roof back to the left
    ),
    inner: null,
  },

  // ── 8 ─────────────────────────────────────────────────────────────────
  // Collision personality: the most surface area in the game — two stacked
  // round bumpers with a pinched waist. The waist notch on each side is a
  // small concave pocket. Two separate inner holes mean two separate trap
  // chambers; balls rarely get in, but when they do it's a pachinko moment.
  '8': {
    outer: [
      // Top lobe: from the left waist, over the top, to the right waist.
      ...arc(0.5, 0.27, 0.38, 0.24, 160, 380, 16),
      // Right waist pinch.
      ...pts(0.84, 0.46),
      // Bottom lobe: from the right waist, under the bottom, to the left waist.
      ...arc(0.5, 0.71, 0.42, 0.26, -20, 200, 16),
      // Left waist pinch (closes back to the start of the top arc).
      ...pts(0.16, 0.46),
    ],
    // '8' is the one digit with TWO holes, so inner is an ARRAY of polygons.
    inner: [
      ellipse(0.5, 0.27, 0.17, 0.12, 14), // upper hole
      ellipse(0.5, 0.71, 0.20, 0.14, 14), // lower hole
    ],
  },

  // ── 9 ─────────────────────────────────────────────────────────────────
  // Collision personality: an upside-down 6 — closed loop on TOP, long
  // descending tail with a flick at the bottom.
  // NOTE: For the right-side player, the inner circle of 9 faces the court.
  // A ball entering the inner loop will curve around and exit unpredictably.
  // This is the "bowl" catch mechanic described in the game design spec.
  '9': {
    outer: [
      // Top loop outer: from the loop's bottom-left shoulder, up the left,
      // over the top, down the right side.
      ...arc(0.50, 0.32, 0.40, 0.28, 165, 345, 14),
      // Tail outer edge: down the right side to the bottom flick.
      ...arc(0.38, 0.48, 0.52, 0.50, 90 - 20, 90, 6), // gentle bow to bottom tip
      ...pts(0.30, 0.96, 0.42, 0.84),
      // Tail inner edge climbing back up to the loop's underside.
      ...arc(0.38, 0.60, 0.30, 0.26, 80, -5, 8),
      ...pts(0.68, 0.46),
    ],
    inner: ellipse(0.50, 0.32, 0.19, 0.14, 16),
  },

  // ── X ─────────────────────────────────────────────────────────────────
  // X is the VICTORY state — it is never used as a playable hitbox.
  // It is rendered as a win animation only (see Paddle.playWinAnimation).
  // No hitbox data needed.
  'X': {
    outer: null,
    inner: null,
  },
};
