import { serve } from "../apps/api/server";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const close = await serve();
const dev = !process.argv.includes("--production");
const child = spawn(
  process.execPath,
  [
    createRequire(import.meta.url).resolve("next/dist/bin/next"),
    dev ? "dev" : "start",
    "apps/web",
    ...(dev ? ["--webpack"] : []),
    "-H",
    "127.0.0.1",
    "-p",
    process.env.WEB_PORT || "3000",
  ],
  { stdio: "inherit", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } },
);
child.on("exit", async (code) => {
  await close();
  process.exit(code ?? 0);
});
for (const sig of ["SIGINT", "SIGTERM"] as const)
  process.once(sig, () => child.kill(sig));
