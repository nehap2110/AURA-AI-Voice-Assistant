import { useEffect, useRef, useState } from "react";
import { SendHorizontal } from "lucide-react";
import { STATUS } from "../context/AssistantContext";

export default function ChatWindow({ messages, status, onSend }) {
  const [draft, setDraft] = useState("");
  const endRef = useRef(null);

  // Scroll to the newest message whenever the list or status changes
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!draft.trim() || status === STATUS.THINKING) return;
    onSend(draft);
    setDraft("");
  };

  return (
    <section className="chat" aria-label="Conversation">
      <div className="chat__messages" role="log" aria-live="polite">
        {messages.map((m) => (
          <div key={m.id} className={`bubble bubble--${m.role}`}>
            {m.text}
          </div>
        ))}

        {status === STATUS.THINKING && (
          <div className="bubble bubble--assistant typing" aria-label="AURA is thinking">
            <span /> <span /> <span />
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form className="chat__input" onSubmit={handleSubmit}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type a message…"
          aria-label="Message"
        />
        <button type="submit" aria-label="Send" disabled={!draft.trim() || status === STATUS.THINKING}>
          <SendHorizontal size={20} />
        </button>
      </form>
    </section>
  );
}