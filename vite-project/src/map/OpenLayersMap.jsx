import { useCallback, useEffect, useRef, useState } from "react";
import { unByKey } from "ol/Observable";
import SearchBox from "../components/map/SearchBox.jsx";
import Legend from "../components/map/Legend.jsx";
import OperationalLayers from "../components/OperationalLayers.jsx";

import { osmLayer, satelliteLayer } from "./layers/baseLayers.js";
import markerLayer from "./layers/markerLayer.js";
import geologyLayer from "./layers/geoJsonLayer.js";
import { createFeatureLayer, featureLayerStyle } from "./layers/featureLayer.js";

import { useMapStore } from "../store/mapStore.js";
import { getLayers } from "../services/featureService.js";
import { parseMapVoiceCommand } from "../services/mapVoiceCommandService.js";
import { searchMapLocation } from "../services/locationSearchService.js";
import MapPopup from "../components/MapPopup";
import Overlay from "ol/Overlay";

import Map from "ol/Map";
import View from "ol/View";
import { fromLonLat } from "ol/proj";

import "ol/ol.css";
import "./styles/map.css";

const fitFeatureLayer = (mapInstance, layer) => {
  const source = layer.getSource();
  if (source.getFeatures().length === 0) return;

  mapInstance.getView().fit(source.getExtent(), {
    padding: [50, 50, 50, 50],
    duration: 800,
    maxZoom: 15,
  });
};

