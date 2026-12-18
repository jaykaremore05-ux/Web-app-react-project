import axios from "axios";

export async function searchMapLocation(query) {
  const normalizedQuery = query.trim();
  if (!normalizedQuery) {
    throw new Error("Say or enter a place name to search.");
  }

<<<<<<< HEAD
  const response = await axios.get("https://nominatim.openstreetmap.org/search", {
    params: {
      q: normalizedQuery,
      format: "json",
      limit: 1,
    },
  });
=======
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
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b

  if (!Array.isArray(response.data) || response.data.length === 0) {
    throw new Error(`No map location was found for "${normalizedQuery}".`);
  }

  return response.data[0];
}
