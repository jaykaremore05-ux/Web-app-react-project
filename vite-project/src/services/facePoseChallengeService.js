const HOLD_DURATION_MS = 450;
const CENTER_THRESHOLD = 0.055;
const TURN_THRESHOLD = 0.1;

export function createFacePoseChallenge() {
  return {
    step: "center",
    firstSide: null,
    pendingDirection: null,
    pendingSince: null,
  };
}

export function classifyHeadDirection(landmarks) {
  const nose = landmarks?.[1];
  const leftFaceEdge = landmarks?.[234];
  const rightFaceEdge = landmarks?.[454];
  if (!nose || !leftFaceEdge || !rightFaceEdge) return null;

  const faceWidth = Math.abs(rightFaceEdge.x - leftFaceEdge.x);
  if (!Number.isFinite(faceWidth) || faceWidth < 0.05) return null;

  const faceCenter = (leftFaceEdge.x + rightFaceEdge.x) / 2;
  const normalizedOffset = (nose.x - faceCenter) / faceWidth;
  if (!Number.isFinite(normalizedOffset)) return null;
  if (Math.abs(normalizedOffset) <= CENTER_THRESHOLD) return "center";
  if (normalizedOffset >= TURN_THRESHOLD) return "right";
  if (normalizedOffset <= -TURN_THRESHOLD) return "left";
  return null;
}

export function advanceFacePoseChallenge(challenge, direction, timestamp) {
  if (challenge.step === "complete") return challenge;

  const directionMatchesStep =
    challenge.step === "center" || challenge.step === "return-center"
      ? direction === "center"
      : challenge.step === "first-side"
        ? direction === "left" || direction === "right"
<<<<<<< HEAD
        : direction === (challenge.firstSide === "left" ? "right" : "left");
=======
        : direction ===
          (challenge.firstSide === "left" ? "right" : "left");
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b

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
    center: "first-side",
    "first-side": "opposite-side",
    "opposite-side": "return-center",
    "return-center": "complete",
  }[challenge.step];

  return {
    ...challenge,
    step: nextStep,
<<<<<<< HEAD
    firstSide: challenge.step === "first-side" ? direction : challenge.firstSide,
=======
    firstSide:
      challenge.step === "first-side" ? direction : challenge.firstSide,
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
    pendingDirection: null,
    pendingSince: null,
  };
}
