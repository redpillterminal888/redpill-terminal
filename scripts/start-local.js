import { spawn } from "node:child_process";

const run = (command, args, label) => {
  const child = spawn(command, args, { stdio: "inherit" });
  child.on("exit", (code) => {
    if (code !== 0) {
      console.error(`${label} exited with code ${code}`);
    }
  });
  return child;
};

console.log("Starting RedPill Terminal V1 stack...");
console.log("API: http://localhost:4000");
console.log("Web: http://localhost:3000");

const api = run("npm", ["--workspace", "apps/api", "run", "start"], "API");
const web = run("npm", ["--workspace", "apps/web", "run", "start"], "Web");

const shutdown = () => {
  api.kill("SIGINT");
  web.kill("SIGINT");
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
