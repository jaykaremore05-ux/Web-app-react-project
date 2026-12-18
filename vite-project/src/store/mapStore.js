import { create } from "zustand";

export const useMapStore = create((set) => ({
  map: null,
  operationalLayers: [],
  serviceLoading: false,
  serviceError: null,
  operationalLayersOpen: false,
  showFeatureLayer: false,
  featureLayerAvailable: false,
  showGeologyLayer: false,

  setMap: (map) => set({ map }),
  setOperationalLayers: (operationalLayers) => set({ operationalLayers }),
  setServiceLoading: (serviceLoading) => set({ serviceLoading }),
  setServiceError: (serviceError) => set({ serviceError }),
  setOperationalLayersOpen: (operationalLayersOpen) => set({ operationalLayersOpen }),
  setShowFeatureLayer: (showFeatureLayer) => set({ showFeatureLayer }),
<<<<<<< HEAD
  setFeatureLayerAvailable: (featureLayerAvailable) => set({ featureLayerAvailable }),
}));
=======
  setFeatureLayerAvailable: (featureLayerAvailable) =>
    set({ featureLayerAvailable }),
  setShowGeologyLayer: (showGeologyLayer) => set({ showGeologyLayer }),
}));
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
