import "dotenv/config";
import { processNextQueuedJob } from "../lib/job-runner";
import { dbPool } from "../lib/db";

const POLL_INTERVAL_MS = Number(process.env.WORKER_POLL_INTERVAL_MS ?? "1500");
let running = true;

async function tick(): Promise<void> {
  try {
    const processed = await processNextQueuedJob();
    if (processed) {
      console.log(
        `[worker] Processed job=${processed.id} tenant=${processed.tenant_id} status=${processed.status} duration=${processed.execution_ms}ms`
      );
    }
  } catch (err) {
    console.error("[worker] Job processing error:", err);
  }
}

async function main(): Promise<void> {
  console.log(`[worker] Background workflow worker started (poll=${POLL_INTERVAL_MS}ms).`);

  const shutdown = async (signal: string) => {
    console.log(`[worker] Received ${signal}, shutting down gracefully...`);
    running = false;
    await dbPool.end();
    process.exit(0);
  };

  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });
  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });

  while (running) {
    await tick();
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
}

void main();
