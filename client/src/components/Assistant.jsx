import { useEffect, useState } from "react";
import { Menu, Settings as SettingsIcon, Sparkles, X } from "lucide-react";
import { useAssistant } from "../context/AssistantContext";
import { api } from "../services/api";
import VoiceOrb from "./VoiceOrb";
import Microphone from "./Microphone";
import ChatWindow from "./ChatWindow";
import ChatHistory from "./ChatHistory";
import Settings from "./Settings";

export default function Assistant() {
  const {
    status, language, setLanguage, messages, sendMessage, toggleMic, newChat,
    interim, error, dismissError, wakeListening, supported,
  } = useAssistant();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [online, setOnline] = useState(null); // null = checking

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
          <button type="button" className="icon-btn" onClick={() => setSettingsOpen((o) => !o)} aria-label="Settings">
            <SettingsIcon size={20} />
          </button>
        </div>
      </header>

      <Settings open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      <div className="layout">
        <ChatHistory open={sidebarOpen} onClose={() => setSidebarOpen(false)} onNewChat={newChat} />

        <main className="stage">
          <VoiceOrb status={status} wakeListening={wakeListening} />

          {/* Live text of what the microphone is hearing */}
          <p className="transcript" aria-live="polite">{interim}</p>

          <Microphone status={status} onClick={toggleMic} />

          {error && (
            <div className="alert" role="alert">
              <span>{error}</span>
              <button type="button" onClick={dismissError} aria-label="Dismiss">
                <X size={16} />
              </button>
            </div>
          )}

          {!supported.recognition && (
            <div className="alert" role="alert">
              Voice input is not supported in this browser. Use Chrome or Edge, or type your messages.
            </div>
          )}
        </main>

        <ChatWindow messages={messages} status={status} onSend={sendMessage} />
      </div>
    </div>
  );
}