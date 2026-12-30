import assert from "node:assert/strict";
import test from "node:test";
import {
  createFingerFrameState,
  isFingerFrameGesture,
  updateFingerFrameState,
} from "./fingerFrameScreenshotService.js";

function makeFrameHand(offsetX) {
  const landmarks = Array.from({ length: 21 }, () => ({
    x: offsetX + 0.5,
    y: 0.8,
  }));
  landmarks[5] = { x: offsetX + 0.45, y: 0.5 };
  landmarks[6] = { x: offsetX + 0.45, y: 0.4 };
  landmarks[8] = { x: offsetX + 0.45, y: 0.2 };
  landmarks[9] = { x: offsetX + 0.5, y: 0.5 };
  landmarks[10] = { x: offsetX + 0.5, y: 0.55 };
  landmarks[12] = { x: offsetX + 0.5, y: 0.75 };
  landmarks[13] = { x: offsetX + 0.55, y: 0.5 };
  landmarks[14] = { x: offsetX + 0.55, y: 0.55 };
  landmarks[16] = { x: offsetX + 0.55, y: 0.75 };
  landmarks[17] = { x: offsetX + 0.6, y: 0.5 };
  landmarks[18] = { x: offsetX + 0.6, y: 0.55 };
  landmarks[20] = { x: offsetX + 0.6, y: 0.75 };
  landmarks[2] = { x: offsetX + 0.4, y: 0.75 };
  landmarks[3] = { x: offsetX + 0.3, y: 0.75 };
  landmarks[4] = { x: offsetX + 0.2, y: 0.75 };
  return landmarks;
}

test("recognizes two separated L-shaped hands as a finger frame", () => {
  assert.equal(isFingerFrameGesture([makeFrameHand(0), makeFrameHand(0.4)]), true);
  assert.equal(isFingerFrameGesture([makeFrameHand(0)]), false);
  assert.equal(isFingerFrameGesture([makeFrameHand(0), makeFrameHand(0.05)]), false);
});

test("captures once after a steady hold and rearms only after releasing the pose", () => {
  const state = createFingerFrameState();

  assert.equal(updateFingerFrameState(state, true, 100), false);
  assert.equal(updateFingerFrameState(state, true, 999), false);
  assert.equal(updateFingerFrameState(state, true, 1000), true);
  assert.equal(updateFingerFrameState(state, true, 1500), false);
  assert.equal(updateFingerFrameState(state, false, 1600), false);
  assert.equal(updateFingerFrameState(state, true, 2000), false);
  assert.equal(updateFingerFrameState(state, false, 2100), false);
  assert.equal(updateFingerFrameState(state, false, 2600), false);
  assert.equal(updateFingerFrameState(state, true, 2700), false);
  assert.equal(updateFingerFrameState(state, true, 3600), true);
});
