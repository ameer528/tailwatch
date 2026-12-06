import "./globals.css";
import Nav from "./Nav";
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
        <Nav />
        {children}
      </body>
    </html>
  );
}
