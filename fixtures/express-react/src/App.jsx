import { useEffect, useState } from "react";

export default function App() {
  const [message, setMessage] = useState("loading…");
  const [count, setCount] = useState(0);

  useEffect(() => {
    fetch("/api/hello").then((r) => r.json()).then((d) => setMessage(d.message)).catch(() => setMessage("api error"));
  }, []);

  async function click() {
    const r = await fetch("/api/click", { method: "POST" });
    setCount((await r.json()).count);
  }

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", margin: 0, fontFamily: "system-ui, sans-serif", background: "#fefce8" }}>
      <section style={{ textAlign: "center", background: "#fff", padding: "2rem 3rem", borderRadius: 16 }}>
        <h1 id="op-marker" style={{ color: "rgb(202, 138, 4)" }}>Express React fixture</h1>
        <p id="op-api">{message}</p>
        <button id="op-button" onClick={click}>Increment on server</button>
        <p id="op-result">count: {count}</p>
      </section>
    </main>
  );
}
