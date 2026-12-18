import assert from "node:assert/strict";
import test from "node:test";
import { parseMapVoiceCommand } from "./mapVoiceCommandService.js";

test("recognizes opening operational layers", () => {
  assert.deepEqual(parseMapVoiceCommand("Open the operational layer"), {
    type: "open-layers",
  });
  assert.deepEqual(parseMapVoiceCommand("Select operational layer"), {
    type: "open-layers",
  });
  assert.deepEqual(parseMapVoiceCommand("Select the opernal layer"), {
    type: "open-layers",
  });
  assert.deepEqual(parseMapVoiceCommand("Please open operanal layer"), {
    type: "open-layers",
  });
  assert.deepEqual(parseMapVoiceCommand("operal layer"), {
    type: "open-layers",
  });
});

test("extracts a place from a spoken search command", () => {
  assert.deepEqual(parseMapVoiceCommand("Search the Nagpur location"), {
    type: "search-location",
    query: "nagpur",
  });
  assert.deepEqual(parseMapVoiceCommand("Search Nagpur"), {
    type: "search-location",
    query: "nagpur",
  });
  assert.deepEqual(parseMapVoiceCommand("Zoom to Nagpur"), {
    type: "search-location",
    query: "nagpur",
  });
});

test("recognizes basic map navigation commands", () => {
  assert.deepEqual(parseMapVoiceCommand("Zoom in"), { type: "zoom-in" });
  assert.deepEqual(parseMapVoiceCommand("Zoom out"), { type: "zoom-out" });
});

test("recognizes geology layer visibility commands", () => {
  assert.deepEqual(parseMapVoiceCommand("Show geology layer"), {
    type: "set-layer-visibility",
    layer: "geology",
    visible: true,
  });
  assert.deepEqual(parseMapVoiceCommand("Hide geology"), {
    type: "set-layer-visibility",
    layer: "geology",
    visible: false,
  });
});

test("recognizes satellite basemap and feature information commands", () => {
  assert.deepEqual(parseMapVoiceCommand("Change basemap to satellite"), {
    type: "set-basemap",
    basemap: "satellite",
  });
  assert.deepEqual(parseMapVoiceCommand("Show feature information"), {
    type: "show-details",
    target: "selected-or-red-dot",
  });
});

test("targets the red dot when its details are requested", () => {
  assert.deepEqual(parseMapVoiceCommand("Show details for the red dot"), {
    type: "show-details",
    target: "red-dot",
  });
});

test("recognizes enabling the feature layer", () => {
  assert.deepEqual(parseMapVoiceCommand("Turn on the feature layer"), {
    type: "enable-feature-layer",
  });
});

test("marks unsupported phrases as unknown", () => {
  assert.deepEqual(parseMapVoiceCommand("hello map"), { type: "unknown" });
  assert.deepEqual(parseMapVoiceCommand("Find all pipelines within 5 kilometers"), {
    type: "unknown",
  });
});
