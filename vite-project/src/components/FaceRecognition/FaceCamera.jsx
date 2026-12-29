import { useEffect, useRef, useState } from "react";
import {
  demoEmployee,
  verifyDemoEmployee,
} from "../../services/mockFaceVerificationService";
import { initializeMediaPipe } from "../../services/mediapipeService";
import {
  advanceFacePoseChallenge,
  classifyHeadDirection,
  createFacePoseChallenge,
} from "../../services/facePoseChallengeService.js";
import "./FaceCamera.css";

const headPosePrompts = {
  up: "Tilt your head up slightly and hold.",
  down: "Tilt your head down slightly and hold.",
  side: "Turn your head slightly to either side and hold.",
  complete: "Movement check complete.",
};

const headPoseStepNumbers = {
  up: 1,
  down: 2,
  side: 3,
};

const headPoseGuideSteps = [
  { step: "up", icon: "↑", label: "Look up" },
  { step: "down", icon: "↓", label: "Look down" },
  { step: "side", icon: "↔", label: "Turn to either side" },
];

const DETECTION_INTERVAL_MS = 1000 / 24;

const surveyGuideSteps = [
  {
    title: "Verify identity",
    marker: "NOW",
    description:
      "Look up, look down, then turn your head to either side. The demo continues as Jay after the three movements.",
  },
  {
    title: "Explore map",
    marker: "NEXT",
    description:
      "Search for a place, zoom or pan, and inspect features. With camera gestures, hold two fingers to open Operational Layers, then one finger to enable Feature Layer. An open palm pans; spread and hold to zoom in, pinch and hold to zoom out.",
  },
  {
    title: "Draw survey area",
    marker: "THEN",
    description:
      "Select Draw polygon, click each boundary corner, and double-click to finish. The measured area appears in square kilometres.",
  },
];

