import { useCallback, useEffect, useRef, useState } from "react";
import { unByKey } from "ol/Observable";
import Legend from "../components/map/Legend.jsx";
import OperationalLayers from "../components/OperationalLayers.jsx";
import MapHeader from "../components/MapHeader.jsx";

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
import ScaleLine from "ol/control/ScaleLine.js";
import { defaults as defaultControls } from "ol/control/defaults.js";
import { fromLonLat, toLonLat } from "ol/proj";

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

const DEFAULT_MAP_CENTER = [82.80761, 25.44695];

const OpenLayersMap = ({ onVoiceCommandReady, employee, onEndSession, children }) => {
  const mapContainerRef = useRef(null);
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
  const [mapCoordinate, setMapCoordinate] = useState(DEFAULT_MAP_CENTER);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState("");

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

      controls: defaultControls({ zoom: false }).extend([
        new ScaleLine({
          units: "metric",
          bar: true,
          text: true,
          minWidth: 100,
        }),
      ]),

      view: new View({
        center: fromLonLat(DEFAULT_MAP_CENTER),
        zoom: 11,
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

    const updateMapCoordinate = () => {
      const center = map.getView().getCenter();
      if (!center) return;
      setMapCoordinate(toLonLat(center));
    };

    updateMapCoordinate();
    const moveKey = map.on("moveend", updateMapCoordinate);
    return () => unByKey(moveKey);
  }, [map]);

  useEffect(() => {
    const updateFullscreenState = () => {
      setIsFullscreen(document.fullscreenElement === mapContainerRef.current);
    };

    document.addEventListener("fullscreenchange", updateFullscreenState);
    return () =>
      document.removeEventListener("fullscreenchange", updateFullscreenState);
  }, []);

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

  const handleFullscreen = async () => {
    setFullscreenError("");
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }

      const container = mapContainerRef.current;
      if (!container?.requestFullscreen) {
        throw new Error("Fullscreen is not supported by this browser.");
      }
      await container.requestFullscreen();
    } catch (error) {
      setFullscreenError(
        error instanceof Error ? error.message : "Could not change fullscreen mode.",
      );
    }
  };

  return (
    <div className="portal-map-root" ref={mapContainerRef}>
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
      <MapHeader
        employee={employee}
        onSearch={handleSearch}
        onEndSession={onEndSession}
      />
      <div className="portal-map-navigation" aria-label="Map navigation">
        <button
          type="button"
          onClick={() => {
            const view = map?.getView();
            if (view) {
              view.animate({
                zoom: (view.getZoom() ?? 0) + 1,
                duration: 250,
              });
            }
          }}
          disabled={!map}
          aria-label="Zoom in"
          title="Zoom in"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => {
            const view = map?.getView();
            if (view) {
              view.animate({
                zoom: (view.getZoom() ?? 0) - 1,
                duration: 250,
              });
            }
          }}
          disabled={!map}
          aria-label="Zoom out"
          title="Zoom out"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => {
            map?.getView().animate({
              center: fromLonLat(DEFAULT_MAP_CENTER),
              zoom: 11,
              duration: 350,
            });
          }}
          disabled={!map}
          aria-label="Return to Varanasi"
          title="Return to Varanasi"
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="7.5" />
            <circle cx="12" cy="12" r="2.5" />
            <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
          </svg>
        </button>
        <button
          type="button"
          onClick={handleFullscreen}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            {isFullscreen ? (
              <path d="M8 3v5H3m13-5v5h5M3 16h5v5m8 0v-5h5" />
            ) : (
              <path d="M3 9V3h6m6 0h6v6M21 15v6h-6m-6 0H3v-6" />
            )}
          </svg>
        </button>
      </div>
      {fullscreenError && (
        <div className="portal-map-error" role="alert">
          {fullscreenError}
        </div>
      )}
      <OperationalLayers
        serviceLoading={featureLayerLoading}
        serviceError={featureLayerError}
        geologyLayerError={geologyLayerError}
      />
      {children}
      <Legend />
      <footer className="portal-map-footer">
        <span className="portal-map-coordinate">
          {mapCoordinate[1].toFixed(5)}° lat, {mapCoordinate[0].toFixed(5)}° lon
        </span>
        <span className="portal-footer-credit">Developed by Jay Karemore | 12791</span>
      </footer>
    </div>
  );
};

export default OpenLayersMap;
