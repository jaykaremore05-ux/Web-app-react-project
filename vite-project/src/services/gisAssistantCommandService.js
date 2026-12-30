export function getProjectHelpAnswer(question) {
  const prompt = question.toLowerCase();

  if (/\b(blink|eye|eyes)\b/.test(prompt)) {
    return "To take a screenshot with hand gestures, make an L with the thumb and index finger of each hand, frame the map, and hold steady briefly. You can also turn on the optional Double-blink screenshot shortcut in the Hand gestures panel; it is off by default. Close and reopen both eyes twice quickly to capture. You can also ask me to take a screenshot here.";
  }
  if (/\b(hand|gesture|palm|pinch|spread)\b/.test(prompt)) {
    return "Allow camera access and keep Hand gestures active. Hold two fingers to open Operational Layers, then hold one finger to enable Feature Layer. Move an open palm to pan. For zoom, hold the thumb-out pose: pause at neutral to arm it, then spread thumb and index finger to zoom in or pinch to zoom out. To save a screenshot, make an L with the thumb and index finger of each hand, frame the map, and hold steady briefly. Use the panel’s Pause button to stop camera controls.";
  }
  if (/\b(location|navigate|search|place|go to)\b/.test(prompt)) {
    return "To go anywhere, type “Go to” followed by a city, landmark, or address, or use the map search box. The map searches the location and zooms to the result.";
  }
  if (/\b(screenshot|screen shot|capture|save.*map)\b/.test(prompt)) {
    return "Make an L with the thumb and index finger of each hand, frame the map, and hold steady briefly to save a screenshot. You can also use the “Take a screenshot” suggestion in this assistant. The optional Double-blink shortcut is available in the Hand gestures panel and is off by default.";
  }
  if (
    /\b(project|platform|application|app|overview|how to use|how do i use|help|what can)\b/.test(
      prompt,
    )
  ) {
    return "This is the Enterprise Geo-spatial Survey Platform, a web GIS for viewing survey and infrastructure features. Search for a location, inspect the map and its layers, draw a survey area, ask questions about loaded FeatureServer attributes, highlight matching records, and export a CSV report. Camera hand gestures can pan/zoom the map, control layers, and capture screenshots with a two-hand finger frame.";
  }
  return null;
}

export function getLocationQuery(question) {
  if (/^(?:how|what|where|why)\b/i.test(question)) return null;
  const match = question.match(
    /\b(?:go to|navigate to|take me to|search(?: for)?|locate|zoom to|show me)\s+(?:the\s+)?(.+?)(?:\s+on (?:the )?map)?[.!?]?$/i,
  );
  if (
    !match ||
    /\b(incomplete|completed|complete|pending|pier|feature|layer|geology)\b/i.test(
      match[1],
    )
  ) {
    return null;
  }
  const query = match[1].trim();
  return query && query.length <= 120 ? query : null;
}

export function isScreenshotRequest(question) {
  if (/^(?:how|what|why|explain|tell me)\b/i.test(question)) return false;
  return /\b(?:take|capture|save|download)\b.*\b(?:screenshot|screen shot|map|png|image)\b/i.test(
    question,
  );
}
