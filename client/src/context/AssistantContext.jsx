import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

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

// Phase 2 only: placeholder replies. Phase 4 replaces these with Gemini.
const DEMO_REPLIES = {
  "en-IN": "This is a demo reply. In Phase 4, Gemini will answer here.",
  "hi-IN": "यह एक डेमो जवाब है। फेज़ 4 में यहाँ Gemini जवाब देगा।",
};

const AssistantContext = createContext(null);

export function AssistantProvider({ children }) {
  const [status, setStatus] = useState(STATUS.IDLE);
  const [language, setLanguage] = useState("en-IN");
  const [messages, setMessages] = useState([WELCOME]);

  // Holds pending setTimeout ids so we can cancel them (e.g. when the user presses stop)
  const timers = useRef([]);

  const later = useCallback((fn, ms) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  // Cancel timers if the provider unmounts
  useEffect(() => clearTimers, [clearTimers]);

  const addMessage = useCallback((role, text) => {
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), role, text }]);
  }, []);

  const sendMessage = useCallback(
    (raw) => {
      const text = raw.trim();
      if (!text) return;

      clearTimers();
      addMessage("user", text);
      setStatus(STATUS.THINKING);

      later(() => {
        addMessage("assistant", DEMO_REPLIES[language]);
        setStatus(STATUS.SPEAKING);
        later(() => setStatus(STATUS.IDLE), 2500);
      }, 1200);
    },
    [addMessage, clearTimers, language, later]
  );

  const startListening = useCallback(() => {
    clearTimers();
    setStatus(STATUS.LISTENING);
    // Fake "recognized speech" after 3 seconds
    later(() => sendMessage("Demo voice command"), 3000);
  }, [clearTimers, later, sendMessage]);

  const stop = useCallback(() => {
    clearTimers();
    setStatus(STATUS.IDLE);
  }, [clearTimers]);

  const toggleMic = useCallback(() => {
    if (status === STATUS.IDLE) startListening();
    else if (status === STATUS.LISTENING || status === STATUS.SPEAKING) stop();
    // while THINKING we ignore clicks
  }, [status, startListening, stop]);

  const newChat = useCallback(() => {
    clearTimers();
    setStatus(STATUS.IDLE);
    setMessages([WELCOME]);
  }, [clearTimers]);

  const value = useMemo(
    () => ({ status, language, setLanguage, messages, sendMessage, toggleMic, newChat }),
    [status, language, messages, sendMessage, toggleMic, newChat]
  );

  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}

export function useAssistant() {
  const ctx = useContext(AssistantContext);
  if (!ctx) throw new Error("useAssistant must be used inside <AssistantProvider>");
  return ctx;
}