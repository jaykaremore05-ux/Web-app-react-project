import { useEffect, useRef, useState } from "react";
import { demoEmployee, verifyDemoEmployee } from "../../services/mockFaceVerificationService";
import { initializeMediaPipe } from "../../services/mediapipeService";
import "./FaceCamera.css";

const surveyGuideSteps = [
  {
    title: "Verify identity",
    marker: "NOW",
    description:
      "Look straight ahead, keep your face centered, and select Capture & continue. If your camera is unavailable, choose demo mode to open the map.",
  },
  {
    title: "Explore map",
    marker: "NEXT",
    description:
      "Search for a place, zoom or pan, and inspect features. With camera gestures, hold two fingers to open Operational Layers, then one finger to enable Feature Layer. An open palm pans; pinch or spread zooms.",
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
  const [openGuideStep, setOpenGuideStep] = useState(0);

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
            const result = faceLandmarker.detectForVideo(
              currentVideo,
              performance.now()
            );
            const landmarks = result.faceLandmarks[0];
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
                context.arc(
                  x * canvas.width,
                  y * canvas.height,
                  2,
                  0,
                  Math.PI * 2
                );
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
              : "Could not start face detection."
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

  const captureAndVerify = async () => {
    const video = videoRef.current;
    if (!video || !faceDetected) return;

    const captureCanvas = document.createElement("canvas");
    captureCanvas.width = video.videoWidth;
    captureCanvas.height = video.videoHeight;
    const context = captureCanvas.getContext("2d");
    context.drawImage(video, 0, 0, captureCanvas.width, captureCanvas.height);

    try {
      setIsVerifying(true);
      setError("");
      const employee = await verifyDemoEmployee(
        captureCanvas.toDataURL("image/jpeg", 0.9)
      );
      onVerified(employee);
    } catch (verificationError) {
      setError(
        verificationError instanceof Error
          ? verificationError.message
          : "Demo verification failed."
      );
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <main className="face-login-page">
      {onBack && (
        <button
          className="face-login-back"
          type="button"
          onClick={onBack}
        >
          <span aria-hidden="true">←</span> Back to login
        </button>
      )}
      <div className="face-login-layout">
        <aside className="face-login-guide" aria-labelledby="face-guide-title">
          <div className="face-guide-badge">
            <span className="face-guide-badge-dot" aria-hidden="true" />
            YOUR SURVEY JOURNEY
          </div>
          <h2 id="face-guide-title">From check-in to surveyed area.</h2>
          <p className="face-guide-description">
            A quick guide to verification, map exploration, and drawing your
            survey boundary.
          </p>

          <div className="face-guide-illustration" aria-hidden="true">
            <span className="face-guide-orbit face-guide-orbit-one" />
            <span className="face-guide-orbit face-guide-orbit-two" />
            <svg viewBox="0 0 220 220" role="presentation">
              <path className="face-guide-frame" d="M56 42h-15v29M164 42h15v29M56 178h-15v-29M164 178h15v-29" />
              <path className="face-guide-shoulders" d="M63 185c5-29 21-43 47-43s42 14 47 43" />
              <path className="face-guide-face" d="M110 49c-23 0-37 18-37 44v20c0 25 17 42 37 42s37-17 37-42V93c0-26-14-44-37-44Z" />
              <path className="face-guide-features" d="M91 100h1m36 0h1m-28 25c6 5 13 5 19 0" />
              <path className="face-guide-scan" d="M77 91h66" />
              <circle className="face-guide-center" cx="110" cy="111" r="4" />
            </svg>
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
            Position your face in the frame to continue to your survey map.
          </p>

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
            {faceDetected && (
              <span className="face-camera-scan" aria-hidden="true" />
            )}
            {!faceDetected && !error && (
              <span className="face-camera-hint">Looking for a face...</span>
            )}
            {faceDetected && !error && (
              <span className="face-camera-detected">
                <span aria-hidden="true">✓</span> Face detected
              </span>
            )}
          </div>

          <p className="face-detection-status" role="status" aria-live="polite">
            {error
              ? error
              : faceDetected
                ? "You are in frame. Capture to verify."
                : "Allow camera access and face the camera."}
          </p>

          <button
            className="face-verify-button"
            type="button"
            disabled={!faceDetected || isVerifying}
            onClick={captureAndVerify}
          >
            {isVerifying ? "Verifying..." : "Capture & continue"}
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
            Demo mode: verification is simulated for Demo Surveyor (SURV-001).
            The captured image is not uploaded or saved.
          </p>
        </section>
      </div>
    </main>
  );
}