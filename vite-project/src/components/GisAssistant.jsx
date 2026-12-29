import { useEffect, useRef, useState } from "react";
import {
  createFeatureCsv,
  getFeatureSchema,
  interpretQuestionLocally,
  selectFeatures,
} from "../services/gisAssistantService.js";
import {
  getLocationQuery,
  getProjectHelpAnswer,
  isScreenshotRequest,
} from "../services/gisAssistantCommandService.js";
import "./GisAssistant.css";

const STARTER_PROMPTS = [
  "About this project",
  "How many piers are completed?",
  "Show incomplete piers",
];

function downloadReport(features) {
  const blob = new Blob([createFeatureCsv(features)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `gis-feature-report-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getIntent(question, schema) {
  const prioritizedSchema = [
    ...schema.filter((field) =>
      /status|state|progress|complete|condition/i.test(field.name),
    ),
    ...schema.filter(
      (field) => !/status|state|progress|complete|condition/i.test(field.name),
    ),
  ];
  const llmSchema = [];
  for (const field of prioritizedSchema) {
    const candidate = {
      name: field.name.slice(0, 80),
      values: field.values.slice(0, 12).map((value) => String(value).slice(0, 80)),
    };
    const nextSchema = [...llmSchema, candidate];
    if (JSON.stringify({ question, schema: nextSchema }).length > 6000) break;
    llmSchema.push(candidate);
    if (llmSchema.length === 30) break;
  }

  return fetch("/api/gis/interpret", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, schema: llmSchema }),
  }).then(async (response) => {
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "The AI interpretation request failed.");
    }
    return result.configured
      ? { intent: result.intent, usedLlm: true }
      : { intent: interpretQuestionLocally(question, schema), usedLlm: false };
  });
}

export default function GisAssistant({
  featureLayer,
  map,
  onApplyFilter,
  onClearFilter,
  onEnsureFeaturesLoaded,
  onSearchLocation,
  onTakeScreenshot,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Ask about the survey data, or choose a quick question below. To visit any place, select “Find any place” and enter a location such as “Go to Tokyo”.",
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [interpretationMode, setInterpretationMode] = useState("");
  const [activeFeatures, setActiveFeatures] = useState(null);
  const [, setFeatureRevision] = useState(0);
  const questionInputRef = useRef(null);
  const panelRef = useRef(null);
  const dragRef = useRef(null);
  const activeUtteranceRef = useRef(null);
  const recognitionRef = useRef(null);
  const lastAutoSpokenIndexRef = useRef(0);
  const [panelPosition, setPanelPosition] = useState(null);
  const [isListening, setIsListening] = useState(false);

  const features = featureLayer?.getSource()?.getFeatures() ?? [];
  const speechSupported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    "SpeechSynthesisUtterance" in window;

  const stopSpeaking = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    activeUtteranceRef.current = null;
  };

  const speakMessage = (text) => {
    stopSpeaking();
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = navigator.language || "en-US";
    utterance.onend = () => {
      if (activeUtteranceRef.current === utterance) {
        activeUtteranceRef.current = null;
      }
    };
    utterance.onerror = () => {
      if (activeUtteranceRef.current === utterance) {
        activeUtteranceRef.current = null;
      }
    };
    activeUtteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const stopVoiceInput = () => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    recognition?.stop();
    setIsListening(false);
  };

  const startVoiceInput = () => {
    const Recognition =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!Recognition) {
      setError(
        "Voice input is not supported by this browser. Try a current version of Chrome or Edge.",
      );
      return;
    }

    const recognition = new Recognition();
    recognition.lang = navigator.language || "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setError("");
        void submitQuestion(transcript);
      } else {
        setError("I didn't catch that. Please try speaking again.");
      }
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setError("Allow microphone access in your browser to use voice input.");
      } else if (event.error !== "aborted") {
        setError("Voice input failed. Please try again.");
      }
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
        setIsListening(false);
      }
    };

    recognitionRef.current = recognition;
    setError("");
    setIsListening(true);
    try {
      recognition.start();
    } catch (startError) {
      recognitionRef.current = null;
      setIsListening(false);
      setError(
        startError instanceof Error
          ? `Could not start voice input: ${startError.message}`
          : "Could not start voice input. Please try again.",
      );
    }
  };

  useEffect(() => {
    const index = messages.length - 1;
    if (
      index <= lastAutoSpokenIndexRef.current ||
      messages[index]?.role !== "assistant"
    ) {
      return;
    }
    lastAutoSpokenIndexRef.current = index;
    if (speechSupported) speakMessage(messages[index].text);
  }, [messages]);

  useEffect(
    () => () => {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      recognition?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    },
    [],
  );

  const handlePanelDragStart = (event) => {
    if (event.target.closest("button")) return;
    const panelBounds = panelRef.current?.getBoundingClientRect();
    if (!panelBounds) return;
    dragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: panelBounds.left,
      top: panelBounds.top,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePanelDragMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const panelBounds = panelRef.current?.getBoundingClientRect();
    if (!panelBounds) return;
    setPanelPosition({
      left: Math.max(
        0,
        Math.min(
          window.innerWidth - panelBounds.width,
          drag.left + event.clientX - drag.x,
        ),
      ),
      top: Math.max(
        0,
        Math.min(
          window.innerHeight - panelBounds.height,
          drag.top + event.clientY - drag.y,
        ),
      ),
    });
  };

  const handlePanelDragEnd = (event) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  };

  const handlePanelDragKeyDown = (event) => {
    if (event.target !== event.currentTarget) return;
    if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
      return;
    }
    const panelBounds = panelRef.current?.getBoundingClientRect();
    if (!panelBounds) return;
    event.preventDefault();
    const current = panelPosition ?? {
      left: panelBounds.left,
      top: panelBounds.top,
    };
    const step = event.shiftKey ? 30 : 10;
    setPanelPosition({
      left: Math.max(
        0,
        Math.min(
          window.innerWidth - panelBounds.width,
          current.left +
            (event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0),
        ),
      ),
      top: Math.max(
        0,
        Math.min(
          window.innerHeight - panelBounds.height,
          current.top +
            (event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0),
        ),
      ),
    });
  };

  const submitQuestion = async (submittedQuestion = question) => {
    const prompt = submittedQuestion.trim();
    if (!prompt || isLoading) return;

    setQuestion("");
    setError("");
    setMessages((current) => [...current, { role: "user", text: prompt }]);

    const screenshotRequest = isScreenshotRequest(prompt);
    const locationQuery = getLocationQuery(prompt);
    const helpAnswer = getProjectHelpAnswer(prompt);
    if (!screenshotRequest && !locationQuery && helpAnswer) {
      setMessages((current) => [...current, { role: "assistant", text: helpAnswer }]);
      return;
    }

    setIsLoading(true);
    try {
      if (screenshotRequest) {
        await onTakeScreenshot();
        setMessages((current) => [
          ...current,
          { role: "assistant", text: "Map screenshot saved as a PNG file." },
        ]);
        return;
      }

      if (locationQuery) {
        const locationName = await onSearchLocation(locationQuery);
        setMessages((current) => [
          ...current,
          { role: "assistant", text: `Showing ${locationName} on the map.` },
        ]);
        return;
      }

      if (!featureLayer) {
        // Small talk still works without the layer; data questions do not.
        const chatIntent = await getIntent(prompt, [])
          .then((result) => result.intent)
          .catch(() => null);
        if (chatIntent?.action === "chat" && chatIntent.reply) {
          setMessages((current) => [
            ...current,
            { role: "assistant", text: chatIntent.reply },
          ]);
          return;
        }
        throw new Error("The Feature Layer is not ready. Check Operational Layers.");
      }

      let currentFeatures = featureLayer.getSource().getFeatures();
      if (currentFeatures.length === 0) {
        await onEnsureFeaturesLoaded();
        setFeatureRevision((revision) => revision + 1);
        currentFeatures = featureLayer.getSource().getFeatures();
      }
      if (currentFeatures.length === 0) {
        throw new Error(
          "The FeatureServer returned no loaded records. Check its URL, permissions, and layer status.",
        );
      }

      const currentSchema = getFeatureSchema(currentFeatures);
      const { intent, usedLlm } = await getIntent(prompt, currentSchema);
      setInterpretationMode(
        usedLlm ? "LLM-assisted interpretation" : "Local command interpretation",
      );

      if (intent?.action === "chat" && intent.reply) {
        setMessages((current) => [
          ...current,
          { role: "assistant", text: intent.reply },
        ]);
        return;
      }

      if (
        !intent ||
        !["count", "filter", "report"].includes(intent.action) ||
        (intent.field &&
          !currentSchema.some(
            (field) =>
              field.name === intent.field &&
              field.values.some((value) => String(value) === String(intent.value)),
          ))
      ) {
        throw new Error(
          "The request could not be matched to the loaded feature attributes.",
        );
      }

      let resultFeatures = currentFeatures;
      if (intent.field && intent.value !== undefined) {
        resultFeatures = selectFeatures(currentFeatures, intent.field, intent.value);
      }

      if (intent.action === "filter") {
        onApplyFilter(resultFeatures);
        setActiveFeatures(resultFeatures);
        setMessages((current) => [
          ...current,
          {
            role: "assistant",
            text: `Showing ${resultFeatures.length.toLocaleString()} of ${currentFeatures.length.toLocaleString()} features${intent.value !== undefined ? ` where ${intent.field} is "${intent.value}"` : ""}. Matching features are highlighted on the map.`,
          },
        ]);
      } else if (intent.action === "report") {
        const reportFeatures = activeFeatures ?? resultFeatures;
        if (reportFeatures.length === 0) {
          throw new Error("There are no matching features to include in a report.");
        }
        downloadReport(reportFeatures);
        setMessages((current) => [
          ...current,
          {
            role: "assistant",
            text: `Downloaded a CSV report with ${reportFeatures.length.toLocaleString()} feature records and their loaded attributes.`,
          },
        ]);
      } else {
        setMessages((current) => [
          ...current,
          {
            role: "assistant",
            text: `There are ${resultFeatures.length.toLocaleString()} of ${currentFeatures.length.toLocaleString()} loaded features${intent.value !== undefined ? ` with ${intent.field} = "${intent.value}"` : ""}.`,
          },
        ]);
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not answer that question.",
      );
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text:
            requestError instanceof Error
              ? `I couldn't complete that request: ${requestError.message}`
              : "I couldn't complete that request. Try a supported map action or a question about the loaded feature data.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const clearFilter = () => {
    onClearFilter();
    setActiveFeatures(null);
    setMessages((current) => [
      ...current,
      { role: "assistant", text: "Map highlighting cleared." },
    ]);
  };

  return (
    <aside className="gis-assistant">
      <button
        className="gis-assistant-toggle"
        type="button"
        aria-expanded={isOpen}
        aria-controls="gis-assistant-panel"
        onClick={() => {
          if (isOpen) {
            stopSpeaking();
            stopVoiceInput();
          }
          setIsOpen((open) => !open);
        }}
      >
        <span aria-hidden="true">✦</span>
        AI Assistant
      </button>
      {isOpen && (
        <section
          ref={panelRef}
          className="gis-assistant-panel"
          id="gis-assistant-panel"
          aria-label="AI GIS Assistant"
          style={
            panelPosition
              ? {
                  left: `${panelPosition.left}px`,
                  top: `${panelPosition.top}px`,
                  right: "auto",
                  bottom: "auto",
                }
              : undefined
          }
        >
          <header
            className="gis-assistant-header"
            tabIndex={0}
            aria-label="Assistant panel drag handle. Use arrow keys to move."
            onPointerDown={handlePanelDragStart}
            onPointerMove={handlePanelDragMove}
            onPointerUp={handlePanelDragEnd}
            onPointerCancel={handlePanelDragEnd}
            onKeyDown={handlePanelDragKeyDown}
          >
            <div>
              <strong>Ask your map</strong>
              <span>
                {features.length.toLocaleString()} loaded features
                {interpretationMode ? ` · ${interpretationMode}` : ""}
              </span>
            </div>
            <div className="gis-assistant-header-actions">
              {activeFeatures && (
                <button type="button" onClick={clearFilter}>
                  Clear filter
                </button>
              )}
              <button
                className="gis-assistant-close"
                type="button"
                aria-label="Close AI Assistant"
                title="Close"
                onClick={() => {
                  stopSpeaking();
                  stopVoiceInput();
                  setIsOpen(false);
                }}
              >
                ×
              </button>
            </div>
          </header>
          <div className="gis-assistant-messages" aria-live="polite">
            {messages.map((message, index) =>
              message.role === "assistant" ? (
                <p
                  className="gis-assistant-message gis-assistant-message-assistant"
                  key={`${index}-${message.text}`}
                >
                  {message.text}
                </p>
              ) : (
                <p
                  className="gis-assistant-message gis-assistant-message-user"
                  key={`${index}-${message.text}`}
                >
                  {message.text}
                </p>
              ),
            )}
            {isLoading && <p className="gis-assistant-loading">Checking the data…</p>}
          </div>
          {error && (
            <p className="gis-assistant-error" role="alert">
              {error}
            </p>
          )}
          <div className="gis-assistant-examples">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => {
                const placePrompt = "Go to ";
                setQuestion(placePrompt);
                questionInputRef.current?.focus();
                questionInputRef.current?.setSelectionRange(
                  placePrompt.length,
                  placePrompt.length,
                );
              }}
            >
              <span aria-hidden="true">⌖ </span>
              Find any place
            </button>
            {STARTER_PROMPTS.map((prompt) => (
              <button
                type="button"
                key={prompt}
                disabled={isLoading}
                onClick={() => submitQuestion(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>
          <form
            className="gis-assistant-form"
            onSubmit={(event) => {
              event.preventDefault();
              void submitQuestion();
            }}
          >
            <label
              className="gis-assistant-visually-hidden"
              htmlFor="gis-assistant-question"
            >
              Ask a question about map features
            </label>
            <input
              ref={questionInputRef}
              id="gis-assistant-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder={
                isListening
                  ? "Listening… speak your question"
                  : "Ask about data or enter “Go to Tokyo”…"
              }
              maxLength={500}
              disabled={isLoading || !map}
            />
            <button
              className={`gis-assistant-mic${isListening ? " is-listening" : ""}`}
              type="button"
              aria-label={isListening ? "Stop voice input" : "Ask by voice"}
              aria-pressed={isListening}
              title={isListening ? "Stop listening" : "Ask by voice"}
              disabled={isLoading || !map}
              onClick={() => {
                if (isListening) stopVoiceInput();
                else startVoiceInput();
              }}
            >
              {isListening ? (
                <span aria-hidden="true">■</span>
              ) : (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="9" y="3" width="6" height="12" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8" />
                </svg>
              )}
            </button>
            <button type="submit" disabled={isLoading || !question.trim()}>
              Ask
            </button>
          </form>
        </section>
      )}
    </aside>
  );
}