export default function FaceCamera({ onVerified, onBack }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [faceDetected, setFaceDetected] = useState(false);
  const [error, setError] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [faceDetectionReady, setFaceDetectionReady] = useState(false);
  const [cameraRetry, setCameraRetry] = useState(0);
  const [poseStep, setPoseStep] = useState("up");
  const [isMovementStarted, setIsMovementStarted] = useState(false);
  const [guideDemoStep, setGuideDemoStep] = useState(0);
  const [isGuideDemoComplete, setIsGuideDemoComplete] = useState(false);
  const [openGuideStep, setOpenGuideStep] = useState(0);
  const [successEmployee, setSuccessEmployee] = useState(null);
  const poseChallengeRef = useRef(createFacePoseChallenge());
  const movementStartedRef = useRef(false);
  const successContinueRef = useRef(null);
  const activePoseIndex = headPoseGuideSteps.findIndex(
    (step) => step.step === poseStep,
  );
  const completedPoseCount =
    poseStep === "complete" ? headPoseGuideSteps.length : activePoseIndex;
  const guideDemoPose = headPoseGuideSteps[guideDemoStep];
  const guideIllustrationPose = isMovementStarted
    ? poseStep === "complete"
      ? "complete"
      : poseStep
    : isGuideDemoComplete
      ? "complete"
      : guideDemoPose.step;
  const guideProgressCount = isMovementStarted
    ? completedPoseCount
    : isGuideDemoComplete
      ? headPoseGuideSteps.length
      : guideDemoStep;

  useEffect(() => {
    if (isGuideDemoComplete) return undefined;

    const timeout = setTimeout(() => {
      if (guideDemoStep === headPoseGuideSteps.length - 1) {
        setIsGuideDemoComplete(true);
      } else {
        setGuideDemoStep((step) => step + 1);
      }
    }, 650);

    return () => clearTimeout(timeout);
  }, [guideDemoStep, isGuideDemoComplete]);

  useEffect(() => {
    if (successEmployee) successContinueRef.current?.focus();
  }, [successEmployee]);

  useEffect(() => {
    let cancelled = false;
    let animationId;
    let stream;
    let lastDetectionTimestamp = 0;

    setError("");
    setCameraReady(false);
    setFaceDetectionReady(false);
    setFaceDetected(false);
    setIsMovementStarted(false);
    movementStartedRef.current = false;
    poseChallengeRef.current = createFacePoseChallenge();
    setPoseStep("up");

    const setupCamera = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Camera access requires HTTPS or localhost.");
        }

        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "user" },
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 24, max: 30 },
          },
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
        if (cancelled) return;
        setCameraReady(true);

        const faceLandmarker = await initializeMediaPipe();
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) {
          throw new Error("Could not initialize the face tracking preview.");
        }
        const context = canvas.getContext("2d");
        if (!context) {
          throw new Error("Could not initialize the face tracking preview.");
        }
        setFaceDetectionReady(true);

        const detect = (frameTimestamp) => {
          if (cancelled) return;

          const currentVideo = videoRef.current;
          if (
            currentVideo &&
            currentVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
            frameTimestamp - lastDetectionTimestamp >= DETECTION_INTERVAL_MS
          ) {
            lastDetectionTimestamp = frameTimestamp;
            try {
              const result = faceLandmarker.detectForVideo(
                currentVideo,
                frameTimestamp,
              );
              const landmarks = result.faceLandmarks?.[0];
              if (movementStartedRef.current) {
                const nextPoseChallenge = advanceFacePoseChallenge(
                  poseChallengeRef.current,
                  landmarks ? classifyHeadDirection(landmarks) : null,
                  frameTimestamp,
                );
                if (nextPoseChallenge !== poseChallengeRef.current) {
                  const stepChanged =
                    nextPoseChallenge.step !== poseChallengeRef.current.step;
                  poseChallengeRef.current = nextPoseChallenge;
                  if (stepChanged) setPoseStep(nextPoseChallenge.step);
                }
              }

              const canvas = canvasRef.current;
              if (canvas && currentVideo.videoWidth && currentVideo.videoHeight) {
                if (canvas.width !== currentVideo.videoWidth) {
                  canvas.width = currentVideo.videoWidth;
                }
                if (canvas.height !== currentVideo.videoHeight) {
                  canvas.height = currentVideo.videoHeight;
                }

                context.clearRect(0, 0, canvas.width, canvas.height);
                if (landmarks) {
                  context.fillStyle = "#39f5c5";
                  landmarks.forEach(({ x, y }) => {
                    context.beginPath();
                    context.arc(x * canvas.width, y * canvas.height, 2, 0, Math.PI * 2);
                    context.fill();
                  });
                }
              }

              setFaceDetected((previous) => {
                const detected = Boolean(landmarks);
                return previous === detected ? previous : detected;
              });
            } catch (detectionError) {
              if (!cancelled) {
                setError(
                  detectionError instanceof Error
                    ? `Face detection stopped: ${detectionError.message}`
                    : "Face detection stopped unexpectedly. Retry the camera.",
                );
              }
              return;
            }
          }

          animationId = requestAnimationFrame(detect);
        };

        animationId = requestAnimationFrame(detect);
      } catch (cameraError) {
        if (!cancelled) {
          setError(
            cameraError instanceof Error
              ? cameraError.message
              : "Could not start face detection.",
          );
        }
      }
    };

    setupCamera();

    return () => {
      cancelled = true;
      cancelAnimationFrame(animationId);
      stream?.getTracks().forEach((track) => track.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [cameraRetry]);

  const startMovementCheck = () => {
    movementStartedRef.current = true;
    setIsMovementStarted(true);
  };

  const captureAndVerify = async () => {
    const video = videoRef.current;
    if (!video || !faceDetected || poseStep !== "complete") return;

    const captureCanvas = document.createElement("canvas");
    captureCanvas.width = video.videoWidth;
    captureCanvas.height = video.videoHeight;
    const context = captureCanvas.getContext("2d");
    context.drawImage(video, 0, 0, captureCanvas.width, captureCanvas.height);

    try {
      setIsVerifying(true);
      setError("");
      const employee = await verifyDemoEmployee(
        captureCanvas.toDataURL("image/jpeg", 0.9),
      );
      setSuccessEmployee(employee);
    } catch (verificationError) {
      setError(
        verificationError instanceof Error
          ? verificationError.message
          : "Demo verification failed.",
      );
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <main className="face-login-page">
      {onBack && (
        <button className="face-login-back" type="button" onClick={onBack}>
          <span aria-hidden="true">←</span> Back to login
        </button>
      )}
      <div className="face-satellite-scene" aria-hidden="true">
        <span className="face-satellite-orbit" />
        <svg className="face-satellite-earth" viewBox="0 0 160 160" focusable="false">
          <defs>
            <radialGradient id="face-earth-ocean" cx="34%" cy="28%">
              <stop offset="0%" stopColor="#c9f0e9" />
              <stop offset="100%" stopColor="#4c8fa9" />
            </radialGradient>
            <clipPath id="face-earth-clip">
              <circle cx="80" cy="80" r="65" />
            </clipPath>
          </defs>
          <circle cx="80" cy="80" r="68" fill="#a8d8d1" opacity="0.22" />
          <circle
            cx="80"
            cy="80"
            r="65"
            fill="url(#face-earth-ocean)"
            stroke="#5dabb0"
            strokeOpacity="0.4"
          />
          <g clipPath="url(#face-earth-clip)" fill="#8fc8ad" opacity="0.72">
            <path d="m31 53 13-13 18-3 7 8-7 8 3 10-10 8-3 15-12 3-4-12-10-6 2-10-8-4z" />
            <path d="m82 39 14-7 10 5 4 11 13 3 10 12-6 10-14 3-5 10-13 4-6-8-10 2-8-9 5-11-8-8 7-8z" />
            <path d="m91 92 14 2 7 12-6 14-10 12-9-9 2-14-6-8z" />
            <path d="m126 103 11 2 5 8-9 5-9-5z" />
          </g>
          <ellipse
            cx="80"
            cy="80"
            rx="63"
            ry="25"
            fill="none"
            stroke="#effffc"
            strokeOpacity="0.36"
            transform="rotate(-24 80 80)"
          />
        </svg>
        <div className="face-satellite-track">
          <svg className="face-satellite" viewBox="0 0 72 42" focusable="false">
            <g stroke="#547984" strokeLinejoin="round" strokeWidth="1.5">
              <path d="M22 20 17 14M50 20l5-6" fill="none" />
              <rect x="1" y="8" width="17" height="22" rx="2" fill="#a9d6df" />
              <path d="M9.5 8v22M1 15h17M1 23h17" fill="none" stroke="#709eaa" />
              <rect x="54" y="8" width="17" height="22" rx="2" fill="#a9d6df" />
              <path d="M62.5 8v22M54 15h17M54 23h17" fill="none" stroke="#709eaa" />
              <rect x="25" y="12" width="22" height="18" rx="4" fill="#e5c27e" />
              <path d="M31 12v-5h10v5M36 30v5m-8 0h16" fill="none" />
              <circle cx="36" cy="21" r="3" fill="#fff3cf" stroke="none" />
            </g>
          </svg>
        </div>
      </div>
      <div className="face-login-layout">
        <aside className="face-login-guide" aria-labelledby="face-guide-title">
          <div className="face-guide-badge">
            <span className="face-guide-badge-dot" aria-hidden="true" />
            YOUR SURVEY JOURNEY
          </div>
          <h2 id="face-guide-title">From check-in to surveyed area.</h2>
          <p className="face-guide-description">
            A quick guide to verification, map exploration, and drawing your survey
            boundary.
          </p>

          <div
            className="face-guide-video"
            data-pose={guideIllustrationPose}
            role="img"
            aria-label={`Surveyor officer guide: ${isMovementStarted ? headPosePrompts[poseStep] : isGuideDemoComplete ? "Guide complete" : guideDemoPose.label}`}
          >
            <div className="face-guide-video-heading">
              <span>
                <i className="face-guide-record-dot" aria-hidden="true" />
                SURVEYOR OFFICER GUIDE
              </span>
              <small>
                {isMovementStarted
                  ? `STEP ${headPoseStepNumbers[poseStep] ?? headPoseGuideSteps.length} / ${headPoseGuideSteps.length}`
                  : isGuideDemoComplete
                    ? "READY"
                    : `GUIDE ${guideDemoStep + 1} / ${headPoseGuideSteps.length}`}
              </small>
            </div>
            <span className="face-guide-motion-arrow" aria-hidden="true">
              {guideIllustrationPose === "complete"
                ? "✓"
                : headPoseGuideSteps.find((step) => step.step === guideIllustrationPose)
                    ?.icon}
            </span>
            <svg
              className="face-guide-officer"
              viewBox="0 0 360 230"
              role="presentation"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="guide-video-sky" x1="0" x2="1" y1="0" y2="1">
                  <stop stopColor="#d7e8e4" />
                  <stop offset="1" stopColor="#91b9b0" />
                </linearGradient>
                <linearGradient id="guide-vest" x1="0" x2="0.8" y1="0" y2="1">
                  <stop stopColor="#f5d96a" />
                  <stop offset="1" stopColor="#d8ae3f" />
                </linearGradient>
                <linearGradient id="guide-shirt" x1="0" x2="1" y1="0" y2="1">
                  <stop stopColor="#294b4e" />
                  <stop offset="1" stopColor="#172e35" />
                </linearGradient>
                <linearGradient id="guide-skin" x1="0" x2="1" y1="0" y2="1">
                  <stop stopColor="#d99c72" />
                  <stop offset="1" stopColor="#a9694f" />
                </linearGradient>
              </defs>
              <rect width="360" height="230" fill="url(#guide-video-sky)" />
              <path
                d="M0 166 48 137l28 15 39-41 27 21 42-50 37 34 31-23 38 38 33-14 37 25v88H0Z"
                fill="#809e8b"
                opacity=".44"
              />
              <path d="M0 187h360v43H0Z" fill="#617a70" opacity=".35" />
              <path d="M34 164V91h53v70m183 2V77h54v87" fill="#dbe3da" opacity=".65" />
              <path
                d="M44 104h33m-33 19h33m-33 19h33m203-48h34m-34 19h34m-34 19h34"
                stroke="#90a69a"
                strokeWidth="3"
                opacity=".56"
              />
              <path
                d="M0 30h360M0 36h360"
                stroke="#fff"
                strokeWidth="1"
                opacity=".28"
              />
              <path
                d="M24 28h48M286 28h48"
                stroke="#fff"
                strokeWidth="2"
                opacity=".36"
              />
              <g className="surveyor-officer-body">
                <path
                  d="M103 230c3-44 21-71 54-81h46c34 10 51 37 54 81Z"
                  fill="url(#guide-shirt)"
                />
                <path d="m135 149 18-12h54l18 12 27 81H108Z" fill="url(#guide-vest)" />
                <path d="m151 141 29 22 29-22 12 9-22 80h-38l-22-80Z" fill="#f3d567" />
                <path d="m137 179 28 8-8 43h-37Zm86 0-28 8 8 43h37Z" fill="#f4f3e7" />
                <path
                  d="m152 145 27 19-16 18-18-28Zm56 0-27 19 16 18 18-28Z"
                  fill="#d4aa43"
                />
                <path d="M168 164h24v66h-24Z" fill="url(#guide-shirt)" />
                <rect x="173" y="177" width="15" height="13" rx="2" fill="#f5f4e8" />
                <text
                  x="180.5"
                  y="186.5"
                  fill="#30484a"
                  fontSize="5"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  SURVEY
                </text>
              </g>
              <g className="surveyor-officer-head">
                <path
                  d="M143 86c0-23 14-39 37-39s37 16 37 39v30c0 25-16 43-37 43s-37-18-37-43Z"
                  fill="url(#guide-skin)"
                />
                <path
                  d="M143 91c-8-3-11 6-7 17 2 6 6 9 10 8m71-25c8-3 11 6 7 17-2 6-6 9-10 8"
                  fill="#bb7959"
                />
                <path
                  d="M150 91c4-5 12-6 19-3m23 0c7-3 15-2 19 3"
                  fill="none"
                  stroke="#49352d"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <ellipse cx="161" cy="101" rx="3" ry="2" fill="#243338" />
                <ellipse cx="199" cy="101" rx="3" ry="2" fill="#243338" />
                <path
                  d="m180 103-4 19 7 2"
                  fill="none"
                  stroke="#925b48"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M170 132c6 5 14 5 20 0"
                  fill="none"
                  stroke="#713f37"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <path
                  d="M154 74c10-9 42-11 53 0 4 4 6 9 8 16-10-4-20-8-32-8s-23 4-36 8c1-7 3-12 7-16Z"
                  fill="#49352d"
                />
                <path
                  d="M139 73c2-20 18-33 41-33s39 13 41 33Z"
                  fill="#f1c84f"
                  stroke="#c69a2f"
                  strokeWidth="2"
                />
                <path
                  d="M130 75c0-5 4-8 9-8h82c5 0 9 3 9 8v5h-100Z"
                  fill="#e1b53e"
                  stroke="#bd9131"
                  strokeWidth="2"
                />
                <path
                  d="M155 51c9-7 41-7 50 0"
                  fill="none"
                  stroke="#fff0a5"
                  strokeWidth="4"
                  opacity=".9"
                />
                <path
                  d="M176 44h8"
                  stroke="#c19532"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </g>
              <path
                d="M19 54V42h17m288 0h17v12M19 177v12h17m288 0h17v-12"
                fill="none"
                stroke="#fff"
                strokeWidth="2"
                opacity=".7"
              />
            </svg>
            <div className="face-guide-video-footer">
              <span className="face-guide-play" aria-hidden="true">
                ▶
              </span>
              <span>
                {isMovementStarted
                  ? headPosePrompts[poseStep]
                  : isGuideDemoComplete
                    ? "Follow the officer when ready"
                    : guideDemoPose.label}
              </span>
              <span className="face-guide-video-progress" aria-hidden="true">
                <i
                  style={{
                    width: `${(guideProgressCount / headPoseGuideSteps.length) * 100}%`,
                  }}
                />
              </span>
            </div>
          </div>
          <div className="face-guide-demo-caption" aria-live="polite">
            <small>
              {isMovementStarted
                ? `YOUR TURN · STEP ${headPoseStepNumbers[poseStep] ?? headPoseGuideSteps.length} / ${headPoseGuideSteps.length}`
                : isGuideDemoComplete
                  ? "DEMO COMPLETE"
                  : `WATCH THE GUIDE · ${guideDemoStep + 1} / ${headPoseGuideSteps.length}`}
            </small>
            <strong>
              {isMovementStarted
                ? headPosePrompts[poseStep]
                : isGuideDemoComplete
                  ? "Now it’s your turn"
                  : guideDemoPose.label}
            </strong>
          </div>

          <nav aria-label="How to use the survey portal">
            <ol className="face-guide-steps">
              {surveyGuideSteps.map((step, index) => (
                <li key={step.title}>
                  <button
                    id={`face-guide-step-${index}`}
                    className={[
                      "face-guide-step",
                      index === 0 ? "is-current" : "",
                      openGuideStep === index ? "is-selected" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    type="button"
                    aria-controls="face-guide-detail"
                    aria-current={index === 0 ? "step" : undefined}
                    aria-expanded={openGuideStep === index}
                    onClick={() => setOpenGuideStep(index)}
                  >
                    <span className="face-guide-step-top">
                      <span className="face-guide-step-number">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <small>{step.marker}</small>
                    </span>
                    <strong>{step.title}</strong>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          <div
            id="face-guide-detail"
            className="face-guide-detail"
            role="region"
            aria-labelledby={`face-guide-step-${openGuideStep}`}
          >
            <span className="face-guide-detail-label">
              STEP {String(openGuideStep + 1).padStart(2, "0")} / 03
            </span>
            <p key={openGuideStep}>{surveyGuideSteps[openGuideStep].description}</p>
          </div>
        </aside>

        <section className="face-login-card" aria-labelledby="face-login-title">
          <p className="face-login-eyebrow">GIS SURVEYOR PORTAL</p>
          <h1 id="face-login-title">Surveyor verification</h1>
          <p className="face-login-description">
            Watch the guide demonstrate each movement, then follow along with the
            camera.
          </p>

          <section className="face-pose-guide" aria-labelledby="face-pose-guide-title">
            <div className="face-pose-guide-heading">
              <div>
                <strong id="face-pose-guide-title">Movement guide</strong>
                <span>
                  {isMovementStarted
                    ? "Follow each move and hold briefly"
                    : isGuideDemoComplete
                      ? "Demo finished — ready when you are"
                      : "Watch the example before you begin"}
                </span>
              </div>
              <small>
                {isMovementStarted
                  ? poseStep === "complete"
                    ? "ALL DONE"
                    : `STEP ${activePoseIndex + 1} / ${headPoseGuideSteps.length}`
                  : isGuideDemoComplete
                    ? "YOUR TURN"
                    : `DEMO ${guideDemoStep + 1} / ${headPoseGuideSteps.length}`}
              </small>
            </div>
            <div
              className="face-pose-guide-progress"
              role="progressbar"
              aria-label={
                isMovementStarted ? "Head movement progress" : "Movement demo progress"
              }
              aria-valuemin={0}
              aria-valuemax={headPoseGuideSteps.length}
              aria-valuenow={guideProgressCount}
            >
              <span
                style={{
                  width: `${(guideProgressCount / headPoseGuideSteps.length) * 100}%`,
                }}
              />
            </div>
            <ol className="face-pose-guide-steps">
              {headPoseGuideSteps.map((step, index) => {
                const isCurrent = isMovementStarted
                  ? poseStep === step.step
                  : !isGuideDemoComplete && index === guideDemoStep;
                const isComplete =
                  isMovementStarted &&
                  (poseStep === "complete" || index < activePoseIndex);

                return (
                  <li
                    className={[
                      "face-pose-guide-step",
                      isCurrent ? "is-current" : "",
                      isCurrent && !isMovementStarted ? "is-demo" : "",
                      isComplete ? "is-complete" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    key={step.step}
                    aria-current={isCurrent ? "step" : undefined}
                  >
                    <span className="face-pose-guide-icon" aria-hidden="true">
                      {isComplete ? "✓" : step.icon}
                    </span>
                    <span>{step.label}</span>
                  </li>
                );
              })}
            </ol>
          </section>

          <div className={`face-camera-frame${faceDetected ? " is-detected" : ""}`}>
            <video ref={videoRef} autoPlay muted playsInline />
            <canvas ref={canvasRef} aria-hidden="true" />
            {error && !cameraReady && (
              <div className="face-camera-unavailable" aria-hidden="true">
                <span className="face-camera-unavailable-icon">
                  <svg viewBox="0 0 32 32" focusable="false">
                    <path d="M5 10.5h4l2-3h10l2 3h4.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-21a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2Z" />
                    <circle cx="16" cy="17" r="5" />
                    <path d="m8 7 16 18" />
                  </svg>
                </span>
                <strong>Camera preview unavailable</strong>
                <small>Use demo mode below to explore the survey map.</small>
              </div>
            )}
            {faceDetected && <span className="face-camera-scan" aria-hidden="true" />}
            {faceDetected && poseStep !== "complete" && isMovementStarted && (
              <span className="face-pose-prompt">
                <strong>
                  STEP {headPoseStepNumbers[poseStep]} / {headPoseGuideSteps.length}
                </strong>
                {headPosePrompts[poseStep]}
              </span>
            )}
            {isMovementStarted && faceDetected && poseStep === "complete" && (
              <span className="face-pose-complete">
                <span aria-hidden="true">✓</span> Movement check complete
              </span>
            )}
            {!isMovementStarted && !error && (
              <span className="face-camera-hint">
                {isGuideDemoComplete ? "Your turn is next" : "Watch the movement guide"}
              </span>
            )}
            {isMovementStarted && !faceDetected && !error && (
              <span className="face-camera-hint">Looking for a face...</span>
            )}
            {isMovementStarted && faceDetected && !error && (
              <span className="face-camera-detected">
                <span aria-hidden="true">✓</span> Face detected
              </span>
            )}
          </div>

          <p className="face-detection-status" role="status" aria-live="polite">
            {error
              ? error
              : !isMovementStarted
                ? isGuideDemoComplete
                  ? "The guide is finished. Start the camera check when you’re ready."
                  : "Watch the guide first. The movement check starts when you’re ready."
                : !cameraReady
                  ? "Starting camera..."
                  : !faceDetectionReady
                    ? "Loading face detection..."
                    : !faceDetected
                      ? "Face the camera and keep your face centered."
                      : poseStep === "complete"
                        ? "Movement check complete. Capture to continue."
                        : "Follow the prompt in the camera to complete the movement check."}
          </p>

          <button
            className="face-verify-button"
            type="button"
            disabled={
              isVerifying ||
              (!isMovementStarted
                ? !isGuideDemoComplete || !cameraReady || !faceDetectionReady
                : !faceDetected || poseStep !== "complete")
            }
            onClick={isMovementStarted ? captureAndVerify : startMovementCheck}
          >
            {isVerifying
              ? "Verifying..."
              : isMovementStarted
                ? poseStep === "complete"
                  ? "Capture & continue"
                  : "Complete head movement check"
                : isGuideDemoComplete
                  ? cameraReady && faceDetectionReady
                    ? "Start movement check"
                    : cameraReady
                      ? "Loading face detection..."
                      : "Waiting for camera..."
                  : "Guide playing..."}
          </button>
          {error && (
            <>
              <button
                className="face-continue-button"
                type="button"
                onClick={() => setCameraRetry((attempt) => attempt + 1)}
              >
                Retry camera and face tracking
              </button>
              <button
                className="face-continue-button"
                type="button"
                onClick={() => onVerified(demoEmployee)}
              >
                Continue to map in demo mode
              </button>
            </>
          )}

          <p className="face-demo-notice">
            Demo mode: the three head movements are checked, then the demo signs in as
            Jay. The captured image is not uploaded or saved.
          </p>
        </section>
      </div>
      {successEmployee && (
        <div className="face-success-backdrop">
          <section
            className="face-success-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="face-success-title"
            aria-describedby="face-success-message"
          >
            <span className="face-success-icon" aria-hidden="true">
              <svg viewBox="0 0 32 32" fill="none">
                <path d="m8 16 5 5L24 10" />
              </svg>
            </span>
            <p className="face-login-eyebrow">SURVEYOR PORTAL</p>
            <h2 id="face-success-title">Login successful</h2>
            <p id="face-success-message">
              Welcome, <strong>{successEmployee.name}</strong>. You can now open the
              survey map.
            </p>
            <button
              ref={successContinueRef}
              className="face-success-continue"
              type="button"
              onClick={() => onVerified(successEmployee)}
            >
              Continue to map
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
