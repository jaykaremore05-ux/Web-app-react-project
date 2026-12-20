import { useEffect, useRef, useState } from "react";
import {
  LuGrip,
  LuHand,
  LuLayers,
  LuMove,
  LuPause,
  LuPlay,
  LuZoomIn,
} from "react-icons/lu";
import { initializeHandLandmarker } from "../../services/mediapipeService";
import {
  getPinchZoomDelta,
  smoothPinchGap,
} from "../../services/handZoomGestureService.js";
import { useMapStore } from "../../store/mapStore";
import VoiceMapCommands from "../map/VoiceMapCommands.jsx";
import "./MapGestureControls.css";

const distance = (first, second) => Math.hypot(first.x - second.x, first.y - second.y);

function isOpenPalm(landmarks) {
  const wrist = landmarks[0];
  const fingerJoints = [
    [8, 6],
    [12, 10],
    [16, 14],
    [20, 18],
  ];

  return fingerJoints.every(
    ([tipIndex, jointIndex]) =>
      distance(wrist, landmarks[tipIndex]) >
      distance(wrist, landmarks[jointIndex]) * 1.12,
  );
}

function getLayerPanelGesture(landmarks) {
  const wrist = landmarks[0];
  const palmSize = distance(wrist, landmarks[9]);
  if (palmSize === 0 || distance(landmarks[4], landmarks[8]) / palmSize < 0.58) {
    return null;
  }

  const extended = [
    [8, 6],
    [12, 10],
    [16, 14],
    [20, 18],
  ].map(
    ([tipIndex, jointIndex]) =>
      distance(wrist, landmarks[tipIndex]) >
      distance(wrist, landmarks[jointIndex]) * 1.12,
  );

  if (extended[0] && extended[1] && !extended[2] && !extended[3]) {
    return "two-finger";
  }
  if (extended[0] && !extended[1] && !extended[2] && !extended[3]) {
    return "one-finger";
  }

  return null;
}

function getPalmCenter(landmarks) {
  const palmPoints = [landmarks[0], landmarks[5], landmarks[9], landmarks[17]];
  return palmPoints.reduce(
    (center, point) => ({
      x: center.x + point.x / palmPoints.length,
      y: center.y + point.y / palmPoints.length,
    }),
    { x: 0, y: 0 },
  );
}

function drawHandLandmarks(canvas, video, hands) {
  if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
  if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;

  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#39f5c5";

  hands.forEach((hand) => {
    hand.forEach(({ x, y }) => {
      context.beginPath();
      context.arc(x * canvas.width, y * canvas.height, 4, 0, Math.PI * 2);
      context.fill();
    });
  });
}

function clampZoom(view, zoom) {
  const minZoom = view.getMinZoom() ?? 0;
  const maxZoom = view.getMaxZoom() ?? 24;
  return Math.max(minZoom, Math.min(maxZoom, zoom));
}

