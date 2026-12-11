import { STATUS } from "../context/AssistantContext";

const BAR_COUNT = 28;

const LABELS = {
  [STATUS.IDLE]: "Say “Hey AURA” or tap the mic",
  [STATUS.LISTENING]: "Listening…",
  [STATUS.THINKING]: "Thinking…",
  [STATUS.SPEAKING]: "Speaking…",
};

export default function VoiceOrb({ status }) {
  return (
    <div className="orb-wrap">
      <div className="orb" data-status={status} aria-hidden="true">
        <span className="orb__ring orb__ring--outer" />
        <span className="orb__ring orb__ring--inner" />
        <span className="orb__core" />
      </div>

      <div className="waves" data-status={status} aria-hidden="true">
        {Array.from({ length: BAR_COUNT }, (_, i) => (
          <span key={i} className="waves__bar" style={{ "--i": i }} />
        ))}
      </div>

      <p className="orb-label" role="status" aria-live="polite">
        {LABELS[status]}
      </p>
    </div>
  );
}