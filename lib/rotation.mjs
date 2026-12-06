export const SOLANA_SECTORS = [
  {
    id: "defi",
    name: "DeFi & DEX",
    color: "#10b981",
    ids: ["jupiter-exchange-solana", "raydium", "orca", "jito-governance-token", "kamino", "drift-protocol"],
  },
  {
    id: "depin",
    name: "DePIN & Infra",
    color: "#3b82f6",
    ids: ["render-token", "helium", "hivemapper", "nosana", "pyth-network", "wormhole"],
  },
  {
    id: "ai",
    name: "AI & Agents",
    color: "#8b5cf6",
    ids: ["grass", "io", "griffain", "ai16z", "goatseus-maximus", "zerebro"],
  },
  {
    id: "meme",
    name: "Memecoins",
    color: "#f59e0b",
    ids: ["bonk", "dogwifcoin", "pudgy-penguins", "popcat", "cat-in-a-dogs-world", "fartcoin"],
  },
  {
    id: "rwa_lst",
    name: "LST & RWA",
    color: "#ec4899",
    ids: ["jito-staked-sol", "marinade-staked-sol", "ondo-finance", "msol"],
  },
];

export function computeSectorRotation(coins) {
  const byId = new Map((coins || []).map((c) => [c.id, c]));
  const sol = byId.get("solana") || null;
  const sol7d = Number(sol?.price_change_percentage_7d_in_currency ?? 0);
  const sol24h = Number(sol?.price_change_percentage_24h ?? 0);

  const rawSectors = SOLANA_SECTORS.map((sec) => {
    const members = sec.ids
      .map((id) => byId.get(id))
      .filter((c) => c && Number(c.market_cap) > 0);

    let mcapNow = 0;
    let mcap7dAgo = 0;
    let vol24h = 0;
    let weighted24hNum = 0;

    const enrichedMembers = members.map((c) => {
      const mcap = Number(c.market_cap || 0);
      const chg7d = Number(c.price_change_percentage_7d_in_currency ?? 0);
      const chg24h = Number(c.price_change_percentage_24h ?? 0);
      const prevMcap = chg7d > -99 ? mcap / (1 + chg7d / 100) : mcap;
      mcapNow += mcap;
      mcap7dAgo += prevMcap;
      vol24h += Number(c.total_volume || 0);
      weighted24hNum += mcap * chg24h;
      return {
        id: c.id,
        symbol: String(c.symbol || "").toUpperCase(),
        name: c.name,
        priceUsd: Number(c.current_price || 0),
        mcapUsd: mcap,
        vol24hUsd: Number(c.total_volume || 0),
        change24hPct: chg24h,
        change7dPct: chg7d,
        relVsSol7dPct: chg7d - sol7d,
        sparkline: c.sparkline_in_7d?.price || [],
      };
    });

    const change7dPct = mcap7dAgo > 0 ? ((mcapNow - mcap7dAgo) / mcap7dAgo) * 100 : 0;
    const change24hPct = mcapNow > 0 ? weighted24hNum / mcapNow : 0;
    const turnoverPct = mcapNow > 0 ? (vol24h / mcapNow) * 100 : 0;
    enrichedMembers.sort((a, b) => b.change7dPct - a.change7dPct);

    return {
      id: sec.id,
      name: sec.name,
      color: sec.color,
      memberCount: enrichedMembers.length,
      mcapNow,
      mcap7dAgo,
      vol24h,
      change24hPct,
      change7dPct,
      relVsSol7dPct: change7dPct - sol7d,
      turnoverPct,
      topLeader: enrichedMembers[0] || null,
      topLaggard: enrichedMembers[enrichedMembers.length - 1] || null,
      members: enrichedMembers,
    };
  }).filter((s) => s.memberCount > 0);

  const totalNow = rawSectors.reduce((a, s) => a + s.mcapNow, 0);
  const total7dAgo = rawSectors.reduce((a, s) => a + s.mcap7dAgo, 0);

  const sectors = rawSectors
    .map((s) => {
      const shareNowPct = totalNow > 0 ? (s.mcapNow / totalNow) * 100 : 0;
      const share7dAgoPct = total7dAgo > 0 ? (s.mcap7dAgo / total7dAgo) * 100 : 0;
      const shareShiftBps = Math.round((shareNowPct - share7dAgoPct) * 100);
      return { ...s, shareNowPct, share7dAgoPct, shareShiftBps };
    })
    .sort((a, b) => b.shareShiftBps - a.shareShiftBps);

  const weeklyNoteMarkdown = buildWeeklyNote({ sol, sol7d, sol24h, totalNow, sectors });

  return {
    generatedAt: new Date().toISOString(),
    benchmark: {
      symbol: "SOL",
      priceUsd: Number(sol?.current_price || 0),
      mcapUsd: Number(sol?.market_cap || 0),
      change24hPct: sol24h,
      change7dPct: sol7d,
    },
    totalTrackedSectorMcapUsd: totalNow,
    sectors,
    weeklyNoteMarkdown,
  };
}

