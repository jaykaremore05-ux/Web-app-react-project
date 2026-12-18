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
  setOperationalLayersOpen: (operationalLayersOpen) =>
    set({ operationalLayersOpen }),
  setShowFeatureLayer: (showFeatureLayer) => set({ showFeatureLayer }),
  setFeatureLayerAvailable: (featureLayerAvailable) =>
    set({ featureLayerAvailable }),
  setShowGeologyLayer: (showGeologyLayer) => set({ showGeologyLayer }),
}));