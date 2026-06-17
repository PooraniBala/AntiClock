/**
 * Jest global test setup — runs before every test file.
 * Sets environment variables required by middleware and services.
 */
process.env["JWT_SECRET"] = "test-secret-for-contract-tests";
process.env["REDIS_URL"] = "redis://localhost:6379";
process.env["NODE_ENV"] = "test";
