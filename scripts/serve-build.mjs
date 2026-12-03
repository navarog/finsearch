// Serves a production build under the site's real base path, the way GitHub
// Pages does (for example http://localhost:4220/wyrmsearch/). Used by the
// Playwright smoke tests and by scripts/visual-diff.mjs. No dependencies.
//
//   node scripts/serve-build.mjs [buildDir] [port]
import { createServer } from "node:http";
import { readFileSync, statSync, createReadStream } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".otf": "font/otf",
  ".ttf": "font/ttf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

/** The base path from the "homepage" field of package.json, e.g. "/wyrmsearch/". */
export function basePath(rootDir = process.cwd()) {
  const { homepage = "" } = JSON.parse(
    readFileSync(join(rootDir, "package.json"), "utf8")
  );
  const path = homepage.startsWith("http") ? new URL(homepage).pathname : homepage;
  const trimmed = path.replace(/^\/+|\/+$/g, "");
  return trimmed ? `/${trimmed}/` : "/";
}

/** Starts a server for `buildDir` under `base`. Resolves to the http.Server. */
export function serveBuild({ buildDir, port, base = basePath() }) {
  const root = resolve(buildDir);
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let path = decodeURIComponent(url.pathname);
    if (path === base.slice(0, -1)) {
      res.writeHead(301, { Location: base });
      return res.end();
    }
    if (!path.startsWith(base)) {
      res.writeHead(404);
      return res.end("Not under the base path " + base);
    }
    path = path.slice(base.length) || "index.html";
    if (path.endsWith("/")) path += "index.html";
    const file = resolve(root, path);
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403);
      return res.end();
    }
    let stats;
    try {
      stats = statSync(file);
    } catch {
      res.writeHead(404);
      return res.end("Not found");
    }
    if (!stats.isFile()) {
      res.writeHead(404);
      return res.end("Not found");
    }
    res.writeHead(200, {
      "Content-Type": TYPES[extname(file).toLowerCase()] || "application/octet-stream",
      "Content-Length": stats.size,
      "Cache-Control": "no-store",
    });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolvePromise, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolvePromise(server));
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const buildDir = process.argv[2] || "build";
  const port = Number(process.argv[3] || process.env.PORT || 4220);
  const base = basePath();
  try {
    statSync(join(buildDir, "index.html"));
  } catch {
    console.error(`No ${join(buildDir, "index.html")}. Run "npm run build" first.`);
    process.exit(1);
  }
  await serveBuild({ buildDir, port, base });
  console.log(`Serving ${buildDir} at http://127.0.0.1:${port}${base}`);
}
