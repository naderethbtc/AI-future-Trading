import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // Mock Market Data API (In a real app, this would call Binance/Bybit)
  app.get("/api/market-status", (req, res) => {
    res.json({
      btcPrice: 65432.10,
      ethPrice: 3456.78,
      fearGreedIndex: 65,
      btcDominance: 52.4,
      marketSentiment: "Bullish",
      activeSignals: 12,
      timestamp: new Date().toISOString()
    });
  });

  // Signal Generation Proxy (In a real app, this would use Gemini to analyze data)
  app.post("/api/generate-signal", async (req, res) => {
    // This would be called by an admin or scheduled task
    // For now, it's a placeholder for the agent's logic
    res.json({ message: "Signal generation logic is handled by the AI Agent." });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
