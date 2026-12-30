import assert from "node:assert/strict";
import test from "node:test";
import {
  getLocationQuery,
  getProjectHelpAnswer,
  isScreenshotRequest,
} from "./gisAssistantCommandService.js";

test("provides beginner help for gestures and screenshot capture", () => {
  assert.match(getProjectHelpAnswer("How do I use hand gestures?"), /open palm/i);
  assert.match(getProjectHelpAnswer("How do I take a screenshot?"), /each hand/i);
  assert.match(
    getProjectHelpAnswer("How do I use this map?"),
    /Enterprise Geo-spatial/i,
  );
  assert.match(
    getProjectHelpAnswer("How does eye blink screenshot work?"),
    /each hand/i,
  );
  assert.match(
    getProjectHelpAnswer("How does eye blink screenshot work?"),
    /twice quickly/i,
  );
  assert.match(getProjectHelpAnswer("About this project"), /Enterprise Geo-spatial/i);
});

test("extracts a destination without treating GIS feature filters as places", () => {
  assert.equal(getLocationQuery("Go to Varanasi"), "Varanasi");
  assert.equal(getLocationQuery("Navigate to Nagpur on the map"), "Nagpur");
  assert.equal(getLocationQuery("Go to Tokyo, Japan"), "Tokyo, Japan");
  assert.equal(getLocationQuery("Take me to New York City"), "New York City");
  assert.equal(getLocationQuery("Show incomplete piers"), null);
});

test("recognizes screenshot actions but leaves explanatory questions as help", () => {
  assert.equal(isScreenshotRequest("Take a screenshot"), true);
  assert.equal(isScreenshotRequest("Capture the map"), true);
  assert.equal(isScreenshotRequest("How does double-blink screenshot work?"), false);
});
