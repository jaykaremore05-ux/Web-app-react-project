import assert from "node:assert/strict";
import test from "node:test";
import {
  createActivationState,
  getHandSize,
  isFist,
  pickActiveHand,
  updateActivation,
} from "./gestureActivationService.js";

const hand = (fn) =>
  Array.from({ length: 21 }, (_, i) => ({ x: 0.5, y: 0.5, ...fn(i) }));

// Wrist at (0.5,0.8); knuckle 9 straight above, `size` away.
const makeHand = (size, fingersOut) =>
  hand((i) => {
    if (i === 0) return { x: 0.5, y: 0.8 };
    if (i === 9) return { x: 0.5, y: 0.8 - size };
    const joints = { 6: 0.8, 10: 0.8, 14: 0.8, 18: 0.8, 3: 0.55, 4: 0.5 };
    const tips = { 8: 1.6, 12: 1.6, 16: 1.6, 20: 1.6 };
    if (i in tips) {
      const reach = fingersOut ? tips[i] : 0.7;
      return { x: 0.5, y: 0.8 - size * reach };
    }
    if (i === 4) return { x: 0.5, y: 0.8 - size * (fingersOut ? 0.9 : 0.4) };
    if (i === 3) return { x: 0.5, y: 0.8 - size * 0.6 };
    return { x: 0.5, y: 0.8 - size * 0.75 }; // joints 6,10,14,18
  });

test("tells a fist from an open hand", () => {
  assert.equal(isFist(makeHand(0.2, false)), true);
  assert.equal(isFist(makeHand(0.2, true)), false);
});

test("ignores small (far away) hands and picks the biggest one", () => {
  const small = makeHand(0.05, false);
  const big = makeHand(0.2, false);
  assert.equal(pickActiveHand([small], 1.33), null);
  assert.equal(pickActiveHand([small, big], 1.33), big);
  assert.ok(getHandSize(big, 1.33) > 0.19);
});

test("fist wakes, fist sleeps, idle sleeps", () => {
  const state = createActivationState();
  assert.equal(state.awake, false);

  assert.equal(updateActivation(state, { fist: true }, 0), null);
  assert.equal(updateActivation(state, { fist: true }, 1100), "wake");
  assert.equal(state.awake, true);
  // holding the fist longer does not toggle again
  assert.equal(updateActivation(state, { fist: true }, 2500), null);
  assert.equal(state.awake, true);

  updateActivation(state, { fist: false }, 2600);
  assert.equal(updateActivation(state, { fist: true }, 3000), null);
  assert.equal(updateActivation(state, { fist: true }, 4100), "sleep");
  assert.equal(state.awake, false);

  // wake again, then let it idle out
  updateActivation(state, { fist: false }, 4200);
  updateActivation(state, { fist: true }, 5000);
  assert.equal(updateActivation(state, { fist: true }, 6100), "wake");
  updateActivation(state, { fist: false }, 6200);
  assert.equal(updateActivation(state, { fist: false, activity: true }, 9000), null);
  assert.equal(updateActivation(state, { fist: false }, 16000), null);
  assert.equal(updateActivation(state, { fist: false }, 17100), "timeout");
  assert.equal(state.awake, false);
});
