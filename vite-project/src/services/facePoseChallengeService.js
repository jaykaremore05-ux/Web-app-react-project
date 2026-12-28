const HOLD_DURATION_MS = 350;
const CENTER_THRESHOLD = 0.055;
const TURN_THRESHOLD = 0.1;
const TILT_THRESHOLD = 0.1;

export function createFacePoseChallenge() {
  return {
    step: "up",
    pendingDirection: null,
    pendingSince: null,
  };
}

export function classifyHeadDirection(landmarks) {
  const nose = landmarks?.[1];
  const leftFaceEdge = landmarks?.[234];
  const rightFaceEdge = landmarks?.[454];
  const forehead = landmarks?.[10];
  const chin = landmarks?.[152];
  if (!nose || !leftFaceEdge || !rightFaceEdge || !forehead || !chin) {
    return null;
  }

  const faceWidth = Math.abs(rightFaceEdge.x - leftFaceEdge.x);
  const faceHeight = Math.abs(chin.y - forehead.y);
  if (
    !Number.isFinite(faceWidth) ||
    faceWidth < 0.05 ||
    !Number.isFinite(faceHeight) ||
    faceHeight < 0.05
  ) {
    return null;
  }

  const faceCenter = (leftFaceEdge.x + rightFaceEdge.x) / 2;
  const normalizedOffset = (nose.x - faceCenter) / faceWidth;
  if (!Number.isFinite(normalizedOffset)) return null;
  if (normalizedOffset >= TURN_THRESHOLD) return "right";
  if (normalizedOffset <= -TURN_THRESHOLD) return "left";
  if (Math.abs(normalizedOffset) > CENTER_THRESHOLD) return null;

  const faceVerticalCenter = (forehead.y + chin.y) / 2;
  const normalizedVerticalOffset = (nose.y - faceVerticalCenter) / faceHeight;
  if (!Number.isFinite(normalizedVerticalOffset)) return null;
  if (normalizedVerticalOffset <= -TILT_THRESHOLD) return "up";
  if (normalizedVerticalOffset >= TILT_THRESHOLD) return "down";
  return "center";
}

export function advanceFacePoseChallenge(challenge, direction, timestamp) {
  if (challenge.step === "complete") return challenge;

  const directionMatchesStep =
    challenge.step === "up"
      ? direction === "up"
      : challenge.step === "down"
        ? direction === "down"
        : challenge.step === "side"
          ? direction === "left" || direction === "right"
          : false;

  if (!directionMatchesStep) {
    if (challenge.pendingDirection === null) return challenge;
    return {
      ...challenge,
      pendingDirection: null,
      pendingSince: null,
    };
  }

  if (challenge.pendingDirection !== direction) {
    return {
      ...challenge,
      pendingDirection: direction,
      pendingSince: timestamp,
    };
  }

  if (timestamp - challenge.pendingSince < HOLD_DURATION_MS) return challenge;

  const nextStep = {
    up: "down",
    down: "side",
    side: "complete",
  }[challenge.step];

  return {
    ...challenge,
    step: nextStep,
    pendingDirection: null,
    pendingSince: null,
  };
}
