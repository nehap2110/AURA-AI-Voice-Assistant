// ---------- Support detection ----------
const RecognitionCtor =
  typeof window !== "undefined"
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : undefined;

export const isRecognitionSupported = Boolean(RecognitionCtor);

export const isSynthesisSupported =
  typeof window !== "undefined" &&
  "speechSynthesis" in window &&
  "SpeechSynthesisUtterance" in window;

// ---------- Speech recognition ----------
export function createRecognizer({ lang, continuous, interimResults }) {
  const rec = new RecognitionCtor();
  rec.lang = lang; // "en-IN" or "hi-IN"
  rec.continuous = continuous;
  rec.interimResults = interimResults;
  rec.maxAlternatives = 1;
  return rec;
}

// ---------- Wake word ----------
// Recognizers rarely write "AURA" the same way twice, so we accept common
// spellings in Latin and Devanagari. We avoid \b because it does not work
// with Devanagari characters; we use (^|space) and (space|end) instead.
const GREETINGS = ["hey", "hay", "hi", "hello", "okay", "ok", "हे", "हेय", "हाय", "हेलो", "हैलो"];
const NAMES = ["aura", "aora", "ora", "aara", "arra", "आरा", "औरा", "ऑरा", "ओरा", "आउरा", "अरा"];

const WAKE_REGEX = new RegExp(
  `(?:^|\\s)(?:${GREETINGS.join("|")})\\s*(?:${NAMES.join("|")})(?=\\s|$)`,
  "i"
);

/**
 * "hey aura open youtube" -> { matched: true, rest: "open youtube" }
 * "good morning"          -> { matched: false, rest: "" }
 */
export function matchWakeWord(text) {
  const cleaned = text
    .toLowerCase()
    .replace(/[.,!?;:।]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const match = WAKE_REGEX.exec(cleaned);
  if (!match) return { matched: false, rest: "" };

  const rest = cleaned.slice(match.index + match[0].length).trim();
  return { matched: true, rest };
}

// ---------- Voices ----------
// getVoices() is often empty on first call and fills in later.
// "voiceschanged" tells us when the list is ready.
export function watchVoices(callback) {
  if (!isSynthesisSupported) return () => {};
  const synth = window.speechSynthesis;
  const update = () => callback(synth.getVoices());
  update();
  synth.addEventListener("voiceschanged", update);
  return () => synth.removeEventListener("voiceschanged", update);
}

const normalizeLang = (lang) => lang.replace("_", "-").toLowerCase(); // Android uses hi_IN

export function pickVoice(voices, lang, voiceURI) {
  if (voiceURI) {
    const chosen = voices.find((v) => v.voiceURI === voiceURI);
    if (chosen) return chosen;
  }
  const wanted = normalizeLang(lang);
  const prefix = wanted.split("-")[0];
  return (
    voices.find((v) => normalizeLang(v.lang) === wanted) ||
    voices.find((v) => normalizeLang(v.lang).startsWith(prefix)) ||
    null
  );
}

export function voicesForLanguage(voices, lang) {
  const prefix = normalizeLang(lang).split("-")[0];
  return voices.filter((v) => normalizeLang(v.lang).startsWith(prefix));
}

// Devanagari characters mean the text should be read with a Hindi voice.
export function detectSpeechLang(text) {
  return /[\u0900-\u097F]/.test(text) ? "hi-IN" : "en-IN";
}

// ---------- Speech synthesis ----------
let activeToken = 0; // identifies the current speech job
let currentUtterance = null; // keeps a reference alive (Chrome can garbage-collect utterances mid-speech)

// Remove markdown symbols so they are not read aloud (useful once Gemini replies).
function cleanForSpeech(text) {
  return text.replace(/[*_`#>~]/g, " ").replace(/\s+/g, " ").trim();
}

// Chrome can cut off long utterances, so we speak sentence-sized chunks one by one.
function splitIntoChunks(text, maxLen = 180) {
  const sentences = text.match(/[^.!?।\n]+[.!?।]*\s*/g) || [text];
  const chunks = [];
  let current = "";
  for (const sentence of sentences) {
    if (current && (current + sentence).length > maxLen) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current += sentence;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

export function cancelSpeech() {
  activeToken++; // makes every pending callback of the old job ignore itself
  currentUtterance = null;
  if (isSynthesisSupported) window.speechSynthesis.cancel();
}

export function speakText(text, { lang, voice, rate = 1, onStart, onEnd, onError }) {
  if (!isSynthesisSupported) {
    onEnd?.();
    return;
  }

  const synth = window.speechSynthesis;
  const chunks = splitIntoChunks(cleanForSpeech(text));
  if (chunks.length === 0) {
    onEnd?.();
    return;
  }

  cancelSpeech();
  const token = activeToken;
  let index = 0;

  const speakNext = () => {
    if (token !== activeToken) return; // cancelled or replaced
    if (index >= chunks.length) {
      currentUtterance = null;
      onEnd?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(chunks[index]);
    utterance.lang = voice?.lang || lang;
    if (voice) utterance.voice = voice;
    utterance.rate = rate;

    if (index === 0) {
      utterance.onstart = () => {
        if (token === activeToken) onStart?.();
      };
    }
    utterance.onend = speakNext;
    utterance.onerror = (event) => {
      if (token !== activeToken) return;
      // cancel() itself triggers these two; they are not real errors
      if (event.error === "interrupted" || event.error === "canceled") return;
      onError?.(event.error);
      onEnd?.();
    };

    index += 1;
    currentUtterance = utterance;
    synth.speak(utterance);
  };

  speakNext();
}