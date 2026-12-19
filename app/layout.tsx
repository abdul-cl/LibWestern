import type { Metadata, Viewport } from "next";
import { THEME } from "@/lib/map/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "LibWestern",
  description: "Estimates of where to find a study seat at Western University right now.",
};

// Every page can be pinch-zoomed (the /check data table is the map's accessible alternative); the map page alone turns
// page zoom off in its own viewport export (app/page.tsx).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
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
