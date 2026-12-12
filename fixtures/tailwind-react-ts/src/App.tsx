import { useState } from "react";

type Feature = { title: string; body: string };

const features: Feature[] = [
  { title: "Design", body: "Utility classes compiled by Tailwind v4." },
  { title: "Develop", body: "Typed React components." },
  { title: "Deploy", body: "Vite dev server, run natively." },
];

export default function App() {
  const [count, setCount] = useState<number>(0);
  return (
    <main className="min-h-screen grid place-items-center bg-slate-950 p-8">
      <section className="w-full max-w-2xl rounded-2xl bg-white p-10 text-center shadow-xl">
        <img src="/bolt.svg" alt="" className="mx-auto h-12 w-12" />
        <h1 id="op-marker" className="mt-4 text-4xl font-bold text-[#7c3aed]">Tailwind React TS fixture</h1>
        <button
          id="op-button"
          className="mt-6 rounded-lg bg-violet-600 px-4 py-2 font-medium text-white hover:bg-violet-700"
          onClick={() => setCount((n) => n + 1)}
        >
          Increment
        </button>
        <p id="op-result" className="mt-4 text-slate-700">count: {count}</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="rounded-xl border border-slate-200 p-4 text-left">
              <h2 className="font-semibold">{f.title}</h2>
              <p className="text-sm text-slate-500">{f.body}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
