<<<<<<< HEAD
=======
const numberWords = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

const cleanLocation = (query) =>
  query
    .replace(/^(?:the|a|an)\s+/, "")
    .replace(/^(?:location|place)\s+/, "")
    .replace(/\s+(?:location|place)$/, "")
    .trim();

>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
export function parseMapVoiceCommand(transcript) {
  const command = String(transcript ?? "")
    .toLowerCase()
    .replace(/[.,!?]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

<<<<<<< HEAD
  if (/\bzoom in\b/.test(command)) return { type: "zoom-in" };
  if (/\bzoom out\b/.test(command)) return { type: "zoom-out" };

  if (
    /\b(?:open|show|display|view|select|choose)\b.*\boper(?:ational|ation|anal|nal|al)\s+layers?\b/.test(
      command,
    ) ||
    /^(?:the\s+)?oper(?:ational|ation|anal|nal|al)\s+layers?$/.test(command)
=======
  if (
    /\b(?:open|show|display|view)\b.*\boper(?:ational|ation|al)\s+layers?\b/.test(
      command,
    ) ||
    /^(?:the\s+)?oper(?:ational|ation|al)\s+layers?$/.test(command)
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
  ) {
    return { type: "open-layers" };
  }

<<<<<<< HEAD
  if (/\b(?:enable|turn on|show|select)\b.*\bfeature\s+layers?\b/.test(command)) {
    return { type: "enable-feature-layer" };
  }

  if (/\b(?:hide|disable|turn off)\b.*\bfeature\s+layers?\b/.test(command)) {
    return { type: "disable-feature-layer" };
  }

  const geologyVisibility = command.match(
    /\b(show|enable|turn on|display|hide|disable|turn off)\b.*\bgeology(?:\s+layers?)?\b/,
  );
  if (geologyVisibility) {
    return {
      type: "set-layer-visibility",
      layer: "geology",
      visible: !/^(?:hide|disable|turn off)$/.test(geologyVisibility[1]),
    };
  }

  if (
    /\b(?:details?|feature information|feature info|identify|attributes?)\b/.test(
      command,
    )
  ) {
=======
  if (/^(?:zoom in|increase zoom|zoom closer)$/.test(command)) {
    return { type: "zoom-in" };
  }

  if (/^(?:zoom out|decrease zoom|zoom farther)$/.test(command)) {
    return { type: "zoom-out" };
  }

  const pipelineMatch = command.match(
    /\b(?:find|show|search for)\s+(?:all\s+)?pipelines?\s+within\s+(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:km|kilometers?|kilometres?)\b(?:\s+(?:of|from|around)\s+(.+))?/,
  );
  if (pipelineMatch) {
    const distance = pipelineMatch[1];
    return {
      type: "find-pipelines-within",
      distanceKm: Number(distance) || numberWords[distance],
      location: pipelineMatch[2] ? cleanLocation(pipelineMatch[2]) : null,
    };
  }

  const basemapMatch = command.match(
    /\b(?:change|switch|set)\s+(?:the\s+)?base\s*map\s+to\s+(satellite|imagery|aerial|street|openstreetmap|osm)\b/,
  );
  if (basemapMatch) {
    return {
      type: "set-basemap",
      basemap: ["satellite", "imagery", "aerial"].includes(basemapMatch[1])
        ? "satellite"
        : "street",
    };
  }

  if (/\b(?:details?|information|info)\b/.test(command)) {
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
    return {
      type: "show-details",
      target: /\b(?:nagpur|red dot)\b/.test(command)
        ? "red-dot"
        : "selected-or-red-dot",
    };
  }

  if (
<<<<<<< HEAD
    /\b(?:basemap|base map)\b.*\bsatellite\b|\bsatellite\s+(?:basemap|base map|view)\b/.test(
      command,
    )
  ) {
    return { type: "set-basemap", basemap: "satellite" };
  }

  const searchMatch = command.match(
    /\b(?:search|find|go to|navigate to|locate|zoom to|show)\s+(?:for\s+)?(.+)$/,
  );
  if (searchMatch) {
    const query = searchMatch[1]
      .replace(/^(?:the|a|an)\s+/, "")
      .replace(/^(?:location|place)\s+/, "")
      .replace(/\s+(?:location|place)$/, "")
      .trim();
    if (
      query &&
      !/\b(?:pipeline|within|buffer|kilometers?|kilometres?|km)\b/.test(query)
    ) {
      return { type: "search-location", query };
    }
=======
    /\b(?:enable|turn on|show|select)\b.*\bfeature\s+layers?\b/.test(command)
  ) {
    return { type: "enable-feature-layer" };
  }

  if (/\b(?:hide|turn off|disable)\b.*\bfeature\s+layers?\b/.test(command)) {
    return {
      type: "set-layer-visibility",
      layer: "feature",
      visible: false,
    };
  }

  const layerVisibilityMatch = command.match(
    /^(show|display|turn on|enable|hide|turn off|disable)\s+(?:the\s+)?(.+?)(?:\s+layer)?$/,
  );
  if (layerVisibilityMatch) {
    const layer = cleanLocation(layerVisibilityMatch[2]).replace(
      /\s+layer$/,
      "",
    );
    if (layer) {
      return {
        type: "set-layer-visibility",
        layer,
        visible: ["show", "display", "turn on", "enable"].includes(
          layerVisibilityMatch[1],
        ),
      };
    }
  }

  if (/^zoom to nagpur$/.test(command)) {
    return { type: "zoom-to-nagpur" };
  }

  const searchMatch = command.match(
    /\b(?:search|find|go to|navigate to|locate|zoom to|zoom into)\s+(?:for\s+)?(.+)$/,
  );
  if (searchMatch) {
    const query = cleanLocation(searchMatch[1]);
    if (query) return { type: "search-location", query };
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
  }

  return { type: "unknown" };
}
