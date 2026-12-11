import { useEffect, useState } from "react";
import { api } from "./services/api";

function App() {
  const [status, setStatus] = useState({ loading: true, error: null, data: null });

  useEffect(() => {
    api
      .health()
      .then((data) => setStatus({ loading: false, error: null, data }))
      .catch((err) => setStatus({ loading: false, error: err.message, data: null }));
  }, []);

  return (
    <div style={{ fontFamily: "sans-serif", padding: 32 }}>
      <h1>AURA</h1>
      {status.loading && <p>Checking backend…</p>}
      {status.error && <p style={{ color: "crimson" }}>Error: {status.error}</p>}
      {status.data && (
        <ul>
          <li>Backend: {status.data.message}</li>
          <li>Database: {status.data.database}</li>
          <li>Server time: {status.data.time}</li>
        </ul>
      )}
    </div>
  );
}

export default App;