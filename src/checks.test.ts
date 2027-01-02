// Tests scripts/verify itself, on a copy with a check that hangs.
import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { expect, test } from "vitest";

test("AC-3.1: verify stops a check that takes too long, and names it", {
  timeout: 60_000,
}, () => {
  const root = mkdtempSync(join(tmpdir(), "verify-"));
  mkdirSync(join(root, "scripts"));
  mkdirSync(join(root, "bin"));
  copyFileSync("scripts/verify", join(root, "scripts/verify"));
  // An "npm" whose type check hangs, and whose other checks pass at once.
  const npm = join(root, "bin/npm");
  writeFileSync(npm, '#!/bin/sh\nif [ "$2" = types ]; then sleep 30; fi\n');
  chmodSync(npm, 0o755);
  const started = Date.now();
  let output = "";
  try {
    execFileSync("bash", [join(root, "scripts/verify")], {
      env: {
        ...process.env,
        PATH: `${join(root, "bin")}${delimiter}${process.env.PATH}`,
        VERIFY_TIMEOUT: "2",
      },
      stdio: "pipe",
    });
    expect.fail("verify passed");
  } catch (error) {
    output = String((error as { stdout: Buffer }).stdout);
  }
  expect(output).toContain("=== Types was stopped after 2 seconds");
  expect(output).toMatch(/FAIL {2}Types/);
  expect(output).toMatch(/PASS {2}Tests/);
  // It did not wait for the check to finish.
  expect(Date.now() - started).toBeLessThan(20_000);
});
