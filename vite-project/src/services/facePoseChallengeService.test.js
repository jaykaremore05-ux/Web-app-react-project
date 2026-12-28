import assert from "node:assert/strict";
import test from "node:test";
import {
  advanceFacePoseChallenge,
  classifyHeadDirection,
  createFacePoseChallenge,
} from "./facePoseChallengeService.js";

function faceLandmarks(noseX, noseY = 0.5) {
  const landmarks = Array.from({ length: 455 }, () => ({ x: 0.5, y: 0.5 }));
  landmarks[1] = { x: noseX, y: noseY };
  landmarks[234] = { x: 0.3, y: 0.5 };
  landmarks[454] = { x: 0.7, y: 0.5 };
  landmarks[10] = { x: 0.5, y: 0.3 };
  landmarks[152] = { x: 0.5, y: 0.7 };
  return landmarks;
}

test("classifies centered, tilted, and side-turned face landmarks", () => {
  assert.equal(classifyHeadDirection(faceLandmarks(0.5)), "center");
  assert.equal(classifyHeadDirection(faceLandmarks(0.5, 0.44)), "up");
  assert.equal(classifyHeadDirection(faceLandmarks(0.5, 0.56)), "down");
  assert.equal(classifyHeadDirection(faceLandmarks(0.56)), "right");
  assert.equal(classifyHeadDirection(faceLandmarks(0.44)), "left");
  assert.equal(classifyHeadDirection([]), null);
});

test("requires a stable up, down, and either side movement", () => {
  let challenge = createFacePoseChallenge();
  const hold = (direction, start) => {
    challenge = advanceFacePoseChallenge(challenge, direction, start);
    challenge = advanceFacePoseChallenge(challenge, direction, start + 500);
  };

  assert.equal(challenge.step, "up");
  hold("up", 0);
  assert.equal(challenge.step, "down");
  hold("down", 600);
  assert.equal(challenge.step, "side");
  hold("left", 1200);
  assert.equal(challenge.step, "complete");
});

test("does not advance before a pose is held long enough", () => {
  let challenge = createFacePoseChallenge();
  challenge = advanceFacePoseChallenge(challenge, "up", 0);
  challenge = advanceFacePoseChallenge(challenge, "up", 349);
  assert.equal(challenge.step, "up");

  challenge = advanceFacePoseChallenge(challenge, "up", 350);
  assert.equal(challenge.step, "down");
});

test("accepts either left or right for the side movement", () => {
  for (const direction of ["left", "right"]) {
    let challenge = createFacePoseChallenge();
    challenge = advanceFacePoseChallenge(challenge, "up", 0);
    challenge = advanceFacePoseChallenge(challenge, "up", 350);
    challenge = advanceFacePoseChallenge(challenge, "down", 400);
    challenge = advanceFacePoseChallenge(challenge, "down", 750);
    challenge = advanceFacePoseChallenge(challenge, direction, 800);
    challenge = advanceFacePoseChallenge(challenge, direction, 1150);
    assert.equal(challenge.step, "complete");
  }
});
