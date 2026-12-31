import { useEffect, useRef, useState } from "react";
import {
  LuChevronDown,
  LuChevronUp,
  LuHand,
  LuLayers,
  LuMove,
  LuPause,
  LuPlay,
  LuZoomIn,
} from "react-icons/lu";
import {
  initializeHandLandmarker,
  initializeMediaPipe,
} from "../../services/mediapipeService";
import {
  createEyeBlinkState,
  detectTripleBlink,
  getEyeAspectRatios,
} from "../../services/eyeBlinkService.js";
import {
  IDLE_SLEEP_MS,
  createActivationState,
  getFistProgress,
  isFist,
  pickActiveHand,
  updateActivation,
} from "../../services/gestureActivationService.js";
import {
  createSGestureState,
  detectSGesture,
  isDrawingMotion,
  resetSGesture,
} from "../../services/sGestureService.js";
import { useMapStore } from "../../store/mapStore";
import VoiceMapCommands from "../map/VoiceMapCommands.jsx";
import "./MapGestureControls.css";

const distance = (first, second) => Math.hypot(first.x - second.x, first.y - second.y);

const ZOOM_IN_ENTER_RATIO = 0.82;
const ZOOM_IN_EXIT_RATIO = 0.72;
const ZOOM_OUT_ENTER_RATIO = 0.38;
const ZOOM_OUT_EXIT_RATIO = 0.48;
const ZOOM_STEP = 0.5;
const ZOOM_INTERVAL_MS = 250;
const ZOOM_ANIMATION_MS = 200;
const ZOOM_RATIO_SMOOTHING = 0.35;
const THUMB_EXTENDED_RATIO = 1.08;

function isThumbExtended(landmarks) {
  const wrist = landmarks[0];
  return (
    distance(wrist, landmarks[4]) >
    distance(wrist, landmarks[3]) * THUMB_EXTENDED_RATIO
  );
}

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
      distance(wrist, landmarks[jointIndex]) * 1.3,
  );

  if (extended[0] && extended[1] && !extended[2] && !extended[3]) {
    return "two-finger";
  }
  if (
    extended[0] &&
    !extended[1] &&
    !extended[2] &&
    !extended[3] &&
    !isThumbExtended(landmarks)
  ) {
    return "one-finger";
  }

  return null;
}

function isZoomPose(landmarks) {
  const wrist = landmarks[0];
  return isThumbExtended(landmarks) && [
    [12, 10],
    [16, 14],
    [20, 18],
  ].every(
    ([tipIndex, jointIndex]) =>
      distance(wrist, landmarks[tipIndex]) <=
      distance(wrist, landmarks[jointIndex]) * 1.3,
  );
}

