import VectorLayer from "ol/layer/Vector";
import VectorSource from "ol/source/Vector";
import GeoJSON from "ol/format/GeoJSON";
import CircleStyle from "ol/style/Circle";
import Fill from "ol/style/Fill";
import Stroke from "ol/style/Stroke";
import Style from "ol/style/Style";

export const featureLayerStyle = new Style({
  image: new CircleStyle({
    radius: 8,
    fill: new Fill({ color: "red" }),
    stroke: new Stroke({ color: "white", width: 2 }),
  }),
  fill: new Fill({ color: "rgba(255, 0, 0, 0.2)" }),
  stroke: new Stroke({ color: "red", width: 2 }),
});

export const createFeatureLayer = (
  serviceUrl,
  layerId,
  layerName,
  style,
) => {
  const query = new URLSearchParams({
    where: "1=1",
    outFields: "*",
    returnGeometry: "true",
    outSR: "4326",
    f: "geojson",
  });

  const layer = new VectorLayer({
    properties: {
      title: layerName,
      name: layerName,
      serviceLayerId: layerId,
    },

    source: new VectorSource({
      format: new GeoJSON(),
      url: `${serviceUrl.replace(/\/+$/, "")}/${layerId}/query?${query}`,
    }),

    style,
    visible: true,
  });

  return layer;
};