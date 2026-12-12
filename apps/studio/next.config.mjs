import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    "@openverb/preview-core",
    "@openverb/preview-detector",
    "@openverb/preview-importer",
    "@openverb/preview-react",
    "@openverb/preview-runtime",
  ],
  serverExternalPackages: ["@vercel/sandbox"],
  outputFileTracingRoot: path.join(here, "../.."),
  outputFileTracingIncludes: {
    "/api/fixtures": ["../../fixtures/**/*"],
    "/api/agent-prompt": ["../../fixtures/community/AGENT_PROMPT.md"],
  },
};

export default nextConfig;
