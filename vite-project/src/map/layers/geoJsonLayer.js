import VectorLayer from "ol/layer/Vector";
import VectorSource from "ol/source/Vector";
import EsriJSON from "ol/format/EsriJSON";
import CircleStyle from "ol/style/Circle";
import Fill from "ol/style/Fill";
import Stroke from "ol/style/Stroke";
import Style from "ol/style/Style";

const geologyStyle = new Style({
  image: new CircleStyle({
    radius: 8,
    fill: new Fill({
      color: "red",
    }),
    stroke: new Stroke({
      color: "white",
      width: 2,
    }),
  }),
  fill: new Fill({
    color: "rgba(255, 0, 0, 0.2)",
  }),
  stroke: new Stroke({
    color: "red",
    width: 2,
  }),
});

const geologyLayer = new VectorLayer({
  source: new VectorSource({
    format: new EsriJSON(),

    url:
      "https://sampleserver6.arcgisonline.com/arcgis/rest/services/Energy/Geology/FeatureServer/1/query?where=1=1&outFields=*&returnGeometry=true&f=pjson",
  }),
  style: geologyStyle,
  visible: false,
});

geologyLayer.set("title", "Geology Layer");

export default geologyLayer;