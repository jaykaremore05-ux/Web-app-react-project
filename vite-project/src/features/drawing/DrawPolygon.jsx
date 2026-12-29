import { useEffect, useRef, useState } from "react";
import * as turf from "@turf/turf";
import Draw from "ol/interaction/Draw";
import GeoJSON from "ol/format/GeoJSON";
import VectorLayer from "ol/layer/Vector";
import VectorSource from "ol/source/Vector";
import { useMapStore } from "../../store/mapStore";

function DrawPolygon() {
  const map = useMapStore((state) => state.map);
  const [drawing, setDrawing] = useState(false);
  const [area, setArea] = useState(null);
  const sourceRef = useRef(null);

  useEffect(() => {
    if (!map) return undefined;

    const source = new VectorSource();
    const layer = new VectorLayer({ source });
    layer.set("title", "Drawn polygons");
    sourceRef.current = source;
    map.addLayer(layer);

    return () => {
      map.removeLayer(layer);
      sourceRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    const source = sourceRef.current;
    if (!map || !drawing || !source) return undefined;

    const draw = new Draw({ source, type: "Polygon" });
    const handleDrawEnd = (event) => {
      const feature = new GeoJSON().writeFeatureObject(event.feature, {
        featureProjection: map.getView().getProjection(),
        dataProjection: "EPSG:4326",
      });
      setArea(turf.area(feature));
    };

    draw.on("drawend", handleDrawEnd);
    map.addInteraction(draw);

    return () => {
      map.removeInteraction(draw);
      draw.un("drawend", handleDrawEnd);
    };
  }, [map, drawing]);

  const formattedArea =
    area === null
      ? null
      : new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(
          area / 1_000_000,
        );

  return (
    <div
      style={{
        position: "fixed",
        top: "var(--map-draw-top, 136px)",
        left: 16,
        zIndex: 1000,
        display: "grid",
        gap: 8,
      }}
    >
      <button
        type="button"
        aria-pressed={drawing}
        disabled={!map}
        onClick={() => setDrawing((active) => !active)}
      >
        {drawing ? "Stop drawing" : "Draw polygon"}
      </button>
      {formattedArea !== null && <output>Polygon area: {formattedArea} km²</output>}
    </div>
  );
}

export default DrawPolygon;
