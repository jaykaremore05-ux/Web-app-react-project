import { createFeatureLayer } from "./featureLayer.js";

export const createOperationalLayers = (serviceUrl, serviceLayers) =>
  serviceLayers.map(({ id, name }) => ({
    id: String(id),
    title: name,
    layer: createFeatureLayer(serviceUrl, id, name),
  }));