export default function MapGestureControls({ onVoiceCommand }) {
  const map = useMapStore((state) => state.map);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const panelRef = useRef(null);
  const dragRef = useRef(null);
  const previousPalmRef = useRef(null);
  const previousPinchGapRef = useRef(null);
  const widestPinchGapRef = useRef(null);
  const smoothedPinchGapRef = useRef(null);
  const pinchActiveRef = useRef(false);
  const layerPanelGestureRef = useRef({
    gesture: null,
    startedAt: 0,
    triggered: false,
  });
  const controlsEnabledRef = useRef(true);
  const [controlsEnabled, setControlsEnabled] = useState(true);
  const [status, setStatus] = useState("Starting hand controls...");
  const [panelPosition, setPanelPosition] = useState(null);

  const clampPanelPosition = (x, y, width, height) => ({
    x: Math.max(0, Math.min(x, window.innerWidth - width)),
    y: Math.max(0, Math.min(y, window.innerHeight - height)),
  });

  const handleDragStart = (event) => {
    if (event.button !== 0 || !panelRef.current) return;

    const bounds = panelRef.current.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      offsetX: event.clientX - bounds.left,
      offsetY: event.clientY - bounds.top,
    };
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setPanelPosition({ x: bounds.left, y: bounds.top });
  };

  const handleDragMove = (event) => {
    const drag = dragRef.current;
    const panel = panelRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !panel) return;

    const { width, height } = panel.getBoundingClientRect();
    setPanelPosition(
      clampPanelPosition(
        event.clientX - drag.offsetX,
        event.clientY - drag.offsetY,
        width,
        height,
      ),
    );
  };

  const handleDragEnd = (event) => {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
    }
  };

  const handleDragKeys = (event) => {
    const movement = event.shiftKey ? 32 : 12;
    const offsets = {
      ArrowLeft: [-movement, 0],
      ArrowRight: [movement, 0],
      ArrowUp: [0, -movement],
      ArrowDown: [0, movement],
    };
    const offset = offsets[event.key];
    const panel = panelRef.current;
    if (!offset || !panel) return;

    event.preventDefault();
    const bounds = panel.getBoundingClientRect();
    setPanelPosition((position) =>
      clampPanelPosition(
        (position?.x ?? bounds.left) + offset[0],
        (position?.y ?? bounds.top) + offset[1],
        bounds.width,
        bounds.height,
      ),
    );
  };

  useEffect(() => {
    if (!map) return undefined;

    let cancelled = false;
    let animationId;
    let stream;
    let previousVideoTime = -1;

    const updateStatus = (nextStatus) => {
      setStatus((current) => (current === nextStatus ? current : nextStatus));
    };

    const startControls = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Camera access requires HTTPS or localhost.");
        }

        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        const handLandmarker = await initializeHandLandmarker();
        if (cancelled) return;

        const processFrame = () => {
          if (cancelled) return;
          animationId = requestAnimationFrame(processFrame);

          try {
            const currentVideo = videoRef.current;
            const canvas = canvasRef.current;
            if (
              !currentVideo ||
              !canvas ||
              currentVideo.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
              currentVideo.currentTime === previousVideoTime
            ) {
              return;
            }

            previousVideoTime = currentVideo.currentTime;
            if (!controlsEnabledRef.current) {
              const context = canvas.getContext("2d");
              context.clearRect(0, 0, canvas.width, canvas.height);
              updateStatus("Camera controls paused.");
              previousPalmRef.current = null;
              previousPinchGapRef.current = null;
              widestPinchGapRef.current = null;
              smoothedPinchGapRef.current = null;
              pinchActiveRef.current = false;
              layerPanelGestureRef.current = {
                gesture: null,
                startedAt: 0,
                triggered: false,
              };
              return;
            }

            const timestamp = performance.now();
            const handResult = handLandmarker.detectForVideo(currentVideo, timestamp);
            const hands = handResult.landmarks;
            drawHandLandmarks(canvas, currentVideo, hands);

            const view = map.getView();
            const mapSize = map.getSize();
            const resolution = view.getResolution();
            const hand = hands[0];
            let handGestureActive = false;
            const layerPanelGesture = hand ? getLayerPanelGesture(hand) : null;

            if (layerPanelGesture) {
              const gestureState = layerPanelGestureRef.current;
              if (gestureState.gesture !== layerPanelGesture) {
                gestureState.gesture = layerPanelGesture;
                gestureState.startedAt = timestamp;
                gestureState.triggered = false;
              }

              previousPalmRef.current = null;
              previousPinchGapRef.current = null;
              widestPinchGapRef.current = null;
              smoothedPinchGapRef.current = null;
              pinchActiveRef.current = false;
              handGestureActive = true;

              if (timestamp - gestureState.startedAt >= 600) {
                if (!gestureState.triggered) {
                  gestureState.triggered = true;
                  if (layerPanelGesture === "two-finger") {
                    useMapStore.getState().setOperationalLayersOpen(true);
                    updateStatus(
                      "Operational Layers opened. Hold one finger to enable Feature Layer.",
                    );
                  } else {
                    const layerState = useMapStore.getState();
                    if (!layerState.operationalLayersOpen) {
                      updateStatus(
                        "Hold two fingers first to open Operational Layers.",
                      );
                    } else if (!layerState.featureLayerAvailable) {
                      updateStatus(
                        "Feature Layer is not ready. Check its service status in Operational Layers.",
                      );
                    } else {
                      layerState.setShowFeatureLayer(true);
                      updateStatus("Feature Layer selected and enabled.");
                    }
                  }
                }
              } else {
                updateStatus(
                  layerPanelGesture === "two-finger"
                    ? "Hold two fingers to open Operational Layers."
                    : "Hold one finger to select Feature Layer.",
                );
              }
            } else {
              layerPanelGestureRef.current = {
                gesture: null,
                startedAt: 0,
                triggered: false,
              };
            }

            if (!layerPanelGesture && hand && mapSize && resolution) {
              if (isOpenPalm(hand)) {
                const palmCenter = getPalmCenter(hand);
                if (previousPalmRef.current) {
                  const deltaX =
                    (palmCenter.x - previousPalmRef.current.x) * mapSize[0];
                  const deltaY =
                    (palmCenter.y - previousPalmRef.current.y) * mapSize[1];
                  const center = view.getCenter();

                  if (center) {
                    view.setCenter([
                      center[0] - deltaX * resolution,
                      center[1] + deltaY * resolution,
                    ]);
                  }
                }
                previousPalmRef.current = palmCenter;
                previousPinchGapRef.current = null;
                widestPinchGapRef.current = null;
                smoothedPinchGapRef.current = null;
                pinchActiveRef.current = false;
                handGestureActive = true;
                updateStatus("Open palm: move your hand to pan the map.");
              } else {
                previousPalmRef.current = null;
                const palmSize = distance(hand[0], hand[9]);
                const pinchGap =
                  palmSize === 0 ? Infinity : distance(hand[4], hand[8]) / palmSize;

                if (pinchActiveRef.current || pinchGap < 0.58) {
                  if (!pinchActiveRef.current) {
                    pinchActiveRef.current = true;
                    smoothedPinchGapRef.current = pinchGap;
                    previousPinchGapRef.current = pinchGap;
                    widestPinchGapRef.current = pinchGap;
                  }

                  const smoothedGap = smoothPinchGap(
                    smoothedPinchGapRef.current,
                    pinchGap,
                  );
                  smoothedPinchGapRef.current = smoothedGap;

                  if (previousPinchGapRef.current !== null) {
                    const widestGap = Math.max(
                      widestPinchGapRef.current ?? smoothedGap,
                      smoothedGap,
                    );
                    const zoomDelta = getPinchZoomDelta(
                      previousPinchGapRef.current,
                      smoothedGap,
                      widestGap,
                    );
                    if (Math.abs(zoomDelta) > 0.005) {
                      view.setZoom(clampZoom(view, view.getZoom() + zoomDelta));
                    }
                  }

                  widestPinchGapRef.current = Math.max(
                    widestPinchGapRef.current ?? smoothedGap,
                    smoothedGap,
                  );
                  previousPinchGapRef.current = smoothedGap;
                  if (smoothedGap <= 0.58) {
                    widestPinchGapRef.current = smoothedGap;
                  }
                  handGestureActive = true;
                  updateStatus(
                    "Spread to zoom in. After a full spread, pinch to zoom out; partial closing resets without zooming out.",
                  );
                } else {
                  previousPinchGapRef.current = null;
                  widestPinchGapRef.current = null;
                  smoothedPinchGapRef.current = null;
                  pinchActiveRef.current = false;
                }
              }
            } else if (!hand || !layerPanelGesture) {
              previousPalmRef.current = null;
              previousPinchGapRef.current = null;
              widestPinchGapRef.current = null;
              smoothedPinchGapRef.current = null;
              pinchActiveRef.current = false;
            }

            if (!hand) {
              updateStatus("Show your hand for camera controls.");
            } else if (!handGestureActive) {
              updateStatus("Open palm to pan; pinch and spread to zoom.");
            }
          } catch (processingError) {
            cancelAnimationFrame(animationId);
            stream?.getTracks().forEach((track) => track.stop());
            if (videoRef.current) videoRef.current.srcObject = null;
            updateStatus(
              processingError instanceof Error
                ? processingError.message
                : "Camera gesture processing failed.",
            );
          }
        };

        processFrame();
      } catch (cameraError) {
        if (!cancelled) {
          stream?.getTracks().forEach((track) => track.stop());
          if (videoRef.current) videoRef.current.srcObject = null;
          updateStatus(
            cameraError instanceof Error
              ? cameraError.message
              : "Could not start camera gesture controls.",
          );
        }
      }
    };

    startControls();

    return () => {
      cancelled = true;
      cancelAnimationFrame(animationId);
      stream?.getTracks().forEach((track) => track.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [map]);

  const toggleControls = () => {
    const nextEnabled = !controlsEnabled;
    controlsEnabledRef.current = nextEnabled;
    setControlsEnabled(nextEnabled);
    setStatus(nextEnabled ? "Hand controls active." : "Hand controls paused.");
  };

  return (
    <aside
      ref={panelRef}
      className="map-gesture-panel"
      aria-label="Hand gesture map controls"
      style={
        panelPosition
          ? {
              left: `${panelPosition.x}px`,
              top: `${panelPosition.y}px`,
              right: "auto",
              bottom: "auto",
            }
          : undefined
      }
    >
      <header className="map-gesture-panel-header">
        <div className="map-gesture-heading">
          <span className="map-gesture-heading-icon" aria-hidden="true">
            <LuHand />
          </span>
          <div>
            <strong>Hand gestures</strong>
            <small>Map controls</small>
          </div>
        </div>
        <span className={`map-gesture-enabled${controlsEnabled ? " is-active" : ""}`}>
          <span aria-hidden="true" />
          {controlsEnabled ? "Active" : "Paused"}
        </span>
        <button
          className="map-gesture-drag-handle"
          type="button"
          aria-label="Move camera controls panel"
          aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
          title="Drag to move; use arrow keys to reposition"
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          onKeyDown={handleDragKeys}
        >
          <LuGrip aria-hidden="true" />
        </button>
      </header>
      <div className="map-gesture-main">
        <div
          className="map-gesture-preview"
          role="group"
          aria-label="Live hand-tracking camera preview"
        >
          <span className="map-gesture-preview-label">
            <span aria-hidden="true" />
            Live camera
          </span>
          <video ref={videoRef} autoPlay muted playsInline />
          <canvas ref={canvasRef} aria-hidden="true" />
          <span className="map-gesture-preview-caption">Hand tracking</span>
        </div>
        <div className="map-gesture-guide">
          <div className="map-gesture-tip">
            <span className="map-gesture-tip-icon" aria-hidden="true">
              <LuMove />
            </span>
            <span>
              <strong>Pan map</strong>
              <small>Open your palm and move your hand.</small>
            </span>
          </div>
          <div className="map-gesture-tip">
            <span className="map-gesture-tip-icon" aria-hidden="true">
              <LuZoomIn />
            </span>
            <span>
              <strong>Zoom map</strong>
              <small>Spread to zoom in; fully spread, then pinch to zoom out.</small>
            </span>
          </div>
          <div className="map-gesture-tip">
            <span className="map-gesture-tip-icon" aria-hidden="true">
              <LuLayers />
            </span>
            <span>
              <strong>Map layers</strong>
              <small>Hold 2 fingers for layers; 1 finger for Feature Layer.</small>
            </span>
          </div>
        </div>
      </div>
      <footer className="map-gesture-footer">
        <div className="map-gesture-status">
          <span
            className={`map-gesture-status-icon${controlsEnabled ? " is-active" : ""}`}
            aria-hidden="true"
          />
          <p role="status" aria-live="polite">
            {status}
          </p>
        </div>
        <div className="map-gesture-actions">
          <VoiceMapCommands onCommand={onVoiceCommand} />
          <button
            className="map-gesture-toggle"
            type="button"
            aria-pressed={!controlsEnabled}
            onClick={toggleControls}
          >
            {controlsEnabled ? (
              <LuPause aria-hidden="true" />
            ) : (
              <LuPlay aria-hidden="true" />
            )}
            {controlsEnabled ? "Pause" : "Resume"}
          </button>
        </div>
      </footer>
    </aside>
  );
}
