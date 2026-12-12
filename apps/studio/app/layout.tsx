import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OpenPreview Studio — Universal Website Preview Engine",
  description: "Import any website project — folder, ZIP or GitHub repo — and OpenPreview runs its native dev server in an isolated sandbox and previews it live.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
