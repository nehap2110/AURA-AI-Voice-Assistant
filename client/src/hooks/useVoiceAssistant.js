import { useCallback, useEffect, useRef, useState } from "react";
import {
  cancelSpeech,
  createRecognizer,
  detectSpeechLang,
  isRecognitionSupported,
  matchWakeWord,
  pickVoice,
  speakText,
  watchVoices,
} from "../services/voiceService";

const RESTART_DELAY_MS = 400;
const MAX_QUICK_ENDS = 5; // wake sessions that die within 1s, 5 times in a row = give up

export function useVoiceAssistant({ language, voiceURIs, rate, onCommand }) {
  const [mode, setMode] = useState("off"); // "off" | "wake" | "command"
  const [interim, setInterim] = useState("");
  const [error, setError] = useState(null);
  const [speaking, setSpeaking] = useState(false);
  const [voices, setVoices] = useState([]);

  const recognizerRef = useRef(null); // the ONE current recognizer
  const modeRef = useRef("off"); // same as `mode`, but readable inside callbacks
  const blockedRef = useRef(false); // true after a fatal error: stops auto-restart loops
  const restartTimerRef = useRef(null);
  const quickEndsRef = useRef(0);

  // Always holds the newest props, so long-lived callbacks never use stale values
  const latest = useRef({ language, voiceURIs, rate, onCommand, voices });
  useEffect(() => {
    latest.current = { language, voiceURIs, rate, onCommand, voices };
  });

  const changeMode = useCallback((next) => {
    modeRef.current = next;
    setMode(next);
  }, []);

  // Stops and forgets the current recognizer. Setting the ref to null first makes
  // all of its remaining events look "stale", so their handlers ignore them.
  const teardown = useCallback(() => {
    clearTimeout(restartTimerRef.current);
    const rec = recognizerRef.current;
    recognizerRef.current = null;
    if (rec) {
      try {
        rec.abort();
      } catch {
        /* already stopped */
      }
    }
  }, []);

  const start = useCallback(
    function start(nextMode) {
      if (!isRecognitionSupported) return;
      teardown();

      const rec = createRecognizer({
        lang: latest.current.language,
        continuous: nextMode === "wake",
        interimResults: nextMode === "command",
      });
      recognizerRef.current = rec;
      changeMode(nextMode);
      setInterim("");

      const startedAt = Date.now();
      let handled = false; // each recognizer may deliver at most one command

      const isCurrent = () => recognizerRef.current === rec;

      const deliver = (text) => {
        handled = true;
        teardown();
        changeMode("off");
        setInterim("");
        setError(null);
        latest.current.onCommand?.(text);
      };

      const fail = (message) => {
        blockedRef.current = true;
        teardown();
        changeMode("off");
        setInterim("");
        setError(message);
      };

      rec.onresult = (event) => {
        if (!isCurrent() || handled) return;

        let interimText = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0].transcript.trim();

          if (!result.isFinal) {
            interimText += `${text} `;
            continue;
          }
          if (!text) continue;

          if (nextMode === "wake") {
            const { matched, rest } = matchWakeWord(text);
            if (!matched) continue; // ordinary speech: ignore silently
            if (rest) deliver(rest); // "Hey AURA open YouTube" in one breath
            else start("command"); // just "Hey AURA": now listen for the command
            return;
          }

          deliver(text); // command mode: final sentence
          return;
        }

        if (nextMode === "command") setInterim(interimText.trim());
      };

      rec.onerror = (event) => {
        if (!isCurrent()) return;
        switch (event.error) {
          case "no-speech": // normal: silence. onend decides what happens next
          case "aborted": // we called abort() ourselves
            return;
          case "not-allowed":
          case "service-not-allowed":
            fail("Microphone access is blocked. Allow it in your browser's site settings, then tap the mic.");
            return;
          case "audio-capture":
            fail("No microphone was found. Connect one and try again.");
            return;
          case "network":
            fail("Speech recognition needs an internet connection (and does not work in Brave).");
            return;
          case "language-not-supported":
            fail("This browser does not support the selected language for voice input.");
            return;
          default:
            fail(`Speech recognition error: ${event.error}`);
        }
      };

      rec.onend = () => {
        if (!isCurrent()) return; // we ended it on purpose, or it is stale
        recognizerRef.current = null;

        if (nextMode === "wake") {
          // Browsers end long sessions on their own, so we restart. Sessions that die
          // instantly several times in a row mean something is wrong (e.g. mic in use).
          quickEndsRef.current = Date.now() - startedAt < 1000 ? quickEndsRef.current + 1 : 0;
          if (quickEndsRef.current >= MAX_QUICK_ENDS) {
            quickEndsRef.current = 0;
            fail("Wake-word listening keeps stopping. Make sure no other app is using the microphone.");
            return;
          }
          restartTimerRef.current = setTimeout(() => {
            if (modeRef.current === "wake" && !recognizerRef.current) start("wake");
          }, RESTART_DELAY_MS);
        } else {
          // command session ended with nothing recognized
          changeMode("off");
          setInterim("");
          setError("I didn't catch that. Tap the mic and try again.");
        }
      };

      try {
        rec.start();
      } catch {
        fail("Could not start the microphone. Please try again.");
      }
    },
    [teardown, changeMode]
  );

  // ----- public controls -----
  const startCommand = useCallback(() => {
    if (!isRecognitionSupported) {
      setError("Voice input is not supported in this browser. Use Chrome or Edge, or type instead.");
      return;
    }
    blockedRef.current = false;
    setError(null);
    cancelSpeech();
    setSpeaking(false);
    start("command");
  }, [start]);

  const startWake = useCallback(() => {
    if (!isRecognitionSupported || blockedRef.current) return;
    if (modeRef.current === "wake") return; // already running
    start("wake");
  }, [start]);

  const stopListening = useCallback(() => {
    teardown();
    changeMode("off");
    setInterim("");
  }, [teardown, changeMode]);

  const speak = useCallback(
    (text) => {
      const { voiceURIs: uris, rate: speed, voices: list } = latest.current;
      stopListening(); // the mic must be off while we talk, or we would hear ourselves

      const lang = detectSpeechLang(text);
      const voice = pickVoice(list, lang, uris?.[lang]);

      setSpeaking(true);
      speakText(text, {
        lang,
        voice,
        rate: speed,
        onEnd: () => setSpeaking(false),
        onError: (code) =>
          setError(
            code === "not-allowed"
              ? "The browser blocked speech. Click anywhere on the page, then try again."
              : `Speech error: ${code}`
          ),
      });
    },
    [stopListening]
  );

  const stopSpeaking = useCallback(() => {
    cancelSpeech();
    setSpeaking(false);
  }, []);

  const dismissError = useCallback(() => setError(null), []);
  const clearError = useCallback(() => {
    blockedRef.current = false;
    setError(null);
  }, []);

  // ----- effects -----
  useEffect(() => watchVoices(setVoices), []);

  // Language changed while listening: restart so the new language takes effect
  useEffect(() => {
    if (modeRef.current !== "off") start(modeRef.current);
  }, [language, start]);

  // Cleanup on unmount
  useEffect(
    () => () => {
      teardown();
      cancelSpeech();
      modeRef.current = "off";
    },
    [teardown]
  );

  return {
    mode,
    interim,
    error,
    speaking,
    voices,
    startCommand,
    startWake,
    stopListening,
    speak,
    stopSpeaking,
    dismissError,
    clearError,
  };
}