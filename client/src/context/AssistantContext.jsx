import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useVoiceAssistant } from "../hooks/useVoiceAssistant";
import { isRecognitionSupported, isSynthesisSupported } from "../services/voiceService";

export const STATUS = {
  IDLE: "idle",
  LISTENING: "listening",
  THINKING: "thinking",
  SPEAKING: "speaking",
};

const WELCOME = {
  id: "welcome",
  role: "assistant",
  text: "Hello! I'm AURA. Tap the mic or type a message to get started.",
};

// Phase 3 only: echoes what you said. Phase 4 replaces this with Gemini.
function demoReply(language, heard) {
  return language === "hi-IN"
    ? `आपने कहा: ${heard}। यह एक डेमो जवाब है। Gemini फेज़ 4 में जुड़ेगा।`
    : `You said: ${heard}. This is a demo reply. Gemini joins in Phase 4.`;
}

const SAMPLE_TEXT = {
  "en-IN": "Hi, I'm AURA, your voice assistant.",
  "hi-IN": "नमस्ते, मैं AURA हूँ, आपकी वॉइस असिस्टेंट।",
};

// ----- persisted settings -----
const SETTINGS_KEY = "aura.settings";
const DEFAULT_SETTINGS = {
  language: "en-IN",
  wakeWordEnabled: false,
  rate: 1,
  voiceURIs: {}, // e.g. { "en-IN": "<voiceURI>", "hi-IN": "<voiceURI>" }
};

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const AssistantContext = createContext(null);

export function AssistantProvider({ children }) {
  const [settings, setSettings] = useState(loadSettings);
  const [messages, setMessages] = useState([WELCOME]);
  const [thinking, setThinking] = useState(false);

  const language = settings.language;

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      /* storage may be unavailable (private mode): ignore */
    }
  }, [settings]);

  const updateSettings = useCallback((patch) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const setLanguage = useCallback((lang) => updateSettings({ language: lang }), [updateSettings]);

  const setVoiceFor = useCallback((lang, voiceURI) => {
    setSettings((prev) => ({ ...prev, voiceURIs: { ...prev.voiceURIs, [lang]: voiceURI } }));
  }, []);

  // The hook needs a "what to do with a recognized command" function, but that
  // function needs the hook's speak(). A ref breaks the circle.
  const commandRef = useRef(() => {});

  const voice = useVoiceAssistant({
    language,
    voiceURIs: settings.voiceURIs,
    rate: settings.rate,
    onCommand: (text) => commandRef.current(text),
  });
  const {
    mode, interim, error, speaking, voices,
    startCommand, startWake, stopListening, speak, stopSpeaking, dismissError, clearError,
  } = voice;

  // Status is DERIVED from three sources, so it can never get out of sync
  const status = speaking
    ? STATUS.SPEAKING
    : thinking
      ? STATUS.THINKING
      : mode === "command"
        ? STATUS.LISTENING
        : STATUS.IDLE;

  // ----- chat -----
  const timers = useRef([]);
  const later = useCallback((fn, ms) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);
  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  useEffect(() => clearTimers, [clearTimers]);

  const addMessage = useCallback((role, text) => {
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), role, text }]);
  }, []);

  const sendMessage = useCallback(
    (raw) => {
      const text = raw.trim();
      if (!text || thinking) return;

      clearTimers();
      stopListening();
      stopSpeaking();
      addMessage("user", text);
      setThinking(true);

      later(() => {
        const reply = demoReply(language, text);
        addMessage("assistant", reply);
        setThinking(false);
        speak(reply);
      }, 1200);
    },
    [thinking, language, clearTimers, stopListening, stopSpeaking, addMessage, later, speak]
  );

  // Keep the ref pointing at the newest sendMessage
  useEffect(() => {
    commandRef.current = sendMessage;
  }, [sendMessage]);

  // ----- mic button -----
  const toggleMic = useCallback(() => {
    if (status === STATUS.SPEAKING) stopSpeaking();
    else if (status === STATUS.LISTENING) stopListening();
    else if (status === STATUS.IDLE) startCommand();
    // while THINKING we ignore clicks
  }, [status, stopSpeaking, stopListening, startCommand]);

  // ----- wake word: run it only while enabled AND the assistant is idle -----
  useEffect(() => {
    if (!settings.wakeWordEnabled) {
      if (mode === "wake") stopListening();
      return;
    }
    if (status === STATUS.IDLE) startWake();
    else if (mode === "wake") stopListening();
  }, [settings.wakeWordEnabled, status, mode, startWake, stopListening]);

  const setWakeWordEnabled = useCallback(
    (enabled) => {
      if (enabled) clearError(); // a deliberate click lets us retry after a failure
      updateSettings({ wakeWordEnabled: enabled });
    },
    [clearError, updateSettings]
  );

  const speakSample = useCallback((lang) => speak(SAMPLE_TEXT[lang]), [speak]);

  const newChat = useCallback(() => {
    clearTimers();
    stopListening();
    stopSpeaking();
    setThinking(false);
    setMessages([WELCOME]);
  }, [clearTimers, stopListening, stopSpeaking]);

  const value = useMemo(
    () => ({
      status,
      language,
      setLanguage,
      messages,
      sendMessage,
      toggleMic,
      newChat,
      settings,
      updateSettings,
      setVoiceFor,
      setWakeWordEnabled,
      voices,
      interim,
      error,
      dismissError,
      wakeListening: mode === "wake",
      speakSample,
      supported: { recognition: isRecognitionSupported, synthesis: isSynthesisSupported },
    }),
    [
      status, language, setLanguage, messages, sendMessage, toggleMic, newChat, settings,
      updateSettings, setVoiceFor, setWakeWordEnabled, voices, interim, error, dismissError,
      mode, speakSample,
    ]
  );

  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}

export function useAssistant() {
  const ctx = useContext(AssistantContext);
  if (!ctx) throw new Error("useAssistant must be used inside <AssistantProvider>");
  return ctx;
}