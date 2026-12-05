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
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
