import Link from "next/link";
import "./globals.css";

export const metadata = {
  title: "Tailwatch: which Solana tokens are real?",
  description:
    "Live new and trending Solana pools, scored for risk before you buy. Data by CoinGecko API.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <nav className="sticky top-0 z-10 border-b border-white/10 bg-[#0c1014]/90 backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center gap-5 px-4 py-3 text-sm">
            <Link href="/" className="font-bold text-teal-300">
              Tailwatch
            </Link>
            <Link href="/" className="text-slate-300">
              Feed
            </Link>
            <Link href="/ask" className="text-slate-300">
              Ask
            </Link>
            <Link href="/digest" className="text-slate-300">
              Digest
            </Link>
          </div>
        </nav>
        {children}
      </body>
    </html>
  );
}
