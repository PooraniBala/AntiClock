import Bull from "bull";
import Redis from "ioredis";

const REDIS_URL = process.env["REDIS_URL"];

if (REDIS_URL === undefined || REDIS_URL === "") {
  throw new Error("REDIS_URL environment variable is required");
}

/**
 * Shared ioredis client used by all Bull queues.
 * Bull requires a `createClient` factory so it can request different
 * connection types (client / subscriber / bclient) internally.
 */
const createRedisClient = (): Redis => new Redis(REDIS_URL as string);

const queueOptions: Bull.QueueOptions = {
  createClient: (_type: string) => createRedisClient(),
};

/** Queue for asynchronous lead-scoring jobs. */
export const leadScoringQueue = new Bull("lead-scoring", queueOptions);

/** Queue for bulk lead-import jobs. */
export const leadImportQueue = new Bull("lead-import", queueOptions);
