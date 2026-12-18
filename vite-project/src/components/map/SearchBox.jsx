import { useState } from "react";
import { searchMapLocation } from "../../services/locationSearchService.js";

const SearchBox = ({ onSearch }) => {
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  const searchLocation = async () => {
    try {
      setError("");
      const location = await searchMapLocation(text);
      onSearch(location);
    } catch (searchError) {
      setError(
        searchError instanceof Error
          ? searchError.message
          : "Could not search for that location.",
      );
    }
  };

  return (
    <div
      style={{
        position: "absolute",
        top: 10,
        left: 10,
        zIndex: 999,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 6,
      }}
    >
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Search location"
        aria-label="Search a map location"
        onKeyDown={(event) => {
          if (event.key === "Enter") searchLocation();
        }}
      />

      <button type="button" onClick={searchLocation}>
        Search
      </button>
      {error && (
        <span
          role="alert"
          style={{ flexBasis: "100%", color: "#b42318", fontSize: 12 }}
        >
          {error}
        </span>
      )}
    </div>
  );
};

export default SearchBox;
