import OpenLayersMap from "./map/OpenLayersMap.jsx";
import DrawPolygon from "./features/drawing/DrawPolygon.jsx";

function App() {
  return (
    <>
      <OpenLayersMap />
      <DrawPolygon />
    </>
  );
}

export default App;