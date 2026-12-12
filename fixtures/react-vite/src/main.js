import React, { useState } from "react";
import { createRoot } from "react-dom/client";

function App() {
  const [count, setCount] = useState(0);
  return React.createElement(
    "main",
    { style: { fontFamily: "system-ui, sans-serif", minHeight: "100vh", display: "grid", placeItems: "center", background: "#eff6ff", margin: 0 } },
    React.createElement("section", { style: { textAlign: "center", background: "#fff", padding: "2rem 3rem", borderRadius: 16 } },
      React.createElement("h1", { id: "op-marker", style: { color: "rgb(37, 99, 235)" } }, "React Vite fixture"),
      React.createElement("button", { id: "op-button", onClick: () => setCount((n) => n + 1) }, "Increment"),
      React.createElement("p", { id: "op-result" }, "count: " + count),
    ),
  );
}

createRoot(document.getElementById("root")).render(React.createElement(App));
