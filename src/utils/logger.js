/**
 * Structured logger. Every entry is one JSON line with a timestamp, a level,
 * an event name, and selected fields, so log tools can filter and correlate
 * entries (for example by requestId).
 *
 * Levels, lowest to highest: debug, info, warn, error. LOG_LEVEL sets the
 * lowest level that is written (default: info). warn and error go to stderr,
 * debug and info to stdout.
 *
 * Callers pass only the fields they choose. Never log passwords, tokens,
 * request bodies, headers, query text, or raw exception messages.
 */
const LEVELS = Object.freeze({ debug: 10, info: 20, warn: 30, error: 40 });

const resolveLevel = (name) => {
  const level = (name ?? "info").toLowerCase();

  if (!(level in LEVELS)) {
    throw new Error(`LOG_LEVEL must be one of: ${Object.keys(LEVELS).join(", ")}`);
  }

  return level;
};

const defaultWrite = (level, line) => {
  const stream = LEVELS[level] >= LEVELS.warn ? process.stderr : process.stdout;
  stream.write(line + "\n");
};

const createLogger = ({ level = "info", write = defaultWrite, now = () => new Date() } = {}) => {
  const minimum = LEVELS[resolveLevel(level)];

  const log = (entryLevel) => (event, fields = {}) => {
    if (LEVELS[entryLevel] < minimum) return;

    write(entryLevel, JSON.stringify({
      time: now().toISOString(),
      level: entryLevel,
      event,
      ...fields,
    }));
  };

  return Object.freeze({
    debug: log("debug"),
    info: log("info"),
    warn: log("warn"),
    error: log("error"),
  });
};

const logger = createLogger({ level: process.env.LOG_LEVEL });

export { createLogger, logger };