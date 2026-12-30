// Recognises an "S" drawn in the air with the index fingertip (or its mirror
// image, because the camera preview is mirrored).
//
// An S, drawn top to bottom, sweeps sideways three times (left, right, left or
// the reverse) while moving steadily downward.

const MIN_WIDTH = 0.07; // in frame-height units
const MIN_HEIGHT = 0.12;
const MIN_ASPECT = 0.8; // height / width
const MAX_ASPECT = 4;
const REVERSAL_RATIO = 0.2; // sideways wobble ignored below this share of width
const MIN_SWING_RATIO = 0.3; // every sweep must cover this share of the width
const MIN_VERTICAL_RATIO = 0.7; // net vertical travel / total vertical travel
const MIN_POINTS = 12;
const MIN_POINT_SPACING = 0.008;
const MAX_STROKE_MS = 3500;
const IDLE_RESET_MS = 700;
const CAPTURE_COOLDOWN_MS = 2500;

function getSidewaysExtremes(xs, threshold) {
  const extremes = [xs[0]];
  let direction = 0;
  let candidate = xs[0];

  for (const x of xs) {
    if (direction === 0) {
      if (x - extremes[0] >= threshold) {
        direction = 1;
        candidate = x;
      } else if (extremes[0] - x >= threshold) {
        direction = -1;
        candidate = x;
      }
    } else if (direction === 1) {
      if (x > candidate) candidate = x;
      else if (candidate - x >= threshold) {
        extremes.push(candidate);
        direction = -1;
        candidate = x;
      }
    } else if (x < candidate) {
      candidate = x;
    } else if (x - candidate >= threshold) {
      extremes.push(candidate);
      direction = 1;
      candidate = x;
    }
  }

  if (direction !== 0) extremes.push(candidate);
  return extremes;
}

export function isSShape(points) {
  if (!Array.isArray(points) || points.length < MIN_POINTS) return false;

  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const width = Math.max(...xs) - Math.min(...xs);
  const height = Math.max(...ys) - Math.min(...ys);
  if (width < MIN_WIDTH || height < MIN_HEIGHT) return false;
  const aspect = height / width;
  if (aspect < MIN_ASPECT || aspect > MAX_ASPECT) return false;

  let verticalTravel = 0;
  for (let index = 1; index < ys.length; index += 1) {
    verticalTravel += Math.abs(ys[index] - ys[index - 1]);
  }
  const netVertical = Math.abs(ys[ys.length - 1] - ys[0]);
  if (!verticalTravel || netVertical / verticalTravel < MIN_VERTICAL_RATIO) {
    return false;
  }

  const extremes = getSidewaysExtremes(xs, width * REVERSAL_RATIO);
  if (extremes.length !== 4) return false;
  for (let index = 1; index < extremes.length; index += 1) {
    if (Math.abs(extremes[index] - extremes[index - 1]) < width * MIN_SWING_RATIO) {
      return false;
    }
  }
  return true;
}

function matchesAnySuffix(points) {
  for (let start = 0; start <= points.length - MIN_POINTS; start += 2) {
    if (isSShape(points.slice(start))) return true;
  }
  return false;
}

export function createSGestureState() {
  return { points: [], lastMoveAt: 0, lastCaptureAt: Number.NEGATIVE_INFINITY };
}

export function resetSGesture(state) {
  state.points = [];
}

// point: {x, y} of the index fingertip in 0..1 video coordinates, or null when
// the pointing pose is not active. aspect: video width / height.
export function detectSGesture(state, point, timestamp, aspect = 1) {
  if (!point) {
    state.points = [];
    return false;
  }

  const next = { x: point.x * aspect, y: point.y, t: timestamp };
  const last = state.points[state.points.length - 1];
  if (last) {
    if (Math.hypot(next.x - last.x, next.y - last.y) < MIN_POINT_SPACING) {
      if (timestamp - state.lastMoveAt > IDLE_RESET_MS) state.points = [];
      return false;
    }
    if (timestamp - state.lastMoveAt > IDLE_RESET_MS) state.points = [];
  }

  state.lastMoveAt = timestamp;
  state.points.push(next);
  state.points = state.points.filter((p) => timestamp - p.t <= MAX_STROKE_MS);

  if (
    timestamp - state.lastCaptureAt >= CAPTURE_COOLDOWN_MS &&
    matchesAnySuffix(state.points)
  ) {
    state.points = [];
    state.lastCaptureAt = timestamp;
    return true;
  }
  return false;
}

// True while the fingertip is actively moving, so callers can avoid treating a
// drawing motion as a "hold" gesture.
export function isDrawingMotion(state, timestamp) {
  return state.points.length > 1 && timestamp - state.lastMoveAt < 250;
}
