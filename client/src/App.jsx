import "./App.css";
import { AssistantProvider } from "./context/AssistantContext";
import Assistant from "./components/Assistant";

export default function App() {
  return (
    <AssistantProvider>
      <Assistant />
    </AssistantProvider>
  );
}