import type { Metadata } from "next";
import { SessionNav } from "@/components/cadence/session-nav";
import { Geist_Mono, Instrument_Sans, Instrument_Serif } from "next/font/google";
import "./globals.css";

const sans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument-sans",
});

const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument-serif",
});

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  title: {
    default: "Cadence — Influencer strategy, then the right creators",
    template: "%s · Cadence",
  },
  description:
    "Tell Cadence your product, goal, and budget. Get an influencer marketing strategy, a creator shortlist, and a seven-day path to the first video.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${mono.variable} h-full antialiased`}>
      <body className="min-h-full bg-background text-foreground">
        <SessionNav />
        {children}
      </body>
    </html>
  );
}
