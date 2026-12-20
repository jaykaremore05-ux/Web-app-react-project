const FULL_SPREAD_THRESHOLD = 1.05;
const PINCH_ZOOM_SENSITIVITY = 6;
const PINCH_GAP_SMOOTHING = 0.75;

export function getPinchZoomDelta(previousGap, currentGap, widestGap) {
  const gapDelta = currentGap - previousGap;
  const zoomDelta =
    widestGap >= FULL_SPREAD_THRESHOLD ? gapDelta : Math.max(0, gapDelta);
  return zoomDelta * PINCH_ZOOM_SENSITIVITY;
}

export function smoothPinchGap(previousGap, currentGap) {
  if (previousGap === null) return currentGap;
  return previousGap + (currentGap - previousGap) * PINCH_GAP_SMOOTHING;
}
