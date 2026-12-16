import { useEffect, useRef, useState } from "react";
import { demoEmployee, verifyDemoEmployee } from "../../services/mockFaceVerificationService";
import { initializeMediaPipe } from "../../services/mediapipeService";
import "./FaceCamera.css";

export default function FaceCamera({ onVerified, onBack }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [faceDetected, setFaceDetected] = useState(false);
  const [error, setError] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);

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
          <span aria-hidden="true">←</span> Back to Earth
        </button>
      )}
      <section className="face-login-card" aria-labelledby="face-login-title">
        <p className="face-login-eyebrow">GIS SURVEYOR PORTAL</p>
        <h1 id="face-login-title">Surveyor verification</h1>
        <p className="face-login-description">
          Position your face in the frame to continue to your survey map.
        </p>

        <div className="face-camera-frame">
          <video ref={videoRef} autoPlay muted playsInline />
          <canvas ref={canvasRef} aria-hidden="true" />
          {!faceDetected && !error && (
            <span className="face-camera-hint">Looking for a face...</span>
          )}
        </div>

        <p className="face-detection-status" role="status" aria-live="polite">
          {error
            ? error
            : faceDetected
              ? "Face detected. Ready to verify."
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
    </main>
  );
}