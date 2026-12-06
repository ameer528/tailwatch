// Server-side only. The API key lives in the COINGECKO_API_KEY environment variable.
import { getScoredPools } from "../../../lib/cg";

export const maxDuration = 30;

export async function GET(request) {
  const mode = new URL(request.url).searchParams.get("mode") === "trending" ? "trending" : "new";
  try {
    const pools = await getScoredPools(mode);
    return Response.json({ pools, source: "CoinGecko API", fetchedAt: new Date().toISOString() });
  } catch (e) {
    return Response.json({ error: e.message || "Could not reach CoinGecko." }, { status: 502 });
  }
}
