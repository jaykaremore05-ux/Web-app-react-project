const STATUS_FIELD_PATTERN = /status|state|progress|complete|condition/i;
const INCOMPLETE_PATTERN = /\b(incomplete|pending|not completed|not complete|in progress|ongoing)\b/i;
const COMPLETE_PATTERN = /\b(completed|complete|finished|done)\b/i;
const INCOMPLETE_VALUES = new Set([
  "incomplete",
  "pending",
  "not completed",
  "not complete",
  "in progress",
  "ongoing",
]);
const COMPLETE_VALUES = new Set(["completed", "complete", "finished", "done"]);

function getProperties(feature) {
  const properties = feature.getProperties();
  delete properties.geometry;
  return properties;
}

function normalizeValue(value) {
  return String(value ?? "").trim().toLowerCase();
}

export function getFeatureSchema(features) {
  const fields = new Map();
  features.forEach((feature) => {
    Object.entries(getProperties(feature)).forEach(([name, value]) => {
      if (!fields.has(name)) fields.set(name, new Set());
      if (
        (typeof value === "string" || typeof value === "number" ||
          typeof value === "boolean") &&
        String(value).trim()
      ) {
        fields.get(name).add(String(value).trim());
      }
    });
  });

  return Array.from(fields, ([name, values]) => ({
    name,
    values: Array.from(values).slice(0, 40),
  }));
}

export function interpretQuestionLocally(question, schema) {
  const prompt = String(question ?? "").trim();
  if (!prompt) return { action: "unknown" };

  const report = /\b(report|export|download|csv)\b/i.test(prompt);
  const filter = /\b(show|find|filter|highlight|list|display|where|which)\b/i.test(prompt);
  const action = report ? "report" : filter ? "filter" : "count";

  const requestedStatus = INCOMPLETE_PATTERN.test(prompt)
    ? "incomplete"
    : COMPLETE_PATTERN.test(prompt)
      ? "complete"
      : null;

  if (requestedStatus) {
    const statusFields = schema.filter((field) => STATUS_FIELD_PATTERN.test(field.name));
    for (const field of statusFields) {
      const value = field.values.find((candidate) => {
        const normalized = normalizeValue(candidate);
        return requestedStatus === "incomplete"
          ? INCOMPLETE_VALUES.has(normalized)
          : COMPLETE_VALUES.has(normalized);
      });
      if (value !== undefined) return { action, field: field.name, value };
    }
    return { action: "unknown" };
  }

  if (/\b(how many|count|total|number of)\b/i.test(prompt)) {
    return { action: "count" };
  }

  return { action: "unknown" };
}

export function selectFeatures(features, field, value) {
  const expectedValue = normalizeValue(value);
  return features.filter(
    (feature) => normalizeValue(feature.get(field)) === expectedValue,
  );
}

export function createFeatureCsv(features) {
  const schema = getFeatureSchema(features);
  const columns = schema.map((field) => field.name);
  const escapeCell = (value) => {
    let text = String(value ?? "");
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const rows = features.map((feature) => {
    const properties = getProperties(feature);
    return columns.map((column) => escapeCell(properties[column])).join(",");
  });
  return [columns.map(escapeCell).join(","), ...rows].join("\r\n");
}
