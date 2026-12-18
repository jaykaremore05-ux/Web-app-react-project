import { useEffect, useRef, useState } from "react";
import "./VoiceMapCommands.css";

export default function VoiceMapCommands({ onCommand }) {
  const commandHandlerRef = useRef(onCommand);
  const recognitionRef = useRef(null);
  const listeningRef = useRef(false);
<<<<<<< HEAD
  const [isSupported, setIsSupported] = useState(false);
=======
  const [isSupported, setIsSupported] = useState(true);
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [message, setMessage] = useState("Say a map command.");

  commandHandlerRef.current = onCommand;

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
<<<<<<< HEAD
      setMessage(
        "Speech recognition is unavailable in this browser. Try Chrome or Edge over HTTPS.",
      );
=======
      setIsSupported(false);
      setMessage("Voice commands are not supported in this browser.");
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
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
<<<<<<< HEAD
      const spokenCommand = event.results[event.resultIndex]?.[0]?.transcript?.trim();
      if (!spokenCommand) {
=======
      const transcript = event.results[event.resultIndex]?.[0]?.transcript?.trim();
      if (!transcript) {
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
        setMessage("No speech was recognized. Please try again.");
        return;
      }

<<<<<<< HEAD
      setTranscript(spokenCommand);
      Promise.resolve()
        .then(() => commandHandlerRef.current(spokenCommand))
=======
      setTranscript(transcript);
      Promise.resolve()
        .then(() => commandHandlerRef.current(transcript))
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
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
<<<<<<< HEAD
        "not-allowed":
          "Microphone access is blocked. Allow it in your browser settings.",
        network:
          "Browser speech recognition is unavailable. Try Chrome or Edge, or use the map search box.",
      };
      setMessage(messages[event.error] ?? `Voice recognition failed: ${event.error}.`);
=======
        "not-allowed": "Microphone access is blocked. Allow it in browser settings.",
        network: "Speech recognition is unavailable. Try the search box instead.",
      };
      setMessage(
        messages[event.error] ?? `Voice recognition failed: ${event.error}.`,
      );
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
    };
    recognition.onend = () => {
      listeningRef.current = false;
      setIsListening(false);
    };
    recognitionRef.current = recognition;
<<<<<<< HEAD
    setIsSupported(true);
=======
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b

    return () => {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
<<<<<<< HEAD
      if (listeningRef.current) recognition.abort();
=======
      if (listeningRef.current) recognition.stop();
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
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
<<<<<<< HEAD
        setTranscript("");
=======
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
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
<<<<<<< HEAD
    <div className="voice-map-control" role="group" aria-label="Voice map commands">
=======
    <div
      className="voice-map-control"
      role="group"
      aria-label="Voice map commands"
    >
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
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
<<<<<<< HEAD
      <p className="voice-map-status" role="status" aria-live="polite">
        {message}
      </p>
      {transcript && (
        <small>
          Heard: <q>{transcript}</q>
        </small>
      )}
      <details className="voice-map-examples">
        <summary>Try a command</summary>
        <ul>
          <li>“Zoom to Nagpur”</li>
          <li>“Zoom in” or “Zoom out”</li>
          <li>“Show geology layer” or “Hide geology layer”</li>
          <li>“Show feature information”</li>
          <li>“Change basemap to satellite”</li>
=======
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
>>>>>>> f4171920899393b3659980eb9a69bf20be2e2c1b
        </ul>
      </details>
    </div>
  );
}
