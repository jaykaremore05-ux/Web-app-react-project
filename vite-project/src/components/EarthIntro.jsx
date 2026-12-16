import "./EarthIntro.css";

export default function EarthIntro({ onEnter }) {
  return (
    <button
      className="earth-intro"
      type="button"
      onClick={onEnter}
      aria-label="Continue to surveyor verification"
    >
      <span className="earth-intro-backdrop" aria-hidden="true">
        <img src="/earth-horizon-night.jpg" alt="" />
      </span>
      <span className="earth-globe-journey" aria-hidden="true">
        <span className="earth-globe">
          <span className="earth-globe-texture" />
        </span>
      </span>
      <img
        className="earth-intro-image"
        src="/earth-horizon-night.jpg"
        alt="Earth's curved horizon and city lights beneath a starry sky"
      />
    </button>
  );
}
