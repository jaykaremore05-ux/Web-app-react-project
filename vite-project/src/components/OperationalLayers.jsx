import { useMapStore } from "../store/mapStore.js";

<<<<<<< HEAD
const OperationalLayers = ({ serviceLoading, serviceError }) => {
=======
const OperationalLayers = ({
  serviceLoading,
  serviceError,
  geologyLayerError,
}) => {
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
  const isExpanded = useMapStore((state) => state.operationalLayersOpen);
  const setOperationalLayersOpen = useMapStore(
    (state) => state.setOperationalLayersOpen,
  );
  const showFeatureLayer = useMapStore((state) => state.showFeatureLayer);
<<<<<<< HEAD
  const setShowFeatureLayer = useMapStore((state) => state.setShowFeatureLayer);
  const featureLayerAvailable = useMapStore((state) => state.featureLayerAvailable);
=======
  const setShowFeatureLayer = useMapStore(
    (state) => state.setShowFeatureLayer,
  );
  const featureLayerAvailable = useMapStore(
    (state) => state.featureLayerAvailable,
  );
  const showGeologyLayer = useMapStore((state) => state.showGeologyLayer);
  const setShowGeologyLayer = useMapStore((state) => state.setShowGeologyLayer);
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b

  return (
    <section
      aria-label="Operational layers"
      style={{
        position: "absolute",
        top: 16,
        right: 16,
        zIndex: 1000,
        minWidth: 190,
        maxWidth: 300,
        borderRadius: 6,
        background: "rgba(255, 255, 255, 0.95)",
        boxShadow: "0 1px 5px rgba(0, 0, 0, 0.3)",
        color: "#222",
        font: "14px system-ui, sans-serif",
      }}
    >
      <button
        type="button"
        aria-expanded={isExpanded}
        aria-controls="operational-layer-options"
        onClick={() => setOperationalLayersOpen(!isExpanded)}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          padding: 12,
          border: 0,
          borderRadius: 6,
          background: "transparent",
          color: "inherit",
          font: "inherit",
          fontWeight: 600,
          textAlign: "left",
          cursor: "pointer",
        }}
      >
        Operational Layers
        <span aria-hidden="true">{isExpanded ? "−" : "+"}</span>
      </button>
      {isExpanded && (
        <div
          id="operational-layer-options"
          style={{
            display: "grid",
            gap: 8,
            padding: "0 12px 12px",
          }}
        >
          {serviceLoading && <span role="status">Loading FeatureServer layer…</span>}
          {serviceError && (
            <span role="alert" style={{ color: "#b42318" }}>
              {serviceError}
            </span>
          )}
          {geologyLayerError && (
            <span role="alert" style={{ color: "#b42318" }}>
              {geologyLayerError}
            </span>
          )}
          <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input
              type="checkbox"
              checked={showFeatureLayer}
              disabled={!featureLayerAvailable}
              onChange={(event) => setShowFeatureLayer(event.target.checked)}
            />
            Feature Layer
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input
              type="checkbox"
              checked={showGeologyLayer}
              onChange={(event) =>
                setShowGeologyLayer(event.target.checked)
              }
            />
            Geology Layer
          </label>
        </div>
      )}
    </section>
  );
};

export default OperationalLayers;
