import { Volume2, X } from "lucide-react";
import { useAssistant } from "../context/AssistantContext";
import { voicesForLanguage } from "../services/voiceService";

const LANGS = [
  { code: "en-IN", label: "English voice" },
  { code: "hi-IN", label: "Hindi voice" },
];

export default function Settings({ open, onClose }) {
  const {
    settings, updateSettings, setVoiceFor, setWakeWordEnabled,
    voices, speakSample, supported,
  } = useAssistant();

  if (!open) return null;

  return (
    <div className="settings" role="dialog" aria-label="Settings">
      <div className="settings__head">
        <span>Settings</span>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close settings">
          <X size={18} />
        </button>
      </div>

      <label className="switch-row">
        <span>
          Wake word “Hey AURA”
          <small className="field__hint">
            {supported.recognition
              ? "Keeps the mic open while this tab is open."
              : "Not supported in this browser."}
          </small>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={settings.wakeWordEnabled}
          disabled={!supported.recognition}
          onChange={(e) => setWakeWordEnabled(e.target.checked)}
        />
      </label>

      {LANGS.map(({ code, label }) => {
        const options = voicesForLanguage(voices, code);
        return (
          <div className="field" key={code}>
            <label htmlFor={`voice-${code}`}>{label}</label>
            <div className="field__row">
              <select
                id={`voice-${code}`}
                value={settings.voiceURIs[code] || ""}
                onChange={(e) => setVoiceFor(code, e.target.value)}
                disabled={!supported.synthesis}
              >
                <option value="">Auto (best match)</option>
                {options.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="icon-btn"
                onClick={() => speakSample(code)}
                aria-label={`Test ${label}`}
                title="Test voice"
                disabled={!supported.synthesis}
              >
                <Volume2 size={18} />
              </button>
            </div>
            {options.length === 0 && (
              <p className="field__hint">
                No voice found for this language on your device. Install a language voice pack in
                your operating system's speech settings.
              </p>
            )}
          </div>
        );
      })}

      <div className="field">
        <label htmlFor="rate">Speech speed: {settings.rate.toFixed(1)}×</label>
        <input
          id="rate"
          type="range"
          min="0.5"
          max="2"
          step="0.1"
          value={settings.rate}
          onChange={(e) => updateSettings({ rate: Number(e.target.value) })}
        />
      </div>
    </div>
  );
}