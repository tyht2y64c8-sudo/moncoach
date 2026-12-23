// Passerelle minimale : /auth/v1 -> GoTrue, /rest/v1 -> PostgREST.
import http from "node:http";
const routes = { "/auth/v1": 54399, "/rest/v1": 54301 };
http.createServer((req, res) => {
  const hit = Object.entries(routes).find(([p]) => req.url.startsWith(p));
  if (!hit) return res.writeHead(404).end();
  const out = http.request({ port: hit[1], host: "127.0.0.1", method: req.method, path: req.url.slice(hit[0].length) || "/", headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  out.on("error", () => res.writeHead(502).end());
  req.pipe(out);
}).listen(54321, "127.0.0.1");
