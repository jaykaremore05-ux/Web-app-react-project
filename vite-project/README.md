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
- `server/index.js` - local authentication and server-side GIS LLM interpretation

## AI GIS Assistant

The assistant is available from the map's **AI GIS Assistant** button. It reads
the attributes of the Feature Layer already loaded from `VITE_FEATURE_SERVICE_URL`.
It can count observed attribute values, highlight matching features, and download
the current selection as a CSV report. It does not generate counts itself.

An optional OpenAI-compatible LLM converts a natural-language question into a
small, validated instruction. Only field names and values observed in the loaded
features are accepted; the browser calculates the answer from those features.
The API key is read by the Node server and must never be placed in a `VITE_`
variable. If no `LLM_API_KEY` is configured, built-in command understanding is
used instead.

### Set up and run

1. Copy `.env.example` to `.env`.
2. Set `VITE_FEATURE_SERVICE_URL` to your public ArcGIS FeatureServer URL
   (ending in `/FeatureServer`). The current map loads its first published layer.
3. Keep `LLM_API_KEY` blank for local interpretation, or set a provider key for
   LLM-assisted interpretation. Optionally set `LLM_MODEL` and `LLM_API_URL` for
   a compatible provider.
4. Set the required `AUTH_EMAIL` and `AUTH_PASSWORD` values in `.env`.
5. In one terminal run `npm run dev:auth`; in another run `npm run dev`. Open the
   Vite URL printed in the second terminal (normally `http://localhost:5173`).
   The Vite proxy forwards `/api` requests to the Node server on port 4174.

The assistant keeps a few quick prompts visible:

- “About this project”
- “How many piers are completed?”
- “Show incomplete piers”

For map navigation, choose **Find any place** and enter “Go to [place name]”
(for example, “Go to Kyoto, Japan”), or use the location search box. You can
also type requests such as “Take a screenshot” or “Generate a report” directly.
The map screenshot option downloads the rendered map as a PNG. To capture with
hand gestures, make an L with the thumb and index finger of each hand, frame the
map, and hold steady briefly. The Hand gestures panel also has an optional
**Double-blink** toggle; it is off by default to prevent accidental screenshots.
The assistant answers common project and usage questions directly, including
how to use the hand gestures.

Status questions work when the loaded layer has a status-like field (for example
`Status`) and its actual values clearly describe completion. Check the field
names and values in the ArcGIS layer if a question cannot be matched. Reports
contain the loaded attribute columns (not geometry).

### LLM in plain language

An LLM is a language model that can interpret varied wording; it is not the
database and should not be trusted to count records. Here, React sends the
question and a limited description of observed field/value options to the Node
server. The server calls the configured LLM and checks that its suggested field
and value exist in that description. The browser then counts or filters the
actual ArcGIS features and exports them. This separation is what prevents an
LLM from inventing a feature count.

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

Speech recognition is best supported in Chrome or Edge and microphone access
requires HTTPS or localhost.

## Build

```powershell
npm run format
npm run build
```

## Deploying to Netlify

`netlify.toml` and `netlify/functions/api.mjs` (login + AI endpoints) are
already set up. Import the repo in Netlify (leave the build settings as
detected) and add these environment variables under Site configuration:
`VITE_FEATURE_SERVICE_URL`, `AUTH_EMAIL`, `AUTH_PASSWORD`, `LLM_API_KEY`,
`LLM_MODEL`, `LLM_API_URL` and optionally `SESSION_SECRET`. Never commit `.env`.
