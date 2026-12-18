import { useEffect, useRef, useState } from "react";
import {
  initializeHandLandmarker,
  initializeMediaPipe,
} from "../../services/mediapipeService";
import { useMapStore } from "../../store/mapStore";
import VoiceMapCommands from "../map/VoiceMapCommands.jsx";
import "./MapGestureControls.css";

const distance = (first, second) =>
  Math.hypot(first.x - second.x, first.y - second.y);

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
      distance(wrist, landmarks[jointIndex]) * 1.12
  );
}

function getLayerPanelGesture(landmarks) {
  const wrist = landmarks[0];
  const palmSize = distance(wrist, landmarks[9]);
  if (
    palmSize === 0 ||
    distance(landmarks[4], landmarks[8]) / palmSize < 0.58
  ) {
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
      distance(wrist, landmarks[jointIndex]) * 1.12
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
    { x: 0, y: 0 }
  );
}

function getEyeGaze(landmarks, irisIndex, cornerA, cornerB, upper, lower) {
  const iris = landmarks[irisIndex];
  const firstCorner = landmarks[cornerA];
  const secondCorner = landmarks[cornerB];
  const eyeHeight = Math.abs(landmarks[lower].y - landmarks[upper].y);
  const eyeWidth = Math.abs(firstCorner.x - secondCorner.x);

  if (eyeHeight === 0 || eyeWidth === 0) return null;

  return {
    x:
      (iris.x - Math.min(firstCorner.x, secondCorner.x)) /
      eyeWidth,
    y:
      (iris.y - (landmarks[upper].y + landmarks[lower].y) / 2) /
      eyeHeight,
  };
}

