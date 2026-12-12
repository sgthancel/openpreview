"use client";

import { useState } from "react";
import Link from "next/link";

export default function Home() {
  const [count, setCount] = useState(0);
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <section style={{ textAlign: "center", background: "#fff", padding: "2rem 3rem", borderRadius: 16 }}>
        <h1 id="op-marker" style={{ color: "rgb(22, 163, 74)" }}>Next App Router fixture</h1>
        <button id="op-button" onClick={() => setCount((n) => n + 1)}>Increment</button>
        <p id="op-result">count: {count}</p>
        <Link href="/about">About</Link>
      </section>
    </main>
  );
}