function fmtB(n) {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  return `$${Math.round(n).toLocaleString()}`;
}

export function buildWeeklyNote({ sol, sol7d, sol24h, totalNow, sectors }) {
  const dateStr = new Date().toISOString().slice(0, 10);
  const gainer = sectors[0];
  const loser = sectors[sectors.length - 1];
  const highestTurnover = [...sectors].sort((a, b) => b.turnoverPct - a.turnoverPct)[0];

  const lines = [
    `# Solana Narrative Rotation — Weekly Data Note (${dateStr})`,
    ``,
    `**Benchmark:** SOL trades at **$${Number(sol?.current_price || 0).toFixed(2)}** (${sol24h >= 0 ? "+" : ""}${sol24h.toFixed(1)}% 24h | ${sol7d >= 0 ? "+" : ""}${sol7d.toFixed(1)}% 7d). Total tracked Solana ecosystem sector market cap stands at **${fmtB(totalNow)}** across ${sectors.length} narratives.`,
    ``,
  ];

  if (gainer && loser) {
    lines.push(
      `## Key Rotation Insight`,
      `- **Strongest Market-Share Gainer:** **${gainer.name}** (${gainer.shareShiftBps >= 0 ? "+" : ""}${gainer.shareShiftBps} bps WoW to ${gainer.shareNowPct.toFixed(1)}% share; 7d ${gainer.change7dPct >= 0 ? "+" : ""}${gainer.change7dPct.toFixed(1)}%, **${gainer.relVsSol7dPct >= 0 ? "+" : ""}${gainer.relVsSol7dPct.toFixed(1)}% vs SOL**). Sector leader: **$${gainer.topLeader?.symbol}** (${gainer.topLeader?.change7dPct >= 0 ? "+" : ""}${gainer.topLeader?.change7dPct.toFixed(1)}% 7d).`,
      `- **Sharpest Market-Share Outflow:** **${loser.name}** (${loser.shareShiftBps >= 0 ? "+" : ""}${loser.shareShiftBps} bps WoW to ${loser.shareNowPct.toFixed(1)}% share; 7d ${loser.change7dPct >= 0 ? "+" : ""}${loser.change7dPct.toFixed(1)}%).`,
      `- **Highest Capital Velocity (24h Vol / MCap):** **${highestTurnover.name}** turning over **${highestTurnover.turnoverPct.toFixed(1)}%** of its market cap in 24h (${fmtB(highestTurnover.vol24h)} volume).`,
      ``,
      `## Sector Breakdown (Live CoinGecko API)`,
      `| Sector | Market Cap | Share | 7d Share Shift | 7d Perf | Rel vs SOL | 24h Vol/MCap |`,
      `|---|---:|---:|---:|---:|---:|---:|`
    );
    for (const s of sectors) {
      lines.push(
        `| ${s.name} | ${fmtB(s.mcapNow)} | ${s.shareNowPct.toFixed(1)}% | ${s.shareShiftBps >= 0 ? "+" : ""}${s.shareShiftBps} bps | ${s.change7dPct >= 0 ? "+" : ""}${s.change7dPct.toFixed(1)}% | ${s.relVsSol7dPct >= 0 ? "+" : ""}${s.relVsSol7dPct.toFixed(1)}% | ${s.turnoverPct.toFixed(1)}% |`
      );
    }
    lines.push(``, `_Source: Live CoinGecko Markets API via SolSector Pulse (https://baesy2.github.io/sol-sector-pulse/)_`);
  }
  return lines.join("\n");
}

export async function fetchLiveSolanaSectorRotation() {
  const allIds = ["solana", ...new Set(SOLANA_SECTORS.flatMap((s) => s.ids))];
  const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${allIds.join(",")}&order=market_cap_desc&per_page=100&page=1&sparkline=true&price_change_percentage=24h,7d`;
  const headers = { Accept: "application/json", "User-Agent": "SolSectorPulse/1.0" };
  if (process.env.COINGECKO_API_KEY) headers["x-cg-pro-api-key"] = process.env.COINGECKO_API_KEY;
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status}`);
  const coins = await res.json();
  return computeSectorRotation(coins);
}
