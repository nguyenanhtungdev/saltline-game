import { spawn } from "node:child_process";
const children = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const p of children) p.kill("SIGTERM");
  setTimeout(() => process.exit(code), 300).unref();
}
for (const args of [
  ["server/index.js"],
  [
    "node_modules/vite/bin/vite.js",
    "--host",
    "127.0.0.1",
    "--port",
    "5181",
    ...process.argv.slice(2),
  ],
]) {
  const p = spawn(process.execPath, args, {
    stdio: "inherit",
    env: process.env,
  });
  children.push(p);
  p.on("exit", (code) => stop(code || 0));
}
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => stop());
