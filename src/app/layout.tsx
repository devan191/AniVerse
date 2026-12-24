import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { preconnect } from "react-dom";
import { BrokenPictures } from "@/components/broken-pictures";
import { CardLight } from "@/components/card-light";
import { JapaneseFont } from "@/components/japanese-font";
import { MEDIA_HOST } from "@/lib/media";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

// The stand-ins shown until these arrive are in globals.css, one for each weight.
const zen = localFont({
  src: [
    { path: "./fonts/zen-latin-400.woff2", weight: "400" },
    { path: "./fonts/zen-latin-700.woff2", weight: "700" },
    { path: "./fonts/zen-latin-900.woff2", weight: "900" },
  ],
  variable: "--font-zen",
  display: "swap",
  adjustFontFallback: false,
});

const dela = localFont({ src: "./fonts/dela-latin.woff2", variable: "--font-dela", display: "swap", adjustFontFallback: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: every anime, rated and explained`, template: `%s | ${SITE_NAME}` },
  description: "Ratings, reviews, trailers, episodes, release timelines and where to watch, for thousands of anime.",
  openGraph: { siteName: SITE_NAME, type: "website" },
};

export const viewport: Viewport = { themeColor: "#000000", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  if (MEDIA_HOST.startsWith("https:")) preconnect(MEDIA_HOST);
  return (
    // MainPictureFirst marks this element before React arrives.
    <html lang="en" className={`${zen.variable} ${dela.variable}`} suppressHydrationWarning>
      <body>
        {children}
        <JapaneseFont />
        <CardLight />
        <BrokenPictures />
      </body>
    </html>
  );
}
