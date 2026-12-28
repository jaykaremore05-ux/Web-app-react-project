const LEFT_EYE = { outer: 33, inner: 133, upper: 159, lower: 145 };
const RIGHT_EYE = { outer: 362, inner: 263, upper: 386, lower: 374 };
const CLOSED_EYE_RATIO = 0.16;
const OPEN_EYE_RATIO = 0.23;
const MIN_BLINK_MS = 40;
const MAX_BLINK_MS = 500;
const DOUBLE_BLINK_WINDOW_MS = 1000;
const SCREENSHOT_COOLDOWN_MS = 2500;

function distance(first, second, width, height) {
  return Math.hypot(
    (first.x - second.x) * width,
    (first.y - second.y) * height,
  );
}

function getEyeRatio(landmarks, eye, videoWidth, videoHeight) {
  const eyeWidth = distance(
    landmarks[eye.outer],
    landmarks[eye.inner],
    videoWidth,
    videoHeight,
  );
  return eyeWidth
    ? distance(
        landmarks[eye.upper],
        landmarks[eye.lower],
        videoWidth,
        videoHeight,
      ) / eyeWidth
    : 1;
}

export function getEyeAspectRatios(landmarks, videoWidth = 1, videoHeight = 1) {
  if (!Array.isArray(landmarks) || landmarks.length <= RIGHT_EYE.lower) {
    return null;
  }
  return {
    left: getEyeRatio(landmarks, LEFT_EYE, videoWidth, videoHeight),
    right: getEyeRatio(landmarks, RIGHT_EYE, videoWidth, videoHeight),
  };
}

export function createEyeBlinkState() {
  return {
    closedAt: null,
    isClosed: false,
    blinkTimes: [],
    lastCaptureAt: Number.NEGATIVE_INFINITY,
  };
}

export function detectDoubleBlink(state, ratios, timestamp) {
  if (!ratios) {
    state.closedAt = null;
    state.isClosed = false;
    state.blinkTimes = [];
    return false;
  }

  const bothClosed =
    ratios.left < CLOSED_EYE_RATIO && ratios.right < CLOSED_EYE_RATIO;
  const bothOpen =
    ratios.left > OPEN_EYE_RATIO && ratios.right > OPEN_EYE_RATIO;

  if (bothClosed && !state.isClosed) {
    state.isClosed = true;
    state.closedAt = timestamp;
    return false;
  }

  if (!bothOpen || !state.isClosed) return false;

  const blinkDuration = timestamp - state.closedAt;
  state.isClosed = false;
  state.closedAt = null;
  if (blinkDuration < MIN_BLINK_MS || blinkDuration > MAX_BLINK_MS) return false;

  state.blinkTimes = state.blinkTimes.filter(
    (blinkTime) => timestamp - blinkTime <= DOUBLE_BLINK_WINDOW_MS,
  );
  if (
    state.blinkTimes.length > 0 &&
    timestamp - state.lastCaptureAt >= SCREENSHOT_COOLDOWN_MS
  ) {
    state.blinkTimes = [];
    state.lastCaptureAt = timestamp;
    return true;
  }

  state.blinkTimes.push(timestamp);
  return false;
}