const OpenLayersMap = ({ onVoiceCommandReady }) => {
  const mapRef = useRef(null);
  const popupRef = useRef(null);
  const popupTitleRef = useRef(null);
  const popupContentRef = useRef(null);
  const popupOverlayRef = useRef(null);
  const selectedFeatureRef = useRef(null);

  const map = useMapStore((state) => state.map);
  const setMap = useMapStore((state) => state.setMap);
  const showFeatureLayer = useMapStore((state) => state.showFeatureLayer);
  const setShowFeatureLayer = useMapStore((state) => state.setShowFeatureLayer);
  const setFeatureLayerAvailable = useMapStore(
    (state) => state.setFeatureLayerAvailable,
  );
  const showGeologyLayer = useMapStore((state) => state.showGeologyLayer);
  const [featureLayer, setFeatureLayer] = useState(null);
  const [featureLayerLoading, setFeatureLayerLoading] = useState(false);
  const [featureLayerError, setFeatureLayerError] = useState(null);
  const [geologyLayerError, setGeologyLayerError] = useState(null);

  const closePopup = useCallback(() => {
    popupOverlayRef.current?.setPosition(undefined);
  }, []);

  const showFeatureDetails = useCallback((selection) => {
    const titleElement = popupTitleRef.current;
    const contentElement = popupContentRef.current;
    const popupOverlay = popupOverlayRef.current;
    if (!titleElement || !contentElement || !popupOverlay) {
      throw new Error("Feature details are not ready yet.");
    }

    const { feature, layer, coordinate } = selection;
    titleElement.textContent = layer?.get("title") ?? "Feature details";
    contentElement.replaceChildren();

    Object.entries(feature.getProperties()).forEach(([key, value]) => {
      if (key === "geometry") return;

      const row = document.createElement("div");
      const label = document.createElement("b");
      label.textContent = `${key}: `;

      const valueElement = document.createElement("span");
      valueElement.textContent = String(value);

      row.append(label, valueElement);
      contentElement.append(row);
    });

    popupOverlay.setPosition(coordinate);
  }, []);

  useEffect(() => {
    osmLayer.setVisible(true);
    satelliteLayer.setVisible(false);
    geologyLayer.setVisible(false);

    const mapInstance = new Map({
      target: mapRef.current,

      layers: [osmLayer, satelliteLayer, geologyLayer, markerLayer],

      view: new View({
        center: [-13184156.9368, 4089752.4406],
        zoom: 12,
      }),
    });

    const popupOverlay = new Overlay({
      element: popupRef.current,
      positioning: "bottom-center",
      stopEvent: true,
      offset: [0, -15],
      autoPan: {
        animation: { duration: 250 },
        margin: 20,
      },
    });
    popupOverlayRef.current = popupOverlay;
    mapInstance.addOverlay(popupOverlay);
    osmLayer.setVisible(true);
    satelliteLayer.setVisible(false);
    geologyLayer.setVisible(useMapStore.getState().showGeologyLayer);

    const clickKey = mapInstance.on("singleclick", (event) => {
      let found = false;

      mapInstance.forEachFeatureAtPixel(event.pixel, (feature, layer) => {
        found = true;
        const selection = { feature, layer, coordinate: event.coordinate };
        selectedFeatureRef.current = selection;
        showFeatureDetails(selection);
        return true;
      });

      if (!found) {
        selectedFeatureRef.current = null;
        popupOverlay.setPosition(undefined);
      }
    });

    setMap(mapInstance);

    return () => {
      unByKey(clickKey);
      mapInstance.removeOverlay(popupOverlay);
      popupOverlayRef.current = null;
      mapInstance.setTarget(null);
      setMap(null);
    };
  }, [setMap, showFeatureDetails]);

  useEffect(() => {
    if (!map) return undefined;

    setFeatureLayerAvailable(false);
    const serviceUrl = import.meta.env.VITE_FEATURE_SERVICE_URL?.trim();
    if (!serviceUrl) {
      setFeatureLayerError(
        "Set VITE_FEATURE_SERVICE_URL in .env.local to your ArcGIS FeatureServer URL.",
      );
      return undefined;
    }

    let cancelled = false;
    let addedFeatureLayer = null;
    let sourceListenerKeys = [];

    const loadFeatureLayer = async () => {
      setFeatureLayerLoading(true);
      setFeatureLayerError(null);

      try {
        const serviceLayers = await getLayers(serviceUrl);
        if (cancelled) return;

        const firstLayer = serviceLayers[0];
        const layer = createFeatureLayer(
          serviceUrl,
          firstLayer.id,
          "Feature Layer",
          featureLayerStyle,
        );
        layer.setVisible(false);
        const source = layer.getSource();
        sourceListenerKeys = [
          source.once("featuresloadend", () => {
            if (cancelled) return;
            if (source.getFeatures().length === 0) {
              setFeatureLayerError("The Feature Layer service returned no features.");
              return;
            }

            if (layer.getVisible()) fitFeatureLayer(map, layer);
          }),
          source.on("featuresloaderror", (event) => {
            if (cancelled) return;
            console.error("Feature Layer Load Error", event);
            setFeatureLayerError(
              "Could not load Feature Layer features. Check the service URL, permissions, and CORS settings.",
            );
          }),
        ];
        map.addLayer(layer);
        addedFeatureLayer = layer;
        setFeatureLayer(layer);
        setFeatureLayerAvailable(true);
      } catch (error) {
        if (!cancelled) {
          setFeatureLayerError(
            error instanceof Error
              ? `Could not load the FeatureServer layer: ${error.message}`
              : "Could not load the FeatureServer layer.",
          );
        }
      } finally {
        if (!cancelled) setFeatureLayerLoading(false);
      }
    };

    loadFeatureLayer();

    return () => {
      cancelled = true;
      unByKey(sourceListenerKeys);
      setFeatureLayerAvailable(false);
      if (addedFeatureLayer) map.removeLayer(addedFeatureLayer);
    };
  }, [map, setFeatureLayerAvailable]);

  useEffect(() => {
    featureLayer?.setVisible(showFeatureLayer);
    if (showFeatureLayer && map && featureLayer) {
      fitFeatureLayer(map, featureLayer);
    }
  }, [featureLayer, map, showFeatureLayer]);

  const handleSearch = useCallback(
    (location) => {
      const longitude = Number(location.lon);
      const latitude = Number(location.lat);

      if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
        return;
      }

      map?.getView().animate({
        center: fromLonLat([longitude, latitude]),
        zoom: 14,
        duration: 500,
      });
    },
    [map],
  );

  const handleVoiceCommand = useCallback(
    async (transcript) => {
      if (!map) throw new Error("The map is still loading. Try again shortly.");

      const command = parseMapVoiceCommand(transcript);
      const mapStore = useMapStore.getState();

      if (command.type === "zoom-in" || command.type === "zoom-out") {
        const view = map.getView();
        const currentZoom = view.getZoom() ?? 0;
        const zoom =
          command.type === "zoom-in"
            ? Math.min(view.getMaxZoom() ?? 28, currentZoom + 1)
            : Math.max(view.getMinZoom() ?? 0, currentZoom - 1);
        view.animate({ zoom, duration: 350 });
        return command.type === "zoom-in" ? "Zooming in." : "Zooming out.";
      }

      if (command.type === "open-layers") {
        mapStore.setOperationalLayersOpen(true);
        return "Operational Layers opened.";
      }

      if (command.type === "enable-feature-layer") {
        mapStore.setOperationalLayersOpen(true);
        if (!mapStore.featureLayerAvailable) {
          throw new Error(
            "Feature Layer is not ready. Check its service status in Operational Layers.",
          );
        }
        mapStore.setShowFeatureLayer(true);
        return "Feature Layer enabled.";
      }

      if (command.type === "disable-feature-layer") {
        if (!mapStore.featureLayerAvailable) {
          throw new Error(
            "Feature Layer is not ready. Check its service status in Operational Layers.",
          );
        }
        mapStore.setShowFeatureLayer(false);
        return "Feature Layer hidden.";
      }

      if (command.type === "set-layer-visibility") {
        const layer = map.getAllLayers().find((candidate) =>
          String(candidate.get("title") ?? "")
            .toLowerCase()
            .includes(command.layer),
        );
        if (!layer) {
          throw new Error(`${command.layer} layer was not found on the map.`);
        }
        layer.setVisible(command.visible);
        return `${command.layer} layer ${command.visible ? "shown" : "hidden"}.`;
      }

      if (command.type === "set-basemap") {
        osmLayer.setVisible(false);
        satelliteLayer.setVisible(true);
        return "Satellite basemap enabled.";
      }

      if (command.type === "search-location") {
        const location = await searchMapLocation(command.query);
        handleSearch(location);
        return `Showing ${location.display_name ?? command.query} on the map.`;
      }

      if (command.type === "show-details") {
        const selected = selectedFeatureRef.current;
        const selectedIsVisible = selected && (selected.layer?.getVisible?.() ?? true);
        const markerFeature = markerLayer.getSource().getFeatures()[0];
        const useSelected = command.target !== "red-dot" && selectedIsVisible;
        const selection = useSelected
          ? selected
          : {
              feature: markerFeature,
              layer: markerLayer,
              coordinate: markerFeature?.getGeometry()?.getCoordinates(),
            };

        if (!selection?.feature || !selection.coordinate) {
          throw new Error("No map feature is available to show details for.");
        }

        if (!useSelected && map) {
          map.getView().animate({
            center: selection.coordinate,
            zoom: 14,
            duration: 500,
          });
        }

        showFeatureDetails(selection);
        return `Showing details for ${selection.layer?.get("title") ?? "the selected feature"}.`;
      }

      throw new Error(
        `I heard "${transcript}", but did not recognize that command. Try "open operational layers", "search Nagpur", or "show details".`,
      );
    },
    [handleSearch, map, showFeatureDetails],
  );

  useEffect(() => {
    onVoiceCommandReady?.(handleVoiceCommand);
    return () => onVoiceCommandReady?.(null);
  }, [handleVoiceCommand, onVoiceCommandReady]);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100vh",
      }}
    >
      <div
        ref={mapRef}
        style={{
          position: "absolute",
          inset: 0,
        }}
      />

      <MapPopup
        popupRef={popupRef}
        titleRef={popupTitleRef}
        contentRef={popupContentRef}
        onClose={closePopup}
      />
      <SearchBox onSearch={handleSearch} />
      <OperationalLayers
        serviceLoading={featureLayerLoading}
        serviceError={featureLayerError}
        geologyLayerError={geologyLayerError}
      />
      <Legend />
    </div>
  );
};

export default OpenLayersMap;