function resetZoomState(state) {
  state.poseActive = false;
  state.armed = false;
  state.zoomState = "NEUTRAL";
  state.smoothedRatio = null;
  state.lastStepAt = 0;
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

function clampZoom(view, zoom, map) {
  const visibleBaseLayer = map?.getLayers().getArray().find((layer) =>
    layer.getVisible?.() && layer.getSource?.()?.getTileGrid?.(),
  );
  const source = visibleBaseLayer?.getSource?.();
  const minZoom = Math.max(view.getMinZoom() ?? 0, source?.getMinZoom?.() ?? 0);
  const maxZoom = Math.min(view.getMaxZoom() ?? 28, source?.getMaxZoom?.() ?? 28);
  return Math.max(minZoom, Math.min(maxZoom, zoom));
}

export default function MapGestureControls({ onVoiceCommand, onTakeScreenshot }) {
  const map = useMapStore((state) => state.map);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const panelRef = useRef(null);
  const dragRef = useRef(null);
  const previousPalmRef = useRef(null);
  const zoomGestureRef = useRef({
    poseActive: false,
    armed: false,
    zoomState: "NEUTRAL",
    smoothedRatio: null,
    lastStepAt: 0,
  });
  const layerPanelGestureRef = useRef({
    gesture: null,
    startedAt: 0,
    triggered: false,
  });
  const controlsEnabledRef = useRef(true);
  const blinkCaptureEnabledRef = useRef(true);
  const eyeBlinkStateRef = useRef(createEyeBlinkState());
  const sGestureStateRef = useRef(createSGestureState());
  const activationRef = useRef(createActivationState());
  const [controlsEnabled, setControlsEnabled] = useState(true);
  const [blinkCaptureEnabled, setBlinkCaptureEnabled] = useState(true);
  const [blinkStatus, setBlinkStatus] = useState(
    "Screenshot gestures are on: blink 3 times or draw an S with your index finger.",
  );
  const [status, setStatus] = useState("Starting hand controls...");
  const [panelPosition, setPanelPosition] = useState(null);
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(() =>
    window.matchMedia("(max-width: 768px)").matches,
  );

  useEffect(() => {
    const mobileQuery = window.matchMedia("(max-width: 768px)");
    const handleViewportChange = (event) => {
      setIsPanelCollapsed(event.matches);
      setPanelPosition(null);
    };

    mobileQuery.addEventListener("change", handleViewportChange);
    return () => mobileQuery.removeEventListener("change", handleViewportChange);
  }, []);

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
    let previousFaceDetectionTime = 0;
    let faceLandmarker = null;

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

        void initializeMediaPipe()
          .then((landmarker) => {
            if (cancelled) return;
            faceLandmarker = landmarker;
            setBlinkStatus("Blink 3 times or draw an S with your index finger to take a screenshot.");
          })
          .catch((error) => {
            if (!cancelled) {
              setBlinkStatus(
                error instanceof Error
                  ? `Eye detection unavailable: ${error.message}`
                  : "Eye detection could not start.",
              );
            }
          });

        const handLandmarker = await initializeHandLandmarker();
        if (cancelled) return;

        const captureScreenshot = (reason) => {
          setBlinkStatus(`${reason} detected. Saving the map screenshot…`);
          Promise.resolve()
            .then(() => onTakeScreenshot())
            .then(() => setBlinkStatus(`${reason} screenshot saved as a PNG.`))
            .catch((error) =>
              setBlinkStatus(
                error instanceof Error
                  ? `Screenshot failed: ${error.message}`
                  : `Could not save the ${reason.toLowerCase()} screenshot.`,
              ),
            );
        };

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
              resetZoomState(zoomGestureRef.current);
              layerPanelGestureRef.current = {
                gesture: null,
                startedAt: 0,
                triggered: false,
              };
              eyeBlinkStateRef.current = createEyeBlinkState();
              resetSGesture(sGestureStateRef.current);
              activationRef.current = createActivationState();
              return;
            }

            const timestamp = performance.now();
            if (
              faceLandmarker &&
              blinkCaptureEnabledRef.current &&
              timestamp - previousFaceDetectionTime >= 80
            ) {
              previousFaceDetectionTime = timestamp;
              try {
                const faceResult = faceLandmarker.detectForVideo(
                  currentVideo,
                  timestamp,
                );
                const faceLandmarks = faceResult.faceLandmarks?.[0];
                if (!blinkCaptureEnabledRef.current) {
                  eyeBlinkStateRef.current = createEyeBlinkState();
                } else if (
                  detectTripleBlink(
                    eyeBlinkStateRef.current,
                    getEyeAspectRatios(
                      faceLandmarks,
                      currentVideo.videoWidth,
                      currentVideo.videoHeight,
                    ),
                    timestamp,
                  )
                ) {
                  captureScreenshot("Triple blink");
                }
              } catch (error) {
                faceLandmarker = null;
                setBlinkStatus(
                  error instanceof Error
                    ? `Eye detection stopped: ${error.message}`
                    : "Eye detection stopped unexpectedly.",
                );
              }
            }
            const handResult = handLandmarker.detectForVideo(currentVideo, timestamp);
            const hands = handResult.landmarks;
            drawHandLandmarks(canvas, currentVideo, hands);

            const view = map.getView();
            const mapSize = map.getSize();
            const resolution = view.getResolution();
            const aspect = currentVideo.videoWidth / (currentVideo.videoHeight || 1);
            // Only the biggest (closest) hand counts; small far-away hands are ignored.
            const trackedHand = pickActiveHand(hands, aspect);
            const activation = activationRef.current;
            const wasAwake = activation.awake;
            const activationEvent = updateActivation(
              activation,
              {
                fist: Boolean(trackedHand && isFist(trackedHand)),
                activity: Boolean(
                  trackedHand &&
                    (isOpenPalm(trackedHand) ||
                      isZoomPose(trackedHand) ||
                      getLayerPanelGesture(trackedHand)),
                ),
              },
              timestamp,
            );
            if (wasAwake && !activation.awake) {
              // Going to sleep: drop any half-finished gesture.
              previousPalmRef.current = null;
              resetZoomState(zoomGestureRef.current);
              resetSGesture(sGestureStateRef.current);
              layerPanelGestureRef.current = {
                gesture: null,
                startedAt: 0,
                triggered: false,
              };
            }
            if (activationEvent === "wake") {
              updateStatus("Gestures awake. Hold a fist for 1 second to put them to sleep.");
            } else if (activationEvent === "sleep") {
              updateStatus("Gestures asleep. Hold a fist for 1 second to wake them.");
            } else if (activationEvent === "timeout") {
              updateStatus(
                `Gestures went to sleep after ${IDLE_SLEEP_MS / 1000} seconds. Hold a fist to wake them.`,
              );
            }

            const fistProgress = getFistProgress(activation, timestamp);
            const hand =
              activation.awake && !(trackedHand && isFist(trackedHand))
                ? trackedHand
                : null;
            let handGestureActive = false;
            const layerPanelGesture = hand ? getLayerPanelGesture(hand) : null;

            // Draw an S with the index finger to take a screenshot.
            const sGestureState = sGestureStateRef.current;
            const fingertip =
              blinkCaptureEnabledRef.current && layerPanelGesture === "one-finger"
                ? hand[8]
                : null;
            if (
              detectSGesture(
                sGestureState,
                fingertip,
                timestamp,
                currentVideo.videoWidth / (currentVideo.videoHeight || 1),
              )
            ) {
              captureScreenshot("S gesture");
            }

            if (layerPanelGesture) {
              const gestureState = layerPanelGestureRef.current;
              if (gestureState.gesture !== layerPanelGesture) {
                gestureState.gesture = layerPanelGesture;
                gestureState.startedAt = timestamp;
                gestureState.triggered = false;
              }

              previousPalmRef.current = null;
              resetZoomState(zoomGestureRef.current);
              handGestureActive = true;

              if (
                layerPanelGesture === "one-finger" &&
                isDrawingMotion(sGestureState, timestamp)
              ) {
                // Moving fingertip = drawing, not holding: restart the hold timer.
                gestureState.startedAt = timestamp;
              }

              const holdDuration = layerPanelGesture === "two-finger" ? 600 : 1000;
              if (timestamp - gestureState.startedAt >= holdDuration) {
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
                resetZoomState(zoomGestureRef.current);
                handGestureActive = true;
                updateStatus("Open palm: move your hand to pan the map.");
              } else {
                previousPalmRef.current = null;
                const zoomGesture = zoomGestureRef.current;
                if (isZoomPose(hand)) {
                  const palmSize = distance(hand[0], hand[9]);
                  const ratio = palmSize === 0
                    ? null
                    : distance(hand[4], hand[8]) / palmSize;

                  if (!zoomGesture.poseActive) {
                    resetZoomState(zoomGesture);
                    zoomGesture.poseActive = true;
                  }

                  if (ratio !== null) {
                    zoomGesture.smoothedRatio =
                      zoomGesture.smoothedRatio === null
                        ? ratio
                        : zoomGesture.smoothedRatio +
                          (ratio - zoomGesture.smoothedRatio) * ZOOM_RATIO_SMOOTHING;

                    const smoothedRatio = zoomGesture.smoothedRatio;
                    if (zoomGesture.zoomState === "ZOOM_IN") {
                      if (smoothedRatio <= ZOOM_IN_EXIT_RATIO) {
                        zoomGesture.zoomState = "NEUTRAL";
                      }
                    } else if (zoomGesture.zoomState === "ZOOM_OUT") {
                      if (smoothedRatio >= ZOOM_OUT_EXIT_RATIO) {
                        zoomGesture.zoomState = "NEUTRAL";
                      }
                    } else if (smoothedRatio >= ZOOM_IN_ENTER_RATIO) {
                      zoomGesture.zoomState = "ZOOM_IN";
                    } else if (smoothedRatio <= ZOOM_OUT_ENTER_RATIO) {
                      zoomGesture.zoomState = "ZOOM_OUT";
                    } else {
                      zoomGesture.armed = true;
                    }

                    if (
                      zoomGesture.armed &&
                      zoomGesture.zoomState !== "NEUTRAL" &&
                      timestamp - zoomGesture.lastStepAt >= ZOOM_INTERVAL_MS
                    ) {
                      const direction = zoomGesture.zoomState === "ZOOM_IN" ? 1 : -1;
                      const targetZoom = clampZoom(
                        view,
                        view.getZoom() + direction * ZOOM_STEP,
                        map,
                      );
                      if (targetZoom !== view.getZoom()) {
                        view.animate({ zoom: targetZoom, duration: ZOOM_ANIMATION_MS });
                      }
                      zoomGesture.lastStepAt = timestamp;
                    }
                  }
                  handGestureActive = true;
                  updateStatus(
                    !zoomGesture.armed
                      ? "Hold the zoom pose at neutral once to arm zoom."
                      : zoomGesture.zoomState === "ZOOM_IN"
                        ? "ZOOM_IN: spread and hold to zoom in."
                        : zoomGesture.zoomState === "ZOOM_OUT"
                          ? "ZOOM_OUT: pinch and hold to zoom out."
                          : "NEUTRAL: spread and hold to zoom in, pinch and hold to zoom out.",
                  );
                } else {
                  resetZoomState(zoomGesture);
                }
              }
            } else if (!hand || !layerPanelGesture) {
              previousPalmRef.current = null;
              resetZoomState(zoomGestureRef.current);
            }

            if (!activation.awake) {
              if (fistProgress > 0) {
                updateStatus(
                  `Hold the fist… ${Math.round(fistProgress * 100)}%`,
                );
              } else if (!activationEvent) {
                updateStatus(
                  hands.length > 0 && !trackedHand
                    ? "Gestures asleep. Move your hand closer to the camera, then hold a fist to wake."
                    : "Gestures asleep. Hold a fist for 1 second to wake them.",
                );
              }
            } else if (!hand) {
              if (!activationEvent) {
                updateStatus(
                  hands.length > 0 && !trackedHand
                    ? "Move your hand closer to the camera."
                    : "Show your hand for camera controls.",
                );
              }
            } else if (!handGestureActive) {
              updateStatus("Open palm to pan; spread and hold to zoom in, pinch and hold to zoom out.");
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
  }, [map, onTakeScreenshot]);

  const toggleControls = () => {
    const nextEnabled = !controlsEnabled;
    controlsEnabledRef.current = nextEnabled;
    setControlsEnabled(nextEnabled);
    setStatus(nextEnabled ? "Hand controls active." : "Hand controls paused.");
  };

  const toggleBlinkCapture = () => {
    const nextEnabled = !blinkCaptureEnabled;
    blinkCaptureEnabledRef.current = nextEnabled;
    setBlinkCaptureEnabled(nextEnabled);
    eyeBlinkStateRef.current = createEyeBlinkState();
    resetSGesture(sGestureStateRef.current);
    setBlinkStatus(
      nextEnabled
        ? "Screenshot gestures are on: blink 3 times or draw an S with your index finger."
        : "Screenshot gestures are off.",
    );
  };

  return (
    <aside
      ref={panelRef}
      className={`map-gesture-panel${isPanelCollapsed ? " is-collapsed" : ""}`}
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
          <button
            className="map-gesture-heading-icon map-gesture-drag-handle"
            type="button"
            aria-label="Move hand gesture panel"
            aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
            title="Drag to move; use arrow keys to reposition"
            onPointerDown={handleDragStart}
            onPointerMove={handleDragMove}
            onPointerUp={handleDragEnd}
            onPointerCancel={handleDragEnd}
            onKeyDown={handleDragKeys}
          >
            <LuHand aria-hidden="true" />
          </button>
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
          className="map-gesture-collapse-toggle"
          type="button"
          aria-expanded={!isPanelCollapsed}
          aria-label={`${isPanelCollapsed ? "Expand" : "Collapse"} hand gesture controls`}
          onClick={() => {
            setIsPanelCollapsed(!isPanelCollapsed);
            setPanelPosition(null);
          }}
        >
          {isPanelCollapsed ? (
            <LuChevronUp aria-hidden="true" />
          ) : (
            <LuChevronDown aria-hidden="true" />
          )}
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
              ✊
            </span>
            <span>
              <strong>Wake / sleep</strong>
              <small>
                Hold a fist for 1 second to wake or sleep gestures. They also sleep
                after {IDLE_SLEEP_MS / 1000} seconds of no use.
              </small>
            </span>
          </div>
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
              <small>Spread and hold to zoom in, pinch and hold to zoom out.</small>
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
          <div className="map-gesture-tip">
            <span className="map-gesture-tip-icon" aria-hidden="true">
              👁
            </span>
            <span>
              <strong>Screenshot</strong>
              <small>{blinkStatus}</small>
              <button
                className="map-gesture-blink-toggle"
                type="button"
                aria-pressed={blinkCaptureEnabled}
                onClick={toggleBlinkCapture}
              >
                Triple-blink / S {blinkCaptureEnabled ? "on" : "off"}
              </button>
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
