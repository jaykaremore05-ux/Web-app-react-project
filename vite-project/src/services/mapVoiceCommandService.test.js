import assert from "node:assert/strict";
import test from "node:test";
import { parseMapVoiceCommand } from "./mapVoiceCommandService.js";

test("recognizes opening operational layers", () => {
  assert.deepEqual(parseMapVoiceCommand("Open the operational layer"), {
    type: "open-layers",
  });
  assert.deepEqual(parseMapVoiceCommand("operal layer"), {
    type: "open-layers",
  });
});

test("recognizes zoom commands and zooming to Nagpur", () => {
  assert.deepEqual(parseMapVoiceCommand("Zoom in"), { type: "zoom-in" });
  assert.deepEqual(parseMapVoiceCommand("Zoom out"), { type: "zoom-out" });
  assert.deepEqual(parseMapVoiceCommand("Zoom to Nagpur"), {
    type: "zoom-to-nagpur",
  });
  assert.deepEqual(parseMapVoiceCommand("Zoom to Pune"), {
    type: "search-location",
    query: "pune",
  });
});

test("extracts a place from a spoken search command", () => {
  assert.deepEqual(parseMapVoiceCommand("Search the Nagpur location"), {
    type: "search-location",
    query: "nagpur",
  });
});

test("recognizes showing and hiding a named layer", () => {
  assert.deepEqual(parseMapVoiceCommand("Show geology layer"), {
    type: "set-layer-visibility",
    layer: "geology",
    visible: true,
  });
  assert.deepEqual(parseMapVoiceCommand("Hide geology layer"), {
    type: "set-layer-visibility",
    layer: "geology",
    visible: false,
  });
  assert.deepEqual(parseMapVoiceCommand("Hide the feature layer"), {
    type: "set-layer-visibility",
    layer: "feature",
    visible: false,
  });
});

test("recognizes satellite and street basemap changes", () => {
  assert.deepEqual(parseMapVoiceCommand("Change basemap to satellite"), {
    type: "set-basemap",
    basemap: "satellite",
  });
  assert.deepEqual(parseMapVoiceCommand("Switch the basemap to street"), {
    type: "set-basemap",
    basemap: "street",
  });
});

test("targets the red dot when its details are requested", () => {
  assert.deepEqual(parseMapVoiceCommand("Show details for the red dot"), {
    type: "show-details",
    target: "red-dot",
  });
  assert.deepEqual(parseMapVoiceCommand("Show feature information"), {
    type: "show-details",
    target: "selected-or-red-dot",
  });
});

test("recognizes enabling the feature layer", () => {
  assert.deepEqual(parseMapVoiceCommand("Turn on the feature layer"), {
    type: "enable-feature-layer",
  });
});

test("marks unsupported phrases as unknown", () => {
  assert.deepEqual(parseMapVoiceCommand("hello map"), { type: "unknown" });
});

test("recognizes a pipeline radius query without inventing a location", () => {
  assert.deepEqual(parseMapVoiceCommand("Find all pipelines within 5 kilometers"), {
    type: "find-pipelines-within",
    distanceKm: 5,
    location: null,
  });
  assert.deepEqual(
    parseMapVoiceCommand("Find pipelines within five km of Nagpur"),
    {
      type: "find-pipelines-within",
      distanceKm: 5,
      location: "nagpur",
    },
  );
});
