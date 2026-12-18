import type { Metadata, Viewport } from "next";
import { THEME } from "@/lib/map/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "LibWestern",
  description: "Estimates of where to find a study seat at Western University right now.",
};

// No page zoom: the map zooms itself. Keyboard browser zoom still works, and the layout copes with it.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: THEME.bg,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
