import axios from "axios";

export async function searchMapLocation(query) {
  const normalizedQuery = query.trim();
  if (!normalizedQuery) {
    throw new Error("Say or enter a place name to search.");
  }

  const response = await axios.get(
    "https://nominatim.openstreetmap.org/search",
    {
      params: {
        q: normalizedQuery,
        format: "json",
        limit: 1,
      },
    },
  );

  if (!Array.isArray(response.data) || response.data.length === 0) {
    throw new Error(`No map location was found for "${normalizedQuery}".`);
  }

  return response.data[0];
}
