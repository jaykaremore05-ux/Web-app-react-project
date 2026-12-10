import { useEffect, useState } from "react";
import { unByKey } from "ol/Observable";
import { useMapStore } from "../../store/mapStore.js";

function LayerList() {
  const operationalLayers = useMapStore((state) => state.operationalLayers);
  const serviceLoading = useMapStore((state) => state.serviceLoading);
  const serviceError = useMapStore((state) => state.serviceError);
  const [visibility, setVisibility] = useState({});

  useEffect(() => {
    setVisibility(
      Object.fromEntries(
        operationalLayers.map(({ id, layer }) => [id, layer.getVisible()]),
      ),
    );

    const listeners = operationalLayers.map(({ id, layer }) =>
      layer.on("change:visible", () => {
        setVisibility((current) => ({
          ...current,
          [id]: layer.getVisible(),
        }));
      }),
    );

    return () => listeners.forEach(unByKey);
  }, [operationalLayers]);

  return (
    <section
      aria-label="Operational layers"
      style={{
        position: "absolute",
        top: 16,
        right: 16,
        zIndex: 1000,
        display: "grid",
        gap: 6,
        maxWidth: 300,
        padding: 12,
        borderRadius: 6,
        background: "rgba(255, 255, 255, 0.95)",
        boxShadow: "0 1px 5px rgba(0, 0, 0, 0.3)",
        color: "#222",
        font: "14px system-ui, sans-serif",
      }}
    >
      <strong>Operational layers</strong>
      {serviceLoading && <span role="status">Loading FeatureServer layers…</span>}
      {serviceError && (
        <span role="alert" style={{ color: "#b42318" }}>
          {serviceError}
        </span>
      )}
      {operationalLayers.map((item) => (
        <label key={item.id}>
          <input
            type="checkbox"
            checked={visibility[item.id] ?? item.layer.getVisible()}
            onChange={(event) => item.layer.setVisible(event.target.checked)}
          />{" "}
          {item.title}
        </label>
      ))}
    </section>
  );
}

export default LayerList;
