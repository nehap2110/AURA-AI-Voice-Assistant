import { MessageSquarePlus, MessageSquare, X } from "lucide-react";

// Placeholder data. Phase 4 loads real conversations from MongoDB.
const MOCK_HISTORY = [
  "Explain React hooks",
  "DSA: two-sum approach",
  "Plan my study schedule",
];

export default function ChatHistory({ open, onClose, onNewChat }) {
  return (
    <>
      {open && <div className="backdrop" onClick={onClose} />}
      <aside className={`sidebar ${open ? "sidebar--open" : ""}`} aria-label="Conversation history">
        <div className="sidebar__top">
          <button type="button" className="btn-new" onClick={() => { onNewChat(); onClose(); }}>
            <MessageSquarePlus size={18} /> New chat
          </button>
          <button type="button" className="icon-btn sidebar__close" onClick={onClose} aria-label="Close sidebar">
            <X size={20} />
          </button>
        </div>

        <p className="sidebar__title">Recent</p>
        <ul className="history">
          {MOCK_HISTORY.map((title) => (
            <li key={title}>
              <button type="button" className="history__item">
                <MessageSquare size={16} /> <span>{title}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
    </>
  );
}