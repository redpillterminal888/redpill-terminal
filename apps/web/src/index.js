import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PORT = process.env.PORT || 3000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const htmlPath = path.join(__dirname, "index.html");
const scriptPath = path.join(__dirname, "app.js");
const v2ScriptPath = path.join(__dirname, "v2", "panel.js");

const server = http.createServer((request, response) => {
  if (request.url === "/app.js") {
    const script = fs.readFileSync(scriptPath, "utf-8");
    response.writeHead(200, { "Content-Type": "application/javascript" });
    response.end(script);
    return;
  }

  if (request.url === "/v2/panel.js") {
    const script = fs.readFileSync(v2ScriptPath, "utf-8");
    response.writeHead(200, { "Content-Type": "application/javascript" });
    response.end(script);
    return;
  }

  if (request.url !== "/") {
    response.writeHead(404, { "Content-Type": "text/plain" });
    response.end("Not Found");
    return;
  }

  const html = fs.readFileSync(htmlPath, "utf-8");
  response.writeHead(200, { "Content-Type": "text/html" });
  response.end(html);
});

server.listen(PORT, () => {
  console.log(`Web app listening on http://localhost:${PORT}`);
});
