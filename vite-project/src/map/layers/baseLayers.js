import TileLayer from "ol/layer/Tile";
import OSM from "ol/source/OSM";
import XYZ from "ol/source/XYZ";

export const osmLayer = new TileLayer({
  source: new OSM(),
});

osmLayer.set("title", "OpenStreetMap");

export const satelliteLayer = new TileLayer({
  source: new XYZ({
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attributions:
      "Imagery © Esri, Maxar, Earthstar Geographics, and the GIS User Community",
  }),
  visible: false,
});

satelliteLayer.set("title", "Satellite Imagery");