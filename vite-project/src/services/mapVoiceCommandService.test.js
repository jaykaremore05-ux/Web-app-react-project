import assert from "node:assert/strict";
import test from "node:test";
import { parseMapVoiceCommand } from "./mapVoiceCommandService.js";

test("recognizes opening operational layers", () => {
  assert.deepEqual(parseMapVoiceCommand("Open the operational layer"), {
    type: "open-layers",
  });
<<<<<<< HEAD
  assert.deepEqual(parseMapVoiceCommand("Select operational layer"), {
    type: "open-layers",
  });
  assert.deepEqual(parseMapVoiceCommand("Select the opernal layer"), {
    type: "open-layers",
  });
  assert.deepEqual(parseMapVoiceCommand("Please open operanal layer"), {
    type: "open-layers",
  });
=======
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
  assert.deepEqual(parseMapVoiceCommand("operal layer"), {
    type: "open-layers",
  });
});

<<<<<<< HEAD
=======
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

>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
test("extracts a place from a spoken search command", () => {
  assert.deepEqual(parseMapVoiceCommand("Search the Nagpur location"), {
    type: "search-location",
    query: "nagpur",
  });
<<<<<<< HEAD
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
=======
});

test("recognizes showing and hiding a named layer", () => {
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
  assert.deepEqual(parseMapVoiceCommand("Show geology layer"), {
    type: "set-layer-visibility",
    layer: "geology",
    visible: true,
  });
<<<<<<< HEAD
  assert.deepEqual(parseMapVoiceCommand("Hide geology"), {
=======
  assert.deepEqual(parseMapVoiceCommand("Hide geology layer"), {
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
    type: "set-layer-visibility",
    layer: "geology",
    visible: false,
  });
<<<<<<< HEAD
});

test("recognizes satellite basemap and feature information commands", () => {
=======
  assert.deepEqual(parseMapVoiceCommand("Hide the feature layer"), {
    type: "set-layer-visibility",
    layer: "feature",
    visible: false,
  });
});

test("recognizes satellite and street basemap changes", () => {
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
  assert.deepEqual(parseMapVoiceCommand("Change basemap to satellite"), {
    type: "set-basemap",
    basemap: "satellite",
  });
<<<<<<< HEAD
  assert.deepEqual(parseMapVoiceCommand("Show feature information"), {
    type: "show-details",
    target: "selected-or-red-dot",
=======
  assert.deepEqual(parseMapVoiceCommand("Switch the basemap to street"), {
    type: "set-basemap",
    basemap: "street",
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
  });
});

test("targets the red dot when its details are requested", () => {
  assert.deepEqual(parseMapVoiceCommand("Show details for the red dot"), {
    type: "show-details",
    target: "red-dot",
  });
<<<<<<< HEAD
=======
  assert.deepEqual(parseMapVoiceCommand("Show feature information"), {
    type: "show-details",
    target: "selected-or-red-dot",
  });
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
});

test("recognizes enabling the feature layer", () => {
  assert.deepEqual(parseMapVoiceCommand("Turn on the feature layer"), {
    type: "enable-feature-layer",
  });
});

test("marks unsupported phrases as unknown", () => {
  assert.deepEqual(parseMapVoiceCommand("hello map"), { type: "unknown" });
<<<<<<< HEAD
  assert.deepEqual(parseMapVoiceCommand("Find all pipelines within 5 kilometers"), {
    type: "unknown",
  });
=======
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
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
});
