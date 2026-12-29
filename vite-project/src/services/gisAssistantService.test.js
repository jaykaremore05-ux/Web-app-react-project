import assert from "node:assert/strict";
import test from "node:test";
import {
  createFeatureCsv,
  getFeatureSchema,
  interpretQuestionLocally,
  selectFeatures,
} from "./gisAssistantService.js";

function feature(properties) {
  return {
    getProperties: () => ({ ...properties, geometry: { type: "Point" } }),
    get: (name) => properties[name],
  };
}

const features = [
  feature({ OBJECTID: 1, Status: "Completed", Type: "Pier" }),
  feature({ OBJECTID: 2, Status: "Incomplete", Type: "Pier" }),
  feature({ OBJECTID: 3, Status: "Completed", Type: "Pier" }),
];

test("interprets status questions using values observed in feature attributes", () => {
  const schema = getFeatureSchema(features);
  assert.deepEqual(interpretQuestionLocally("How many piers are completed?", schema), {
    action: "count",
    field: "Status",
    value: "Completed",
  });
  assert.deepEqual(interpretQuestionLocally("Show incomplete piers", schema), {
    action: "filter",
    field: "Status",
    value: "Incomplete",
  });
  assert.deepEqual(selectFeatures(features, "Status", "Incomplete"), [features[1]]);
});

test("does not claim a status that is absent from the observed data", () => {
  assert.deepEqual(
    interpretQuestionLocally("Show incomplete piers", [
      { name: "Status", values: ["Completed"] },
    ]),
    { action: "unknown" },
  );
});

test("creates a CSV without geometry and neutralizes spreadsheet formulas", () => {
  const csv = createFeatureCsv([
    feature({ OBJECTID: 1, Note: "=1+1", Label: 'Pier "A"' }),
  ]);
  assert.equal(csv, '"OBJECTID","Note","Label"\r\n"1","\'=1+1","Pier ""A"""');
  assert.equal(csv.includes("geometry"), false);
});
