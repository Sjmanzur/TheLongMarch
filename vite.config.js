import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const reportsDir = path.resolve(__dirname, "reports");
const reportApiBase = "/__battle-reports";

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

async function ensureReportsDir() {
  await fs.mkdir(reportsDir, { recursive: true });
}

function sanitizeFilename(filename) {
  const safeFilename = String(filename ?? "")
    .replace(/[^a-z0-9._-]+/gi, "-")
    .replace(/^-+|-+$/g, "");
  return safeFilename || "battle-report.json";
}

async function clearReportFiles() {
  await ensureReportsDir();
  const entries = await fs.readdir(reportsDir, { withFileTypes: true });

  await Promise.all(
    entries
      .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".json"))
      .map((entry) => fs.unlink(path.join(reportsDir, entry.name)))
  );
}

async function writeReportFile(filename, data) {
  await ensureReportsDir();
  const safeFilename = sanitizeFilename(filename);
  const targetPath = path.join(reportsDir, safeFilename);
  await fs.writeFile(targetPath, JSON.stringify(data, null, 2), "utf8");
  return safeFilename;
}

function createBattleReportMiddleware() {
  return async (req, res, next) => {
    const url = req.url?.split("?")[0] ?? "";
    if (!url.startsWith(reportApiBase)) {
      next();
      return;
    }

    try {
      if (req.method === "POST" && url === `${reportApiBase}/reset`) {
        await clearReportFiles();
        sendJson(res, 200, { ok: true });
        return;
      }

      if (req.method === "POST" && url === `${reportApiBase}/save`) {
        const payload = await readJsonBody(req);
        if (!payload || typeof payload.filename !== "string") {
          sendJson(res, 400, { ok: false, error: "Missing filename." });
          return;
        }

        const savedFilename = await writeReportFile(payload.filename, payload.data ?? {});
        sendJson(res, 200, { ok: true, filename: savedFilename });
        return;
      }

      sendJson(res, 404, { ok: false, error: "Unknown battle report route." });
    } catch (error) {
      sendJson(res, 500, {
        ok: false,
        error: error instanceof Error ? error.message : "Unexpected report bridge error."
      });
    }
  };
}

function attachBattleReportBridge(server) {
  server.middlewares.use(createBattleReportMiddleware());
}

export default defineConfig({
  plugins: [
    {
      name: "battle-report-bridge",
      configureServer(server) {
        attachBattleReportBridge(server);
      },
      configurePreviewServer(server) {
        attachBattleReportBridge(server);
      }
    }
  ]
});
