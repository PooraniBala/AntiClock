import Bull from 'bull';

const redisConfig = {
  host: process.env.REDIS_HOST ?? 'localhost',
  port: Number(process.env.REDIS_PORT ?? 6379),
  password: process.env.REDIS_PASSWORD || undefined,
};

export const scoringQueue = new Bull('scoring-queue', { redis: redisConfig });
export const importQueue = new Bull('import-queue', { redis: redisConfig });
