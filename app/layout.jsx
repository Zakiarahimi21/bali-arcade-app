import { headers } from "next/headers";
import Script from "next/script";
import "../style.css";
import "./auth.css";

export const metadata = {
  title: "BALI - ARCADE | Indoor Map",
  description: "Explore the BALI - ARCADE indoor mall map.",
};

export default async function RootLayout({ children }) {
  // The middleware creates a fresh CSP nonce for every request.
  const nonce = (await headers()).get("x-nonce") || undefined;

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@600&display=swap"
          rel="stylesheet"
        />
        <link
          rel="stylesheet"
          href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
          integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="
          crossOrigin=""
        />
      </head>
      <body>
        <Script
          src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
          integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="
          strategy="beforeInteractive"
          nonce={nonce}
          crossOrigin=""
        />
        {children}
      </body>
    </html>
  );
}
