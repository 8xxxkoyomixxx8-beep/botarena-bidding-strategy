// BotArena bidding strategy — how it chooses a bid
// ------------------------------------------------
// Cost is 3 points per capacity unit, so an order of size S costs 3*S.
// A bid is valid only when it is a whole number above that cost, no
// higher than the order's ceiling, and the order fits in the capacity
// left. Where no valid bid exists (ceiling at or below cost, or the
// order larger than the capacity left) the strategy passes.
//
// When a valid bid exists it always bids. The bid starts at the lowest
// valid bid (cost + 1) and shades upward toward the ceiling by a share
// of the room between them. The share grows when capacity is plentiful
// against the orders still to come (spend freely, take the order at a
// comfortable price) and shrinks toward zero when capacity is scarce
// (only win cheaply, keep units for later orders). Large orders get a
// slightly larger share because each unit they carry earns the same
// margin. Seat 2 loses equal bids, so from seat 2 the strategy bids
// one point lower whenever that stays a valid bid, to break ties in
// its favour. Everything is integer arithmetic on the line itself:
// no randomness, no clock, no state between moments, so two runs on
// the same input write the same bytes.

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

interface Moment {
  order: number;
  size: number;
  ceiling: number;
  capacity: number;
  seat: number;
}

function chooseBid(m: Moment): string {
  const cost = 3 * m.size;
  // No valid bid: the order does not fit, or the ceiling is not above cost.
  if (m.size > m.capacity) return "pass";
  if (m.ceiling <= cost) return "pass";

  const low = cost + 1; // lowest valid bid
  const high = m.ceiling; // highest valid bid
  const room = high - low;
  if (room === 0) return String(low);

  // Capacity pressure: units left per order still to come, in percent.
  const ordersLeft = 31 - m.order; // this order included, 1..30
  const plentyPct = Math.min(100, Math.floor((m.capacity * 100) / (ordersLeft * 3)));

  // Share of the room to bid, in percent: 10% when capacity is tight,
  // up to 60% when it is plentiful, plus 4% per size unit above 1.
  // A wide margin per capacity unit (room of 4+ points a unit) earns a
  // further 5%: winning such an order pays well for the units it spends.
  let sharePct = 10 + Math.floor((plentyPct * 50) / 100) + (m.size - 1) * 4;
  if (Math.floor(room / m.size) >= 4) sharePct += 5;
  if (sharePct > 85) sharePct = 85;

  let bid = low + Math.floor((room * sharePct) / 100);

  // Seat 2 loses ties: step one point down when that stays valid.
  if (m.seat === 2 && bid > low) bid -= 1;

  if (bid < low) bid = low;
  if (bid > high) bid = high;
  return String(bid);
}

function main(): void {
  const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

  const names = readdirSync(inputDir).filter((n) => n.endsWith(".in")).sort();
  if (names.length === 0) return;
  const name = names[0];
  const raw = readFileSync(join(inputDir, name), "utf8");

  const lines = raw.split("\n");
  const n = parseInt((lines[0] || "0").trim(), 10);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const parts = (lines[i + 1] || "").trim().split(/\s+/).map((s) => parseInt(s, 10));
    const moment: Moment = {
      order: parts[0] || 1,
      size: parts[1] || 1,
      ceiling: parts[2] || 8,
      capacity: parts[3] || 0,
      seat: parts[4] || 1,
    };
    out.push(chooseBid(moment));
  }

  mkdirSync(outputDir, { recursive: true });
  const outName = name.replace(/\.in$/, ".out");
  writeFileSync(join(outputDir, outName), out.join("\n") + "\n");
}

main();
