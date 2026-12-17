import { useCallback, useEffect, useRef, useState } from "react";
import { unByKey } from "ol/Observable";
import SearchBox from "../components/map/SearchBox.jsx";
import Legend from "../components/map/Legend.jsx";
import OperationalLayers from "../components/OperationalLayers.jsx";

import { osmLayer } from "./layers/baseLayers.js";
import markerLayer from "./layers/markerLayer.js";
import {
  createFeatureLayer,
  featureLayerStyle,
} from "./layers/featureLayer.js";

import { useMapStore } from "../store/mapStore.js";
import { getLayers } from "../services/featureService.js";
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

const OpenLayersMap = () => {
  const mapRef = useRef(null);
  const popupRef = useRef(null);
  const popupTitleRef = useRef(null);
  const popupContentRef = useRef(null);
  const popupOverlayRef = useRef(null);

  const map = useMapStore((state) => state.map);
  const setMap = useMapStore((state) => state.setMap);
  const showFeatureLayer = useMapStore((state) => state.showFeatureLayer);
  const setShowFeatureLayer = useMapStore(
    (state) => state.setShowFeatureLayer,
  );
  const setFeatureLayerAvailable = useMapStore(
    (state) => state.setFeatureLayerAvailable,
  );
  const [featureLayer, setFeatureLayer] = useState(null);
  const [featureLayerLoading, setFeatureLayerLoading] = useState(false);
  const [featureLayerError, setFeatureLayerError] = useState(null);

  const closePopup = useCallback(() => {
    popupOverlayRef.current?.setPosition(undefined);
  }, []);

  useEffect(() => {
    const mapInstance = new Map({
      target: mapRef.current,

      layers: [
        osmLayer,
        markerLayer,
      ],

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

    const clickKey = mapInstance.on("singleclick", (event) => {
      let found = false;

      mapInstance.forEachFeatureAtPixel(event.pixel, (feature, layer) => {
        found = true;
        popupTitleRef.current.textContent =
          layer?.get("title") ?? "Feature details";
        const popupContent = popupContentRef.current;
        popupContent.replaceChildren();

        Object.entries(feature.getProperties()).forEach(([key, value]) => {
          if (key === "geometry") return;

          const row = document.createElement("div");
          const label = document.createElement("b");
          label.textContent = `${key}: `;

          const valueElement = document.createElement("span");
          valueElement.textContent = String(value);

          row.append(label, valueElement);
          popupContent.append(row);
        });

        popupOverlay.setPosition(event.coordinate);
        return true;
      });

      if (!found) popupOverlay.setPosition(undefined);
    });

    setMap(mapInstance);

    return () => {
      unByKey(clickKey);
      mapInstance.removeOverlay(popupOverlay);
      popupOverlayRef.current = null;
      mapInstance.setTarget(null);
      setMap(null);
    };
  }, [setMap]);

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
              setFeatureLayerError(
                "The Feature Layer service returned no features.",
              );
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

      if (
        !Number.isFinite(longitude) ||
        !Number.isFinite(latitude)
      ) {
        return;
      }

      map?.getView().animate({
        center: fromLonLat([
          longitude,
          latitude,
        ]),
        zoom: 14,
        duration: 500,
      });
    },
    [map]
  );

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
      />
      <Legend />
    </div>
  );
};

export default OpenLayersMap;