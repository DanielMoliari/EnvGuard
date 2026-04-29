import express from "express";

const app = express();
const PORT = process.env["PORT"] ?? 3000;

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", version: "0.0.1" });
});

app.listen(PORT, () => {
  console.log(`EnvGuard API running on port ${PORT}`);
});

export default app;
