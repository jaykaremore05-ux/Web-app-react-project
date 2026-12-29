import { useState } from "react";
import { searchMapLocation } from "../../services/locationSearchService.js";

const SearchBox = ({ onSearch }) => {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [isSearching, setIsSearching] = useState(false);

  const searchLocation = async (event) => {
    event.preventDefault();
    try {
      setError("");
      setIsSearching(true);
      const location = await searchMapLocation(text);
      onSearch(location);
    } catch (searchError) {
      setError(
        searchError instanceof Error
          ? searchError.message
          : "Could not search for that location.",
      );
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <form className="portal-search" role="search" onSubmit={searchLocation}>
      <svg
        className="portal-search-icon"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="10.8" cy="10.8" r="6.3" />
        <path d="m15.4 15.4 4.2 4.2" />
      </svg>
      <input
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Search location"
        aria-label="Search a map location"
        autoComplete="off"
      />
      <button type="submit" disabled={isSearching} aria-label="Search location">
        {isSearching ? (
          <span aria-hidden="true">…</span>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m9 18 6-6-6-6" />
          </svg>
        )}
      </button>
      {error && (
        <span className="portal-search-error" role="alert">
          {error}
        </span>
      )}
    </form>
  );
};

export default SearchBox;
