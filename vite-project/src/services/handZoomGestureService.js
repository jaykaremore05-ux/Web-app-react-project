const PINCH_ZOOM_SENSITIVITY = 4;
const PINCH_GAP_SMOOTHING = 0.75;
const PINCH_GAP_DEADZONE = 0.008;

export function getPinchZoomDelta(previousGap, currentGap) {
  const gapDelta = currentGap - previousGap;
  if (Math.abs(gapDelta) < PINCH_GAP_DEADZONE) return 0;
  return gapDelta * PINCH_ZOOM_SENSITIVITY;
}

export function smoothPinchGap(previousGap, currentGap) {
  if (previousGap === null) return currentGap;
  return previousGap + (currentGap - previousGap) * PINCH_GAP_SMOOTHING;
}
