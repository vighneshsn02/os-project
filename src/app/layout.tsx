import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Banker's Algorithm Simulator | Deadlock Avoidance",
  description:
    "Interactive OS Deadlock Avoidance simulator for Dijkstra's Banker's Algorithm with step-by-step Safety & Resource-Request visualization.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
