import Link from "next/link";
import "./globals.css";
import { LOGO_ICON, LOGO_FAVICON } from "../lib/logo";

export const metadata = {
  title: "Tailwatch: which Solana tokens are real?",
  description:
    "Live new and trending Solana pools, scored for risk before you buy. Data by CoinGecko API.",
  icons: { icon: LOGO_FAVICON, apple: LOGO_ICON },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0c1014",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <nav className="sticky top-0 z-10 border-b border-white/10 bg-[#0c1014]/90 backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-2.5">
            <Link href="/" className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO_ICON} alt="" width={32} height={32} className="h-8 w-8" />
              <span className="text-lg font-semibold tracking-tight text-white">tailwatch</span>
            </Link>
            <div className="flex items-center gap-4 text-sm text-slate-300">
              <Link href="/">Feed</Link>
              <Link href="/ask">Ask</Link>
              <Link href="/digest">Digest</Link>
            </div>
          </div>
        </nav>
        {children}
      </body>
    </html>
  );
    }
