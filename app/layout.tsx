import type { Metadata } from "next";
import { Geist_Mono, Instrument_Sans, Outfit } from "next/font/google";
import { APP_NAME, APP_POSITIONING, APP_PROMISE } from "@/lib/domain/constants";
import "./globals.css";

const sans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument-sans",
});

// Geometric display face chosen to echo the Camilot wordmark.
const display = Outfit({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-outfit",
});

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} — ${APP_POSITIONING}`,
    template: `%s · ${APP_NAME}`,
  },
  description:
    `${APP_PROMISE} ${APP_NAME} writes the influencer marketing strategy, recommends creators who fit it, and plans a first video within seven days of shortlist approval.`,
  applicationName: APP_NAME,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable} ${mono.variable} h-full antialiased`}>
      <body className="min-h-full bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}
