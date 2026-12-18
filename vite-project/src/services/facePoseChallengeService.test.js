import assert from "node:assert/strict";
import test from "node:test";
import {
  advanceFacePoseChallenge,
  classifyHeadDirection,
  createFacePoseChallenge,
} from "./facePoseChallengeService.js";

function faceLandmarks(noseX) {
  const landmarks = Array.from({ length: 455 }, () => ({ x: 0.5, y: 0.5 }));
  landmarks[1] = { x: noseX, y: 0.5 };
  landmarks[234] = { x: 0.3, y: 0.5 };
  landmarks[454] = { x: 0.7, y: 0.5 };
  return landmarks;
}

test("classifies centered and side-turned face landmarks", () => {
  assert.equal(classifyHeadDirection(faceLandmarks(0.5)), "center");
  assert.equal(classifyHeadDirection(faceLandmarks(0.56)), "right");
  assert.equal(classifyHeadDirection(faceLandmarks(0.44)), "left");
  assert.equal(classifyHeadDirection([]), null);
});

test("requires a stable center, both sides, and a return to center", () => {
  let challenge = createFacePoseChallenge();
  const hold = (direction, start) => {
    challenge = advanceFacePoseChallenge(challenge, direction, start);
<<<<<<< HEAD
    challenge = advanceFacePoseChallenge(challenge, direction, start + 500);
=======
    challenge = advanceFacePoseChallenge(
      challenge,
      direction,
      start + 500,
    );
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
  };

  hold("center", 0);
  assert.equal(challenge.step, "first-side");
  hold("right", 600);
  assert.equal(challenge.step, "opposite-side");
  hold("left", 1200);
  assert.equal(challenge.step, "return-center");
  hold("center", 1800);
  assert.equal(challenge.step, "complete");
});

test("does not advance before a pose is held long enough", () => {
  let challenge = createFacePoseChallenge();
  challenge = advanceFacePoseChallenge(challenge, "center", 0);
  challenge = advanceFacePoseChallenge(challenge, "center", 200);
  assert.equal(challenge.step, "center");
});
