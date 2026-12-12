import Link from "next/link";

export default function About() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <section style={{ textAlign: "center", background: "#fff", padding: "2rem 3rem", borderRadius: 16 }}>
        <h1 id="op-page">About Next page</h1>
        <Link href="/">Back</Link>
      </section>
    </main>
  );
}
