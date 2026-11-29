import test from "node:test";
import assert from "node:assert/strict";
import { createLogger } from "../src/utils/logger.js";

const capture = (level) => {
  const lines = [];
  const logger = createLogger({
    level,
    write: (entryLevel, line) => lines.push({ entryLevel, entry: JSON.parse(line) }),
    now: () => new Date("2026-11-29T10:00:00.000Z"),
  });
  return { logger, lines };
};

test("entries are JSON with time, level, event, and the given fields", () => {
  const { logger, lines } = capture("info");

  logger.info("server_started", { port: 3000 });

  assert.deepEqual(lines[0].entry, {
    time: "2026-11-29T10:00:00.000Z",
    level: "info",
    event: "server_started",
    port: 3000,
  });
});

test("entries below the configured level are not written", () => {
  const { logger, lines } = capture("warn");

  logger.debug("detail");
  logger.info("started");
  logger.warn("retry");
  logger.error("failed");

  assert.deepEqual(lines.map((line) => line.entryLevel), ["warn", "error"]);
});

test("an unknown LOG_LEVEL is rejected at startup", () => {
  assert.throws(() => createLogger({ level: "verbose" }), /LOG_LEVEL must be one of/);
});