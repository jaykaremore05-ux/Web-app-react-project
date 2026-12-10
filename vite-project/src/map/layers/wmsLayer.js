import TileLayer from "ol/layer/Tile";
import TileWMS from "ol/source/TileWMS";

const wmsLayer = new TileLayer({
  source: new TileWMS({
    url: "https://ahocevar.com/geoserver/wms",
    params: {
      LAYERS: "topp:states",
      TILED: true,
    },
  }),
});

wmsLayer.set("title", "WMS sample (US states)");

export default wmsLayer;
