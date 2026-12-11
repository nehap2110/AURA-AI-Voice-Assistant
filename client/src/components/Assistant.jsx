import { useEffect, useState } from "react";
import { Menu, Sparkles } from "lucide-react";
import { useAssistant } from "../context/AssistantContext";
import { api } from "../services/api";
import VoiceOrb from "./VoiceOrb";
import Microphone from "./Microphone";
import ChatWindow from "./ChatWindow";
import ChatHistory from "./ChatHistory";

export default function Assistant() {
  const { status, language, setLanguage, messages, sendMessage, toggleMic, newChat } = useAssistant();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [online, setOnline] = useState(null); // null = checking, true/false = result

  // Keeps our Phase 1 health check alive as a small status dot
  useEffect(() => {
    api.health().then(() => setOnline(true)).catch(() => setOnline(false));
  }, []);

  return (
    <div className="app">
      <header className="header">
        <button type="button" className="icon-btn menu-btn" onClick={() => setSidebarOpen(true)} aria-label="Open history">
          <Menu size={22} />
        </button>

        <div className="brand">
          <Sparkles size={20} />
          <span>AURA</span>
        </div>

        <div className="header__right">
          <span
            className={`dot ${online === true ? "dot--ok" : online === false ? "dot--bad" : ""}`}
            title={online === true ? "Server online" : online === false ? "Server offline" : "Checking server"}
          />
          <select value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">
            <option value="en-IN">English</option>
            <option value="hi-IN">हिन्दी</option>
          </select>
        </div>
      </header>

      <div className="layout">
        <ChatHistory open={sidebarOpen} onClose={() => setSidebarOpen(false)} onNewChat={newChat} />

        <main className="stage">
          <VoiceOrb status={status} />
          <Microphone status={status} onClick={toggleMic} />
        </main>

        <ChatWindow messages={messages} status={status} onSend={sendMessage} />
      </div>
    </div>
  );
}