function getGaze(landmarks) {
  const leftEye = getEyeGaze(landmarks, 468, 33, 133, 159, 145);
  const rightEye = getEyeGaze(landmarks, 473, 362, 263, 386, 374);
  if (!leftEye || !rightEye) return null;

  return {
    x: (leftEye.x + rightEye.x) / 2,
    y: (leftEye.y + rightEye.y) / 2,
  };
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
  const pinchActiveRef = useRef(false);
  const gazeBaselineRef = useRef(null);
  const layerPanelGestureRef = useRef({
    gesture: null,
    startedAt: 0,
    triggered: false,
  });
  const controlsEnabledRef = useRef(true);
  const [controlsEnabled, setControlsEnabled] = useState(true);
  const [status, setStatus] = useState("Starting camera controls...");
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
        height
      )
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
        bounds.height
      )
    );
  };

  useEffect(() => {
    if (!map) return undefined;

    let cancelled = false;
    let animationId;
    let stream;
    let previousVideoTime = -1;
    let previousTimestamp = 0;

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

        const [faceLandmarker, handLandmarker] = await Promise.all([
          initializeMediaPipe(),
          initializeHandLandmarker(),
        ]);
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
              pinchActiveRef.current = false;
              gazeBaselineRef.current = null;
              layerPanelGestureRef.current = {
                gesture: null,
                startedAt: 0,
                triggered: false,
              };
              previousTimestamp = 0;
              return;
            }

            const timestamp = performance.now();
            const elapsedSeconds = previousTimestamp
              ? Math.min((timestamp - previousTimestamp) / 1000, 0.05)
              : 0;
            previousTimestamp = timestamp;
            const faceResult = faceLandmarker.detectForVideo(
              currentVideo,
              timestamp
            );
            const handResult = handLandmarker.detectForVideo(
              currentVideo,
              timestamp
            );
            const face = faceResult.faceLandmarks[0];
            const hands = handResult.landmarks;
            drawHandLandmarks(canvas, currentVideo, hands);

            const view = map.getView();
            const mapSize = map.getSize();
            const resolution = view.getResolution();
            const hand = hands[0];
            let handGestureActive = false;
            const layerPanelGesture = hand
              ? getLayerPanelGesture(hand)
              : null;

            if (layerPanelGesture) {
              const gestureState = layerPanelGestureRef.current;
              if (gestureState.gesture !== layerPanelGesture) {
                gestureState.gesture = layerPanelGesture;
                gestureState.startedAt = timestamp;
                gestureState.triggered = false;
              }

              previousPalmRef.current = null;
              previousPinchGapRef.current = null;
              pinchActiveRef.current = false;
              handGestureActive = true;

              if (timestamp - gestureState.startedAt >= 600) {
                if (!gestureState.triggered) {
                  gestureState.triggered = true;
                  if (layerPanelGesture === "two-finger") {
                    useMapStore.getState().setOperationalLayersOpen(true);
                    updateStatus(
                      "Operational Layers opened. Hold one finger to enable Feature Layer."
                    );
                  } else {
                    const layerState = useMapStore.getState();
                    if (!layerState.operationalLayersOpen) {
                      updateStatus(
                        "Hold two fingers first to open Operational Layers."
                      );
                    } else if (!layerState.featureLayerAvailable) {
                      updateStatus(
                        "Feature Layer is not ready. Check its service status in Operational Layers."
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
                    : "Hold one finger to select Feature Layer."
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
                pinchActiveRef.current = false;
                handGestureActive = true;
                updateStatus("Open palm: move your hand to pan the map.");
              } else {
                previousPalmRef.current = null;
                const palmSize = distance(hand[0], hand[9]);
                const pinchGap =
                  palmSize === 0
                    ? Infinity
                    : distance(hand[4], hand[8]) / palmSize;

                if (
                  pinchActiveRef.current
                    ? pinchGap < 1.05
                    : pinchGap < 0.58
                ) {
                  if (previousPinchGapRef.current !== null) {
                    const zoomDelta =
                      (pinchGap - previousPinchGapRef.current) * 4;
                    if (Math.abs(zoomDelta) > 0.005) {
                      view.setZoom(
                        clampZoom(view, view.getZoom() + zoomDelta)
                      );
                    }
                  }
                  pinchActiveRef.current = true;
                  previousPinchGapRef.current = pinchGap;
                  handGestureActive = true;
                  updateStatus(
                    "Pinch together to zoom out, spread to zoom in; open palm to pan."
                  );
                } else {
                  previousPinchGapRef.current = null;
                  pinchActiveRef.current = false;
                }
              }
            } else if (!hand || !layerPanelGesture) {
              previousPalmRef.current = null;
              previousPinchGapRef.current = null;
              pinchActiveRef.current = false;
            }

            if (!face) {
              gazeBaselineRef.current = null;
              if (!handGestureActive) {
                updateStatus(
                  "No face detected. Show your face for eye controls."
                );
              }
              return;
            }

            const gaze = getGaze(face);
            if (!gaze) return;
            if (!gazeBaselineRef.current) {
              gazeBaselineRef.current = gaze;
              if (!handGestureActive) {
                updateStatus(
                  "Eyes centered. Look left/right to pan, up/down to zoom."
                );
              }
              return;
            }

            if (handGestureActive) {
              gazeBaselineRef.current = gaze;
              return;
            }

            const gazeDeltaX = gaze.x - gazeBaselineRef.current.x;
            const gazeDeltaY = gaze.y - gazeBaselineRef.current.y;
            const center = view.getCenter();
            const currentResolution = view.getResolution();
            if (center && currentResolution && elapsedSeconds > 0) {
              const horizontalStrength = Math.max(
                -1,
                Math.min(1, (gazeDeltaX - Math.sign(gazeDeltaX) * 0.12) / 0.2)
              );
              if (Math.abs(gazeDeltaX) > 0.12) {
                const pixelsPerSecond = horizontalStrength * 220;
                view.setCenter([
                  center[0] +
                    pixelsPerSecond * currentResolution * elapsedSeconds,
                  center[1],
                ]);
              }

              if (Math.abs(gazeDeltaY) > 0.12) {
                const verticalStrength = Math.max(
                  -1,
                  Math.min(
                    1,
                    (gazeDeltaY - Math.sign(gazeDeltaY) * 0.12) / 0.2
                  )
                );
                view.setZoom(
                  clampZoom(
                    view,
                    view.getZoom() - verticalStrength * 2 * elapsedSeconds
                  )
                );
              }
            }

            updateStatus(
              "Gaze: look left/right to pan, up to zoom in, down to zoom out."
            );
          } catch (processingError) {
            cancelAnimationFrame(animationId);
            stream?.getTracks().forEach((track) => track.stop());
            if (videoRef.current) videoRef.current.srcObject = null;
            updateStatus(
              processingError instanceof Error
                ? processingError.message
                : "Camera gesture processing failed."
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
              : "Could not start camera gesture controls."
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
    setStatus(
      nextEnabled ? "Camera controls active." : "Camera controls paused."
    );
  };

  return (
    <aside
      ref={panelRef}
      className="map-gesture-panel"
      aria-label="Camera map controls"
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
        <strong>Hands + eyes map control</strong>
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
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="5" cy="3" r="1" />
            <circle cx="11" cy="3" r="1" />
            <circle cx="5" cy="8" r="1" />
            <circle cx="11" cy="8" r="1" />
            <circle cx="5" cy="13" r="1" />
            <circle cx="11" cy="13" r="1" />
          </svg>
        </button>
      </header>
      <div className="map-gesture-preview">
        <video ref={videoRef} autoPlay muted playsInline />
        <canvas ref={canvasRef} aria-hidden="true" />
      </div>
      <div className="map-gesture-details">
        <p role="status" aria-live="polite">
          {status}
        </p>
        <small>
          2 fingers (0.6s): open layers · 1 finger (0.6s): enable Feature Layer.
        </small>
        <small>
          Palm pans · Pinch/spread zooms · Gaze moves the map.
        </small>
        <VoiceMapCommands onCommand={onVoiceCommand} />
        <button type="button" onClick={toggleControls}>
          {controlsEnabled ? "Pause controls" : "Resume controls"}
        </button>
      </div>
    </aside>
  );
}
