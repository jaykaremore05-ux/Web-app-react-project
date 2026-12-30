// Keeps hand gestures from reacting to ordinary hand movement (for example
// while talking to someone). Gestures start asleep, wake with a held fist,
// and go back to sleep with the same fist or after a period of inactivity.
// Hands that look too small (far away) are ignored.

export const MIN_HAND_SIZE = 0.12; // wrist to middle knuckle, in frame-height units
export const FIST_HOLD_MS = 1000;
export const IDLE_SLEEP_MS = 8000;

const FINGER_JOINTS = [
  [8, 6],
  [12, 10],
  [16, 14],
  [20, 18],
];

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// aspect = video width / height, so x and y distances use the same scale.
export function getHandSize(landmarks, aspect = 1) {
  if (!landmarks?.[0] || !landmarks?.[9]) return 0;
  return Math.hypot(
    (landmarks[0].x - landmarks[9].x) * aspect,
    landmarks[0].y - landmarks[9].y,
  );
}

// The biggest (closest) hand wins; null if none is large enough.
export function pickActiveHand(hands, aspect = 1, minSize = MIN_HAND_SIZE) {
  let best = null;
  let bestSize = 0;
  for (const hand of hands ?? []) {
    const size = getHandSize(hand, aspect);
    if (size > bestSize) {
      best = hand;
      bestSize = size;
    }
  }
  return bestSize >= minSize ? best : null;
}

export function isFist(landmarks) {
  if (!landmarks?.[0]) return false;
  const wrist = landmarks[0];
  const fingersFolded = FINGER_JOINTS.every(
    ([tip, joint]) => gap(wrist, landmarks[tip]) <= gap(wrist, landmarks[joint]) * 1.1,
  );
  const thumbTucked = gap(wrist, landmarks[4]) <= gap(wrist, landmarks[3]) * 1.08;
  return fingersFolded && thumbTucked;
}

export function createActivationState() {
  return {
    awake: false,
    fistStartedAt: null,
    fistConsumed: false,
    lastActivityAt: 0,
  };
}

// input: { fist: boolean, activity: boolean }
// Returns "wake", "sleep" (fist) , "timeout" (idle) or null.
export function updateActivation(state, input, timestamp) {
  if (input.fist) {
    if (state.fistStartedAt === null) state.fistStartedAt = timestamp;
    if (!state.fistConsumed && timestamp - state.fistStartedAt >= FIST_HOLD_MS) {
      state.fistConsumed = true;
      state.awake = !state.awake;
      state.lastActivityAt = timestamp;
      return state.awake ? "wake" : "sleep";
    }
    return null;
  }

  state.fistStartedAt = null;
  state.fistConsumed = false;

  if (!state.awake) return null;
  if (input.activity) {
    state.lastActivityAt = timestamp;
  } else if (timestamp - state.lastActivityAt >= IDLE_SLEEP_MS) {
    state.awake = false;
    return "timeout";
  }
  return null;
}

export function getFistProgress(state, timestamp) {
  if (state.fistStartedAt === null || state.fistConsumed) return 0;
  return Math.min(1, (timestamp - state.fistStartedAt) / FIST_HOLD_MS);
}
