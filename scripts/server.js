"use strict";

const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");

const ROOT_DIR = path.join(__dirname, "..", "public");
const PORT = Number(process.env.PORT) || 8765;
const USE_LAN = process.argv.includes("--lan");
const HOST = process.env.HOST || (USE_LAN ? "0.0.0.0" : "127.0.0.1");

const STATIC_FILES = new Map([
  ["/", { file: "index.html", type: "text/html; charset=utf-8" }],
  ["/index.html", { file: "index.html", type: "text/html; charset=utf-8" }],
  ["/styles.css", { file: "styles.css", type: "text/css; charset=utf-8" }],
  ["/app.js", { file: "app.js", type: "text/javascript; charset=utf-8" }],
  ["/questions.js", { file: "questions.js", type: "text/javascript; charset=utf-8" }]
]);

function loadQuestionBank() {
  const code = fs.readFileSync(path.join(ROOT_DIR, "questions.js"), "utf8");
  const ctx = { window: {} };
  vm.runInNewContext(code, ctx, { filename: "questions.js" });
  return Array.isArray(ctx.window.QUIZ_BANK) ? ctx.window.QUIZ_BANK : [];
}

const QUESTION_BANK = loadQuestionBank();

function send(res, status, contentType, body, method) {
  res.writeHead(status, {
    "Content-Type": contentType,
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff"
  });
  if (method === "HEAD") {
    res.end();
    return;
  }
  res.end(body);
}

function getLanUrls(port) {
  const urls = [];
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    for (const info of entries || []) {
      if (info.family === "IPv4" && !info.internal) {
        urls.push(`http://${info.address}:${port}/`);
      }
    }
  }
  return urls;
}

const server = http.createServer((req, res) => {
  const method = req.method || "GET";
  if (method !== "GET" && method !== "HEAD") {
    send(res, 405, "application/json; charset=utf-8", JSON.stringify({ error: "Method not allowed" }), method);
    return;
  }

  let pathname;
  let searchParams;
  try {
    const parsed = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    pathname = parsed.pathname;
    searchParams = parsed.searchParams;
  } catch {
    send(res, 400, "text/plain; charset=utf-8", "Bad request", method);
    return;
  }

  if (pathname === "/api/health") {
    const payload = JSON.stringify({ ok: true, total: QUESTION_BANK.length });
    send(res, 200, "application/json; charset=utf-8", payload, method);
    return;
  }

  if (pathname === "/api/questions") {
    const subject = searchParams.get("subject");
    const items =
      subject === "history" || subject === "geo"
        ? QUESTION_BANK.filter((q) => q.subject === subject)
        : QUESTION_BANK;
    send(res, 200, "application/json; charset=utf-8", JSON.stringify({ total: items.length, items }), method);
    return;
  }

  const asset = STATIC_FILES.get(pathname);
  if (!asset) {
    send(res, 404, "text/plain; charset=utf-8", "Not found", method);
    return;
  }

  const filePath = path.join(ROOT_DIR, asset.file);
  fs.readFile(filePath, (err, data) => {
    if (err) {
      send(res, 500, "text/plain; charset=utf-8", "Internal server error", method);
      return;
    }
    send(res, 200, asset.type, data, method);
  });
});

server.listen(PORT, HOST, () => {
  const localUrl = `http://127.0.0.1:${PORT}/`;
  console.log(`Server running at ${localUrl} (${QUESTION_BANK.length} questions)`);
  if (HOST === "0.0.0.0") {
    for (const url of getLanUrls(PORT)) {
      console.log(`LAN (mobile): ${url}`);
    }
  }
});

function shutdown() {
  server.close(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
