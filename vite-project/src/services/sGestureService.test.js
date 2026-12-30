import assert from "node:assert/strict";
import test from "node:test";
import {
  createSGestureState,
  detectSGesture,
  isSShape,
} from "./sGestureService.js";

const trace = (count, fn) =>
  Array.from({ length: count }, (_, index) => fn(index / (count - 1)));

// Top-to-bottom S: sweeps left, right, left while descending.
const sPoints = (mirror = 1) =>
  trace(40, (t) => ({ x: 0.5 + mirror * 0.1 * Math.cos(3 * Math.PI * t), y: 0.3 + 0.3 * t }));

test("recognises an S and its mirror image", () => {
  assert.equal(isSShape(sPoints(1)), true);
  assert.equal(isSShape(sPoints(-1)), true);
});

test("recognises an S drawn bottom to top", () => {
  assert.equal(isSShape(sPoints(1).reverse()), true);
});

test("rejects a line, a circle and a single wave", () => {
  assert.equal(isSShape(trace(40, (t) => ({ x: 0.5, y: 0.3 + 0.3 * t }))), false);
  assert.equal(
    isSShape(
      trace(40, (t) => ({
        x: 0.5 + 0.1 * Math.cos(2 * Math.PI * t),
        y: 0.5 + 0.1 * Math.sin(2 * Math.PI * t),
      })),
    ),
    false,
  );
  assert.equal(
    isSShape(trace(40, (t) => ({ x: 0.5 + 0.1 * Math.cos(Math.PI * t), y: 0.3 + 0.3 * t }))),
    false,
  );
});

test("fires once per S while streaming points, then respects cooldown", () => {
  const state = createSGestureState();
  let fired = 0;
  sPoints().forEach((point, index) => {
    if (detectSGesture(state, point, index * 40)) fired += 1;
  });
  assert.equal(fired, 1);

  // A second S right away is ignored (cooldown).
  sPoints().forEach((point, index) => {
    if (detectSGesture(state, point, 2000 + index * 40)) fired += 1;
  });
  assert.equal(fired, 1);
});
