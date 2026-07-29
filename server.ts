import express from "express";
import path from "node:path";
import { createServer as createViteServer } from "vite";

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const app = express();

  app.disable("x-powered-by");
  app.use((_request, response, next) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=(), payment=()",
    );
    if (process.env.NODE_ENV === "production") {
      response.setHeader(
        "Content-Security-Policy",
        [
          "default-src 'self'",
          "base-uri 'self'",
          "object-src 'none'",
          "frame-ancestors 'none'",
          "form-action 'self'",
          "img-src 'self' data: blob:",
          "font-src 'self' data:",
          "style-src 'self' 'unsafe-inline'",
          "script-src 'self'",
          "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
          "upgrade-insecure-requests",
        ].join("; "),
      );
      response.setHeader(
        "Strict-Transport-Security",
        "max-age=31536000; includeSubDomains",
      );
    }
    next();
  });

  app.all("/api/*", (_request, response) => {
    response.status(410).json({
      error: "legacy_api_removed",
      message: "The application now uses Supabase with RLS and RPCs.",
    });
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(
      express.static(distPath, {
        immutable: true,
        maxAge: "1y",
        setHeaders(response, filePath) {
          if (filePath.endsWith("index.html")) {
            response.setHeader("Cache-Control", "no-cache");
          }
        },
      }),
    );
    app.get("*", (_request, response) => {
      response.setHeader("Cache-Control", "no-cache");
      response.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[MasterTor] running on http://localhost:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error("Failed to start MasterTor:", error);
  process.exitCode = 1;
});
