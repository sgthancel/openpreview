import express from "express";
import { createServer as createViteServer } from "vite";

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || "0.0.0.0";
const app = express();
app.use(express.json());

let clicks = 0;
app.get("/api/hello", (_req, res) => res.json({ message: "hello from express" }));
app.post("/api/click", (_req, res) => res.json({ count: ++clicks }));

const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
app.use(vite.middlewares);

app.listen(port, host, () => console.log(`Express + Vite listening on http://${host}:${port}`));
