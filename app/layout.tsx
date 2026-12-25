import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { THEME } from "@/lib/map/theme";
import "./globals.css";

// Variable weight and width: the condensed widths set the map labels.
const archivo = Archivo({
  axes: ["wdth"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-archivo",
});

export const metadata: Metadata = {
  // The address the site ends up at, so a shared link's picture needs no redirect.
  metadataBase: new URL("https://www.libwestern.com"),
  title: { default: "LibWestern", template: "%s | LibWestern" },
  description: "See where you're likely to find a study seat at Western University right now, on a 3D map of campus.",
  // Next fills in each page's own title and description, and the image from app/opengraph-image.png.
  openGraph: { type: "website", siteName: "LibWestern", locale: "en_CA" },
  twitter: { card: "summary_large_image" },
};

// Every page can be pinch-zoomed (the All spots page is the map's accessible alternative); the map page alone turns
// page zoom off in its own viewport export (app/page.tsx).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: THEME.bg,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={archivo.variable}>
      <body>{children}</body>
    </html>
  );
}
