import "@fontsource-variable/archivo/wdth.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://airlens-pk.vercel.app"),
  title: "AirLens PK",
  description: "How far can we trust the smog numbers for Lahore and Islamabad? Daily PM2.5 since 2019, with every gap shown.",
};

export const viewport: Viewport = { colorScheme: "dark", themeColor: "#150f26" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
