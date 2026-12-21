export function parseMapVoiceCommand(transcript) {
  const command = String(transcript ?? "")
    .toLowerCase()
    .replace(/[.,!?]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (/\bzoom in\b/.test(command)) return { type: "zoom-in" };
  if (/\bzoom out\b/.test(command)) return { type: "zoom-out" };

  if (
    /\b(?:open|show|display|view|select|choose)\b.*\boper(?:ational|ation|anal|nal|al)\s+layers?\b/.test(
      command,
    ) ||
    /^(?:the\s+)?oper(?:ational|ation|anal|nal|al)\s+layers?$/.test(command)
  ) {
    return { type: "open-layers" };
  }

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
    return {
      type: "show-details",
      target: /\b(?:nagpur|red dot)\b/.test(command)
        ? "red-dot"
        : "selected-or-red-dot",
    };
  }

  if (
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
  }

  return { type: "unknown" };
}
                                                                                          