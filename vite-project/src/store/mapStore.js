import { create } from "zustand";

export const useMapStore = create((set) => ({
  map: null,
  operationalLayers: [],
  serviceLoading: false,
  serviceError: null,

  setMap: (map) => set({ map }),
  setOperationalLayers: (operationalLayers) => set({ operationalLayers }),
  setServiceLoading: (serviceLoading) => set({ serviceLoading }),
  setServiceError: (serviceError) => set({ serviceError }),
}));