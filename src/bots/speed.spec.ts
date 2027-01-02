// How long Planner takes in a browser slowed four times, which stands in for a phone.
// The built page cannot be set to a position, so the bots are built on their own here.
import { expect, test } from "@playwright/test";
import { build, type Rolldown } from "vite";

// Busy positions, where many pieces can be taken: slow ones found in Planner's own games,
// and published test positions.
const BUSY = [
  // The review found this one, in both colours: over 1 second with 4 half moves of
  // captures.
  "1qk4r/3p2p1/1pn4n/1bb1P3/r2BQNp1/3PP3/p3K2P/2R2B1R w - - 0 28",
  "2r2b1r/P3k2p/3pp3/R2bqnP1/1BB1p3/1PN4N/3P2P1/1QK4R b - - 0 28",
  "1nb1k2r/1p1pqpb1/2p1p2p/rp5n/7P/1PN1P3/PBPP2P1/R3K1NR w KQk - 0 15",
  "r3kb1r/pp1bp1p1/n2p3p/P4p2/1P1p1P2/n6P/qB1QP1P1/3K1BNR b kq - 0 19",
  "1n1qk1nr/rpp1p1b1/p3b1p1/4p2p/5pP1/1PPP3B/P3PP1P/RNBQ1KR1 w k - 1 12",
  "r1b1kb2/1p3pp1/pn6/2p1pp2/7r/Pn2PPNP/5K2/3q1B1R b q - 1 22",
  "r1b1k2r/ppq2p2/n7/2npb1pp/2P3P1/6QN/PP1B3P/RN2KBR1 b Qkq - 1 15",
  "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
  "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1",
  "r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10",
  "r1bq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N1PN2/PP2BPPP/R1BQ1RK1 w - - 0 9",
];

async function bundle(): Promise<string> {
  const result = (await build({
    configFile: false,
    logLevel: "silent",
    build: {
      write: false,
      lib: { entry: "src/bots/speed.entry.ts", formats: ["iife"], name: "speed" },
    },
  })) as Rolldown.RolldownOutput[];
  return result[0]?.output[0].code as string;
}

// A move may now and then take more than 1 second, if moves are generally clearly below
// it (D-11). So the typical move has a limit, and a single one only a generous one, which
// catches a real problem and not a slow moment of the machine.
const TYPICAL = 750;
const SLOWEST = 2500;

test("AC-3.9: Planner generally moves in well under 1 second on a slow machine", async ({
  page,
}, info) => {
  await page.addScriptTag({ content: await bundle() });
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const { times, gap } = await page.evaluate(async (positions) => {
    const { think } = (window as unknown as { speed: typeof import("./speed.entry.ts") })
      .speed;
    // The longest the page could not react, seen by a timer that should fire often.
    let last = performance.now();
    let gap = 0;
    const timer = setInterval(() => {
      gap = Math.max(gap, performance.now() - last);
      last = performance.now();
    }, 10);
    const times: number[] = [];
    for (const position of positions) {
      last = performance.now();
      const started = performance.now();
      await think(position);
      times.push(Math.round(performance.now() - started));
    }
    clearInterval(timer);
    return { times, gap: Math.round(gap) };
  }, BUSY);
  console.log(`${info.project.name}: ${times.join(" ")} ms, longest pause ${gap} ms`);
  const typical = [...times].sort((a, b) => a - b)[
    Math.floor(times.length / 2)
  ] as number;
  expect(typical).toBeLessThan(TYPICAL);
  expect(Math.max(...times)).toBeLessThan(SLOWEST);
  expect(gap).toBeLessThan(500);
});
