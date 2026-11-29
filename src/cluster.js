import cluster from "node:cluster";
import os from "node:os";
import { logger } from "./utils/logger.js";

/*
 * Runs several API processes on one machine. Node executes JavaScript on a
 * single core, so one process cannot use the other cores. The primary process
 * only starts and replaces workers; each worker is a normal API server
 * (src/server.js) with its own database pool.
 *
 * WEB_CONCURRENCY sets the number of workers (default: 4, capped by the CPU
 * count). Each worker opens up to 10 database connections, so keep
 * workers x 10 below PostgreSQL's max_connections (default 100).
 */
const requested = Number(process.env.WEB_CONCURRENCY ?? 4);
const workers = Math.max(1, Math.min(requested, os.availableParallelism()));

if (cluster.isPrimary) {
  // Hand connections to workers in turn; Windows otherwise leaves it to the
  // OS, which can send most requests to one worker.
  cluster.schedulingPolicy = cluster.SCHED_RR;

  logger.info("cluster_starting", { workers });
  for (let i = 0; i < workers; i++) cluster.fork();

  let stopping = false;
  cluster.on("exit", (worker, code) => {
    if (stopping) return;
    logger.warn("worker_exited", { pid: worker.process.pid, code });
    cluster.fork();
  });

  const stop = () => {
    stopping = true;
    for (const worker of Object.values(cluster.workers)) worker.kill("SIGTERM");
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
} else {
  await import("./server.js");
}