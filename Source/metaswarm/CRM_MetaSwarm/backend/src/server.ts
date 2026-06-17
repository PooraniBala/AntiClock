import { createApp, applyErrorHandler } from "./app";

const PORT = process.env["PORT"] !== undefined ? Number(process.env["PORT"]) : 3000;

const app = createApp();

// Routes would be mounted here in later WUs. Error handler must come last.
applyErrorHandler(app);

const server = app.listen(PORT, () => {
  console.log(`CRM backend listening on port ${PORT}`);
});

// Graceful shutdown on SIGTERM (e.g. Kubernetes pod termination)
process.on("SIGTERM", () => {
  console.log("SIGTERM received — shutting down gracefully");
  server.close(() => {
    console.log("HTTP server closed");
  });
});
