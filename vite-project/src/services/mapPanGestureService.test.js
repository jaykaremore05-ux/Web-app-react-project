import assert from "node:assert/strict";
import test from "node:test";
import { getMirroredPanCenter } from "./mapPanGestureService.js";

test("mirrors horizontal hand movement while preserving vertical panning", () => {
  assert.deepEqual(getMirroredPanCenter([10, 20], 3, 4, 2), [16, 28]);
  assert.deepEqual(getMirroredPanCenter([10, 20], -3, -4, 2), [4, 12]);
});
