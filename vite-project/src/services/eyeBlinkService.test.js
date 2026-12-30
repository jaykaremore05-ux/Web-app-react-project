import assert from "node:assert/strict";
import test from "node:test";
import {
  createEyeBlinkState,
  detectDoubleBlink,
  getEyeAspectRatios,
} from "./eyeBlinkService.js";

function blink(state, start) {
  assert.equal(detectDoubleBlink(state, { left: 0.1, right: 0.1 }, start), false);
  return detectDoubleBlink(state, { left: 0.3, right: 0.3 }, start + 100);
}

test("detects two short blinks within the allowed interval", () => {
  const state = createEyeBlinkState();
  assert.equal(blink(state, 100), false);
  assert.equal(blink(state, 500), true);
});

test("does not capture for a single blink or long eye closure", () => {
  const state = createEyeBlinkState();
  assert.equal(detectDoubleBlink(state, { left: 0.1, right: 0.1 }, 100), false);
  assert.equal(detectDoubleBlink(state, { left: 0.3, right: 0.3 }, 600), false);

  assert.equal(detectDoubleBlink(state, { left: 0.1, right: 0.1 }, 800), false);
  assert.equal(detectDoubleBlink(state, { left: 0.3, right: 0.3 }, 1400), false);
});

test("calculates eye openness using the camera frame aspect ratio", () => {
  const landmarks = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }));
  landmarks[33] = { x: 0.1, y: 0.3 };
  landmarks[133] = { x: 0.2, y: 0.3 };
  landmarks[159] = { x: 0.15, y: 0.4 };
  landmarks[145] = { x: 0.15, y: 0.42 };
  landmarks[362] = { x: 0.6, y: 0.3 };
  landmarks[263] = { x: 0.7, y: 0.3 };
  landmarks[386] = { x: 0.65, y: 0.4 };
  landmarks[374] = { x: 0.65, y: 0.42 };

  const ratios = getEyeAspectRatios(landmarks, 640, 480);
  assert.ok(Math.abs(ratios.left - 0.15) < 1e-10);
  assert.ok(Math.abs(ratios.right - 0.15) < 1e-10);
});

test("triple blink needs three short blinks and ignores two", async () => {
  const { detectTripleBlink } = await import("./eyeBlinkService.js");
  const tripleBlink = (state, start) => {
    detectTripleBlink(state, { left: 0.1, right: 0.1 }, start);
    return detectTripleBlink(state, { left: 0.3, right: 0.3 }, start + 100);
  };

  const twoBlinks = createEyeBlinkState();
  assert.equal(tripleBlink(twoBlinks, 100), false);
  assert.equal(tripleBlink(twoBlinks, 500), false);

  const threeBlinks = createEyeBlinkState();
  assert.equal(tripleBlink(threeBlinks, 100), false);
  assert.equal(tripleBlink(threeBlinks, 500), false);
  assert.equal(tripleBlink(threeBlinks, 900), true);
});
