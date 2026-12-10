
import axios from "axios";

export const getLayers = async (serviceUrl) => {
  const normalizedUrl = serviceUrl.trim().replace(/\/+$/, "");
  if (!normalizedUrl) {
    throw new Error("The FeatureServer URL is not configured.");
  }

  const response = await axios.get(normalizedUrl, {
    params: { f: "pjson" },
    timeout: 15000,
  });
  if (response.data?.error) {
    throw new Error(
      response.data.error.message ?? "The FeatureServer returned an error.",
    );
  }

  if (!Array.isArray(response.data?.layers)) {
    throw new Error(
      "The URL did not return ArcGIS FeatureServer layer metadata.",
    );
  }

  const layers = response.data.layers.filter(
    (layer) =>
      (typeof layer.id === "number" || /^\d+$/.test(String(layer.id))) &&
      typeof layer.name === "string" &&
      layer.name.trim(),
  );

  if (layers.length === 0) {
    throw new Error("No published layers were found in this FeatureServer.");
  }

  return layers;
};