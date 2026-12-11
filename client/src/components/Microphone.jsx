import { Mic, Square, Loader2 } from "lucide-react";
import { STATUS } from "../context/AssistantContext";

export default function Microphone({ status, onClick }) {
  const isThinking = status === STATUS.THINKING;
  const isActive = status === STATUS.LISTENING || status === STATUS.SPEAKING;

  const label = isActive ? "Stop" : isThinking ? "Thinking" : "Start listening";

  return (
    <button
      type="button"
      className={`mic ${isActive ? "mic--active" : ""}`}
      onClick={onClick}
      disabled={isThinking}
      aria-label={label}
      title={label}
    >
      {isThinking ? (
        <Loader2 className="spin" size={28} />
      ) : isActive ? (
        <Square size={26} fill="currentColor" />
      ) : (
        <Mic size={28} />
      )}
    </button>
  );
}