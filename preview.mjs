import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("./", import.meta.url));
const port = Number(process.argv[2] ?? 8473);
const prefix = "/homs-history/";
const formats = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".geojson": "application/geo+json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".jpg": "image/jpeg",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};
const server = createServer((request, response) => {
  let location;
  try {
    location = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }
  if (location === "/" || location === prefix.slice(0, -1)) {
    response.writeHead(302, { Location: prefix }).end();
    return;
  }
  if (!["GET", "HEAD"].includes(request.method) || !location.startsWith(prefix)) {
    response.writeHead(404).end();
    return;
  }
  const path = resolve(root, location.slice(prefix.length) || "index.html");
  const type = formats[extname(path)];
  if (!path.startsWith(root.endsWith(sep) ? root : root + sep) || !type || !statSync(path, { throwIfNoEntry: false })?.isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { "Content-Type": type, "X-Robots-Tag": "noindex", "Cache-Control": "no-store" });
  if (request.method === "HEAD") response.end();
  else createReadStream(path).pipe(response);
});
server.listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}${prefix}`));
