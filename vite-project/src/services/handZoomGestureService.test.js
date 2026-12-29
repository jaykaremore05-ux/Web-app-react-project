import assert from "node:assert/strict";
import test from "node:test";
import { getPinchZoomDelta, smoothPinchGap } from "./handZoomGestureService.js";

test("keeps zooming in as fingers spread", () => {
  assert.equal(getPinchZoomDelta(0.75, 0.875, 0.875), 0.75);
});

test("does not zoom out when fingers partially close before a full spread", () => {
  assert.equal(getPinchZoomDelta(0.875, 0.75, 0.875), 0);
});

test("zooms out when fingers close after a full spread", () => {
  assert.equal(getPinchZoomDelta(1.125, 1, 1.125), -0.75);
});

test("smooths finger-gap changes while keeping the filter responsive", () => {
  assert.equal(smoothPinchGap(null, 0.75), 0.75);
  assert.equal(smoothPinchGap(0.75, 0.875), 0.84375);
});
