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
      <header className="gis-session-bar">
        <div>
          <strong>GIS Surveyor Portal</strong>
          <span>
            {employee.name} | {employee.employee_code} | Survey session
          </span>
        </div>
      </header>
      <OpenLayersMap onVoiceCommandReady={registerVoiceCommandHandler} />
      <DrawPolygon />
      <MapGestureControls onVoiceCommand={handleVoiceCommand} />
    </div>
  );
}

export default App;
