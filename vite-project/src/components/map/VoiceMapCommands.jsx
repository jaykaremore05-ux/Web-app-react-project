import { useEffect, useRef, useState } from "react";
import "./VoiceMapCommands.css";

export default function VoiceMapCommands({ onCommand }) {
  const commandHandlerRef = useRef(onCommand);
  const recognitionRef = useRef(null);
  const listeningRef = useRef(false);
  const [isSupported, setIsSupported] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [message, setMessage] = useState("Say a map command.");

  commandHandlerRef.current = onCommand;

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsSupported(false);
      setMessage("Voice commands are not supported in this browser.");
      return undefined;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => {
      listeningRef.current = true;
      setIsListening(true);
      setMessage("Listening... say a map command.");
    };
    recognition.onresult = (event) => {
      const transcript = event.results[event.resultIndex]?.[0]?.transcript?.trim();
      if (!transcript) {
        setMessage("No speech was recognized. Please try again.");
        return;
      }

      setTranscript(transcript);
      Promise.resolve()
        .then(() => commandHandlerRef.current(transcript))
        .then(setMessage)
        .catch((commandError) => {
          setMessage(
            commandError instanceof Error
              ? commandError.message
              : "Could not complete that voice command.",
          );
        });
    };
    recognition.onerror = (event) => {
      const messages = {
        "audio-capture": "No microphone was found. Check your device settings.",
        "no-speech": "No speech was recognized. Please try again.",
        "not-allowed": "Microphone access is blocked. Allow it in browser settings.",
        network: "Speech recognition is unavailable. Try the search box instead.",
      };
      setMessage(
        messages[event.error] ?? `Voice recognition failed: ${event.error}.`,
      );
    };
    recognition.onend = () => {
      listeningRef.current = false;
      setIsListening(false);
    };
    recognitionRef.current = recognition;

    return () => {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      if (listeningRef.current) recognition.stop();
      recognitionRef.current = null;
    };
  }, []);

  const toggleListening = () => {
    const recognition = recognitionRef.current;
    if (!recognition) return;

    try {
      if (listeningRef.current) {
        recognition.stop();
        setMessage("Stopping voice input...");
      } else {
        setMessage("Listening... say a map command.");
        recognition.start();
      }
    } catch (recognitionError) {
      setMessage(
        recognitionError instanceof Error
          ? recognitionError.message
          : "Could not start voice recognition.",
      );
    }
  };

  return (
    <div
      className="voice-map-control"
      role="group"
      aria-label="Voice map commands"
    >
      <button
        className="voice-map-button"
        type="button"
        aria-label={isListening ? "Stop voice commands" : "Start voice commands"}
        aria-pressed={isListening}
        disabled={!isSupported}
        onClick={toggleListening}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3Z" />
          <path d="M19 11a7 7 0 0 1-14 0M12 18v4m-4 0h8" />
        </svg>
        {isListening ? "Listening..." : "Voice commands"}
      </button>
      {transcript && (
        <p className="voice-map-transcript">
          <span>You said:</span> {transcript}
        </p>
      )}
      <p className="voice-map-status" role="status" aria-live="polite">
        {message}
      </p>
      <details className="voice-map-examples">
        <summary>Try a command</summary>
        <ul>
          <li>“Zoom to Nagpur” · “Zoom in” · “Zoom out”</li>
          <li>“Show geology layer” · “Hide geology layer”</li>
          <li>“Change basemap to satellite” · “Change basemap to street”</li>
          <li>“Show feature information” · “Open operational layers”</li>
          <li>“Turn on the Feature Layer”</li>
        </ul>
      </details>
    </div>
  );
}
