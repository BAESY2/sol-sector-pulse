import assert from "node:assert/strict";
import test from "node:test";
import { computeSectorRotation, fetchLiveSolanaSectorRotation } from "../lib/rotation.mjs";

test("computeSectorRotation computes exact 7-day market share shifts in bps and auto-writes weekly note", () => {
  const mockCoins = [
    { id: "solana", symbol: "sol", name: "Solana", current_price: 60, market_cap: 35e9, total_volume: 5e9, price_change_percentage_24h: 5, price_change_percentage_7d_in_currency: -10 },
    { id: "raydium", symbol: "ray", name: "Raydium", current_price: 1.2, market_cap: 400e6, total_volume: 100e6, price_change_percentage_24h: 15, price_change_percentage_7d_in_currency: 10 },
    { id: "render-token", symbol: "render", name: "Render", current_price: 1.0, market_cap: 600e6, total_volume: 60e6, price_change_percentage_24h: -2, price_change_percentage_7d_in_currency: -20 },
  ];
  const res = computeSectorRotation(mockCoins);
  assert.equal(res.sectors.length, 2);
  assert.equal(res.sectors[0].id, "defi", "DeFi gaining share should rank first");
  assert.ok(res.sectors[0].shareShiftBps > 0, "DeFi should have positive bps share shift");
  assert.ok(res.sectors[1].shareShiftBps < 0, "DePIN should have negative bps share shift");
  assert.equal(res.sectors[0].shareShiftBps + res.sectors[1].shareShiftBps, 0, "market share shifts must sum to zero");
  assert.ok(res.weeklyNoteMarkdown.includes("DeFi & DEX"));
  assert.ok(res.weeklyNoteMarkdown.includes("$RAY"));
});

test("fetchLiveSolanaSectorRotation fetches real CoinGecko Solana sector data live", async () => {
  const live = await fetchLiveSolanaSectorRotation();
  assert.ok(live.benchmark.priceUsd > 0, "expected live SOL price > 0");
  assert.ok(live.sectors.length >= 4, `expected >= 4 live Solana sectors, got ${live.sectors.length}`);
  assert.ok(live.totalTrackedSectorMcapUsd > 500_000_000, "expected >$500M tracked ecosystem mcap");
  assert.ok(live.weeklyNoteMarkdown.includes("Solana Narrative Rotation"));
});
