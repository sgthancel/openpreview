export const metadata = { title: "Next.js App Router" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#f0fdf4" }}>{children}</body>
    </html>
  );
}
