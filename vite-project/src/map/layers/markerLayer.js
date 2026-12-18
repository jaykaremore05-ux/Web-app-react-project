import Feature from "ol/Feature";
import Point from "ol/geom/Point";

import VectorSource from "ol/source/Vector";
import VectorLayer from "ol/layer/Vector";

import { Style, Circle, Fill, Stroke } from "ol/style";

import { fromLonLat } from "ol/proj";

const marker = new Feature({
  name: "Nagpur",
  category: "Survey reference point",
  description: "Demo location marker",
<<<<<<< HEAD
  geometry: new Point(fromLonLat([79.0882, 21.1458])),
=======
  geometry: new Point(
    fromLonLat([79.0882, 21.1458])
  ),
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
});

marker.setStyle(
  new Style({
    image: new Circle({
      radius: 8,

      fill: new Fill({
        color: "red",
      }),

      stroke: new Stroke({
        color: "white",
        width: 2,
      }),
    }),
  }),
);

const markerLayer = new VectorLayer({
  source: new VectorSource({
    features: [marker],
  }),
});

markerLayer.set("title", "Nagpur marker");

export default markerLayer;
