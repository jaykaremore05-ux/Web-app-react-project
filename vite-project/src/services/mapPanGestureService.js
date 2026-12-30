export function getMirroredPanCenter(center, deltaX, deltaY, resolution) {
  return [
    center[0] + deltaX * resolution,
    center[1] + deltaY * resolution,
  ];
}
