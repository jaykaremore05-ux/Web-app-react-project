const FRAME_HOLD_MS = 900;
const FRAME_RELEASE_MS = 500;
const MIN_HAND_SEPARATION = 0.18;

const distance = (first, second) => Math.hypot(first.x - second.x, first.y - second.y);

function isFingerFrameHand(landmarks) {
  if (!Array.isArray(landmarks) || landmarks.length < 21) return false;

  const wrist = landmarks[0];
  const indexExtended =
    distance(wrist, landmarks[8]) > distance(wrist, landmarks[6]) * 1.3;
  const otherFingersFolded = [
    [12, 10],
    [16, 14],
    [20, 18],
  ].every(
    ([tipIndex, jointIndex]) =>
      distance(wrist, landmarks[tipIndex]) <=
      distance(wrist, landmarks[jointIndex]) * 1.3,
  );
  const thumbExtended =
    distance(wrist, landmarks[4]) > distance(wrist, landmarks[3]) * 1.08;

  return indexExtended && otherFingersFolded && thumbExtended;
}

function getPalmCenter(landmarks) {
  const points = [landmarks[0], landmarks[5], landmarks[9], landmarks[17]];
  return points.reduce(
    (center, point) => ({
      x: center.x + point.x / points.length,
      y: center.y + point.y / points.length,
    }),
    { x: 0, y: 0 },
  );
}

export function isFingerFrameGesture(hands) {
  if (!Array.isArray(hands) || hands.length !== 2) return false;
  if (!hands.every(isFingerFrameHand)) return false;

  return (
    distance(getPalmCenter(hands[0]), getPalmCenter(hands[1])) >= MIN_HAND_SEPARATION
  );
}

export function createFingerFrameState() {
  return { startedAt: null, lostAt: null, triggered: false };
}

export function updateFingerFrameState(state, isActive, timestamp) {
  if (isActive) {
    state.lostAt = null;
    if (state.startedAt === null) state.startedAt = timestamp;

    if (!state.triggered && timestamp - state.startedAt >= FRAME_HOLD_MS) {
      state.triggered = true;
      return true;
    }
    return false;
  }

  if (state.startedAt === null) return false;
  if (state.lostAt === null) state.lostAt = timestamp;
  if (timestamp - state.lostAt >= FRAME_RELEASE_MS) {
    Object.assign(state, createFingerFrameState());
  }
  return false;
}
