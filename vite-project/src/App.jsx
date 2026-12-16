import { useState } from "react";
import OpenLayersMap from "./map/OpenLayersMap.jsx";
import DrawPolygon from "./features/drawing/DrawPolygon.jsx";
import MapGestureControls from "./components/FaceRecognition/MapGestureControls";
import EarthIntro from "./components/EarthIntro.jsx";
import FaceCamera from "./components/FaceRecognition/FaceCamera.jsx";

function App() {
  const [stage, setStage] = useState("intro");
  const [employee, setEmployee] = useState(null);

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
      <OpenLayersMap />
      <DrawPolygon />
      <MapGestureControls />
    </div>
  );
}

export default App;