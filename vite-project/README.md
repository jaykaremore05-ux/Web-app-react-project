# GIS Surveyor Portal

An interactive React GIS application for authenticated survey workflows. It combines
OpenLayers mapping, face verification, hand and eye controls, and browser voice commands.

## Code structure

- `src/App.jsx` - application stages and shared voice-command routing
- `src/components/` - reusable interface and authentication components
- `src/components/FaceRecognition/` - camera, face, hand, and gaze controls
- `src/components/map/` - search, legend, voice, and map-panel components
- `src/features/drawing/` - OpenLayers drawing tools
- `src/map/` - map initialization and map-layer configuration
- `src/services/` - ArcGIS, location, face, and voice-command business logic
- `src/store/` - shared Zustand application state
- `server/index.js` - local authentication and API server

## Voice commands

The voice interface uses the browser Web Speech API
(`SpeechRecognition` / `webkitSpeechRecognition`). Recognized phrases are normalized
and parsed in `src/services/mapVoiceCommandService.js`, then executed through the map
handler registered by `OpenLayersMap`.

Example commands:

- "Zoom in" / "Zoom out"
- "Zoom to Nagpur"
- "Show geology layer" / "Hide geology layer"
- "Show feature information"
- "Change basemap to satellite"

## Run locally

```powershell
npm install
cp .env.example .env.local
npm run dev:auth
```

Open `http://localhost:4173`. Speech recognition is best supported in Chrome or Edge
and microphone access requires HTTPS or localhost.

## Build

```powershell
npm run format
npm run build
```
