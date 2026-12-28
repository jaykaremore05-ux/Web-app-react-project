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
  center: "Face forward and hold still to begin.",
  up: "Tilt your head up slightly and hold.",
  "first-side": "Turn your head slightly to either side and hold.",
  "opposite-side": "Great. Now turn your head to the other side.",
  down: "Tilt your head down slightly and hold.",
  "return-center": "Face forward again and hold still.",
  complete: "Movement check complete. You can capture now.",
};

const headPoseStepNumbers = {
  center: 1,
  up: 2,
  "first-side": 3,
  "opposite-side": 4,
  down: 5,
  "return-center": 6,
};

const headPoseGuideSteps = [
  { step: "center", icon: "◎", label: "Face forward" },
  { step: "up", icon: "↑", label: "Look up" },
  { step: "first-side", icon: "↔", label: "Turn to a side" },
  { step: "opposite-side", icon: "↔", label: "Turn to the other side" },
  { step: "down", icon: "↓", label: "Look down" },
  { step: "return-center", icon: "◎", label: "Face forward" },
];

const surveyGuideSteps = [
  {
    title: "Verify identity",
    marker: "NOW",
    description:
      "Face forward, look up, turn slightly to each side, look down, then face forward again. Capture unlocks when every movement is complete. Demo mode still simulates the surveyor identity.",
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
  const [poseStep, setPoseStep] = useState("center");
  const [isMovementStarted, setIsMovementStarted] = useState(false);
  const [guideDemoStep, setGuideDemoStep] = useState(0);
  const [isGuideDemoComplete, setIsGuideDemoComplete] = useState(false);
  const [openGuideStep, setOpenGuideStep] = useState(0);
  const poseChallengeRef = useRef(createFacePoseChallenge());
  const movementStartedRef = useRef(false);
  const activePoseIndex = headPoseGuideSteps.findIndex(
    (step) => step.step === poseStep,
  );
  const completedPoseCount =
    poseStep === "complete" ? headPoseGuideSteps.length : activePoseIndex;
  const guideDemoPose = headPoseGuideSteps[guideDemoStep];
  const guideIllustrationPose = isMovementStarted
    ? poseStep === "complete"
      ? "center"
      : poseStep
    : isGuideDemoComplete
      ? "center"
      : guideDemoPose.step;
  const guideProgressIndex = isMovementStarted
    ? activePoseIndex
    : isGuideDemoComplete
      ? -1
      : guideDemoStep;
  const guideProgressCount = isMovementStarted
    ? completedPoseCount
    : isGuideDemoComplete
      ? 0
      : guideDemoStep;

  useEffect(() => {
    if (isGuideDemoComplete) return undefined;

    const timeout = setTimeout(() => {
      if (guideDemoStep === headPoseGuideSteps.length - 1) {
        setIsGuideDemoComplete(true);
      } else {
        setGuideDemoStep((step) => step + 1);
      }
    }, 900);

    return () => clearTimeout(timeout);
  }, [guideDemoStep, isGuideDemoComplete]);

  useEffect(() => {
    let cancelled = false;
    let animationId;
    let stream;

    const setupCamera = async () => {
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
        if (cancelled) return;
        setCameraReady(true);

        const faceLandmarker = await initializeMediaPipe();
        if (cancelled) return;

        const detect = () => {
          if (cancelled) return;

          const currentVideo = videoRef.current;
          const canvas = canvasRef.current;
          if (
            currentVideo &&
            canvas &&
            currentVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
          ) {
            const timestamp = performance.now();
            const result = faceLandmarker.detectForVideo(currentVideo, timestamp);
            const landmarks = result.faceLandmarks[0];
            if (movementStartedRef.current) {
              const nextPoseChallenge = advanceFacePoseChallenge(
                poseChallengeRef.current,
                landmarks ? classifyHeadDirection(landmarks) : null,
                timestamp,
              );
              if (nextPoseChallenge !== poseChallengeRef.current) {
                const stepChanged =
                  nextPoseChallenge.step !== poseChallengeRef.current.step;
                poseChallengeRef.current = nextPoseChallenge;
                if (stepChanged) setPoseStep(nextPoseChallenge.step);
              }
            }
            const context = canvas.getContext("2d");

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

            setFaceDetected((previous) => {
              const detected = Boolean(landmarks);
              return previous === detected ? previous : detected;
            });
          }

          animationId = requestAnimationFrame(detect);
        };

        detect();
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
  }, []);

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
      onVerified(employee);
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
            className="face-guide-illustration"
            data-pose={guideIllustrationPose}
            aria-hidden="true"
          >
            <span className="face-guide-orbit face-guide-orbit-one" />
            <span className="face-guide-orbit face-guide-orbit-two" />
            <span className="face-guide-motion-arrow">
              {isMovementStarted
                ? poseStep === "complete"
                  ? "✓"
                  : headPosePrompts[poseStep]?.includes("up")
                    ? "↑"
                    : headPosePrompts[poseStep]?.includes("down")
                      ? "↓"
                      : poseStep === "center" || poseStep === "return-center"
                        ? "◎"
                        : "↔"
                : isGuideDemoComplete
                  ? "✓"
                  : guideDemoPose.icon}
            </span>
            <svg viewBox="0 0 220 220" role="presentation">
              <path
                className="face-guide-frame"
                d="M56 42h-15v29M164 42h15v29M56 178h-15v-29M164 178h15v-29"
              />
              <path
                className="face-guide-shoulders"
                d="M63 185c5-29 21-43 47-43s42 14 47 43"
              />
              <g className="face-guide-head">
                <path
                  className="face-guide-face"
                  d="M110 49c-23 0-37 18-37 44v20c0 25 17 42 37 42s37-17 37-42V93c0-26-14-44-37-44Z"
                />
                <path
                  className="face-guide-features"
                  d="M91 100h1m36 0h1m-28 25c6 5 13 5 19 0"
                />
                <circle className="face-guide-center" cx="110" cy="111" r="4" />
              </g>
              <path className="face-guide-scan" d="M77 91h66" />
            </svg>
          </div>
          <div className="face-guide-demo-caption" aria-live="polite">
            <small>
              {isMovementStarted
                ? `YOUR TURN · STEP ${headPoseStepNumbers[poseStep] ?? 6} / 6`
                : isGuideDemoComplete
                  ? "DEMO COMPLETE"
                  : `WATCH THE GUIDE · ${guideDemoStep + 1} / 6`}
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
            Watch the guide demonstrate each movement, then follow along with the camera.
          </p>

          <section
            className="face-pose-guide"
            aria-labelledby="face-pose-guide-title"
          >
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
                isMovementStarted
                  ? "Head movement progress"
                  : "Movement demo progress"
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
            {faceDetected && poseStep !== "complete" && (
              isMovementStarted && (
              <span className="face-pose-prompt">
                <strong>
                  STEP {headPoseStepNumbers[poseStep]} / {headPoseGuideSteps.length}
                </strong>
                {headPosePrompts[poseStep]}
              </span>
              )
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
                : !faceDetected
                  ? "Allow camera access and face the camera."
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
                ? !isGuideDemoComplete || !cameraReady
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
                  ? cameraReady
                    ? "Start movement check"
                    : "Waiting for camera..."
                  : "Guide playing..."}
          </button>
          {error && (
            <button
              className="face-continue-button"
              type="button"
              onClick={() => onVerified(demoEmployee)}
            >
              Continue to map in demo mode
            </button>
          )}

          <p className="face-demo-notice">
            Demo mode: head movement is checked, but identity is simulated for Demo
            Surveyor (SURV-001). The captured image is not uploaded or saved.
          </p>
        </section>
      </div>
    </main>
  );
}
