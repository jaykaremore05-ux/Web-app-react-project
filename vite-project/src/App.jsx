import { useCallback, useRef, useState } from "react";
import OpenLayersMap from "./map/OpenLayersMap.jsx";
import DrawPolygon from "./features/drawing/DrawPolygon.jsx";
import MapGestureControls from "./components/FaceRecognition/MapGestureControls";
import EarthIntro from "./components/EarthIntro.jsx";
import FaceCamera from "./components/FaceRecognition/FaceCamera.jsx";
import { demoEmployee } from "./services/mockFaceVerificationService.js";

const ENABLE_LOGIN_FLOW = true;

function App() {
  const [stage, setStage] = useState(ENABLE_LOGIN_FLOW ? "intro" : "map");
  const [employee, setEmployee] = useState(demoEmployee);
  const voiceCommandHandlerRef = useRef(null);
  const screenshotHandlerRef = useRef(null);

  const registerVoiceCommandHandler = useCallback((handler) => {
    voiceCommandHandlerRef.current = handler;
  }, []);

  const handleVoiceCommand = useCallback((transcript) => {
    const handler = voiceCommandHandlerRef.current;
    if (!handler) {
      throw new Error("The map is still loading. Try that command again.");
    }
    return handler(transcript);
  }, []);

  const registerScreenshotHandler = useCallback((handler) => {
    screenshotHandlerRef.current = handler;
  }, []);

  const handleScreenshot = useCallback(() => {
    const handler = screenshotHandlerRef.current;
    if (!handler) {
      return Promise.reject(new Error("The map is still loading. Try again shortly."));
    }
    return handler();
  }, []);

  if (stage === "intro") {
    return <EarthIntro onEnter={() => setStage("survey")} />;
  }

  if (stage === "survey") {
    return (
      <FaceCamera
        onVerified={(verifiedEmployee) => {
          setEmployee(verifiedEmployee);
          setStage("map");
        }}
        onBack={() => setStage("intro")}
      />
    );
  }

  return (
    <div className="verified-gis-app">
      <OpenLayersMap
        onVoiceCommandReady={registerVoiceCommandHandler}
        onScreenshotReady={registerScreenshotHandler}
        employee={employee}
        onEndSession={() => setStage("intro")}
      >
        <DrawPolygon />
        <MapGestureControls
          onVoiceCommand={handleVoiceCommand}
          onTakeScreenshot={handleScreenshot}
        />
      </OpenLayersMap>
    </div>
  );
}

export default App;
