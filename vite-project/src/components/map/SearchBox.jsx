import { useState } from "react";
import axios from "axios";

const SearchBox = ({ onSearch }) => {
  const [text, setText] = useState("");

  const searchLocation = async () => {
    const response = await axios.get(
      `https://nominatim.openstreetmap.org/search?q=${text}&format=json`
    );

    if (response.data.length > 0) {
      onSearch(response.data[0]);
    }
  };

  return (
    <div
      style={{
        position: "absolute",
        top: 10,
        left: 10,
        zIndex: 999,
      }}
    >
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Search location"
      />

      <button onClick={searchLocation}>
        Search
      </button>
    </div>
  );
};

export default SearchBox;
