import Link from "next/link";
import "./globals.css";
import Nav from "./Nav";
import { LOGO_ICON, LOGO_FAVICON } from "../lib/logo";

const SITE = "https://tailwatch-psi.vercel.app";
const TITLE = "Tailwatch: which Solana tokens are real?";
const DESC =
  "Live new and trending Solana pools, scored for risk before you buy. Data by CoinGecko API.";

export const metadata = {
  metadataBase: new URL(SITE),
  title: TITLE,
  description: DESC,
  icons: { icon: LOGO_FAVICON, apple: LOGO_ICON },
  openGraph: { title: TITLE, description: DESC, url: SITE, siteName: "Tailwatch", type: "website" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC },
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
        <Nav />
        {children}
        <div className="pb-10 text-center text-xs">
          <Link href="/about" className="text-slate-400 underline">
            How the risk score works
          </Link>
        </div>
      </body>
    </html>
  );
}
