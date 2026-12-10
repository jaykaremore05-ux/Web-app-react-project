import TileLayer from "ol/layer/Tile";
import OSM from "ol/source/OSM";

export const osmLayer = new TileLayer({
  source: new OSM(),
});

osmLayer.set("title", "OpenStreetMap");

osmLayer.set("title", "OpenStreetMap");