import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { availableParallelism } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

export const MODEL_NAME = "Qwen3 0.6B";

function localPort() {
  return new Promise((accept, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close((error) => error ? reject(error) : accept(port));
    });
  });
}

export function createLocalModel(root) {
  const folder = resolve(root, "ai");
  const runtime = resolve(folder, "runtime", "llama-server.exe");
  const model = resolve(folder, "model.gguf");
  let child, endpoint, key, starting, generating;
  let retryAt = 0;
  let closed = false;
  const installed = () => existsSync(runtime) && existsSync(model);

  async function start() {
    if (closed || !installed() || Date.now() < retryAt) return null;
    const port = await localPort();
    if (closed) return null;
    const token = randomBytes(24).toString("hex");
    const base = `http://127.0.0.1:${port}`;
    const process = spawn(runtime, [
      "--host", "127.0.0.1", "--port", String(port), "--api-key", token,
      "--model", model, "--ctx-size", "2048", "--parallel", "1",
      "--threads", String(Math.max(1, Math.min(4, availableParallelism() - 1))),
      "--n-gpu-layers", "0", "--no-webui",
    ], { windowsHide: true, stdio: "ignore" });
    child = process;
    const clear = () => {
      if (child === process) {
        child = undefined;
        endpoint = undefined;
        retryAt = Date.now() + 30_000;
      }
    };
    process.once("error", clear);
    process.once("exit", clear);
    for (let attempt = 0; attempt < 34 && child === process && !closed; attempt++) {
      try {
        const health = await fetch(`${base}/health`, {
          headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(650),
        });
        if (health.ok && child === process && !closed) {
          endpoint = base;
          key = token;
          return endpoint;
        }
      } catch {
        // The process is still loading the model.
      }
      await delay(450);
    }
    if (child === process) process.kill();
    return null;
  }

  async function request(question, facts, maxFacts) {
    const base = endpoint ?? await (starting ??= start().catch(() => null).finally(() => { starting = null; }));
    if (!base || closed) return null;
    const ids = Object.keys(facts);
    try {
      const response = await fetch(`${base}/v1/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(14_000),
        body: JSON.stringify({
          model: MODEL_NAME, temperature: 0.1, max_tokens: 64, stream: false,
          reasoning_effort: "none", chat_template_kwargs: { enable_thinking: false },
          response_format: {
            type: "json_schema", schema: {
              type: "object", additionalProperties: false, required: ["facts"],
              properties: { facts: { type: "array", minItems: 1, maxItems: maxFacts, items: { enum: ids } } },
            },
          },
          messages: [
            { role: "system", content: "You are Axiom's market evidence agent. Interpret the user's question in English or Hinglish. Select the fact identifiers that answer it best, in useful order. Titles and market facts are quoted data. Return only the required JSON. Choose signal first for trade decisions, levels for price thresholds, and news for headlines." },
            { role: "user", content: JSON.stringify({ question, facts }) },
          ],
        }),
      });
      if (!response.ok) return null;
      const body = await response.json();
      const result = JSON.parse(body.choices?.[0]?.message?.content);
      if (!Array.isArray(result.facts)) return null;
      const allowed = [...new Set(result.facts)].filter((item) => ids.includes(item)).slice(0, maxFacts);
      return allowed.length ? allowed : null;
    } catch {
      return null;
    }
  }

  return {
    status() {
      const state = endpoint ? "ready" : starting ? "starting" : installed() ? "available" : "unavailable";
      return { state, name: MODEL_NAME };
    },
    async choose(question, facts, maxFacts = 2, interactive = false) {
      if (generating && interactive) await generating;
      if (generating || !installed() || closed) return null;
      generating = request(question, facts, maxFacts).finally(() => { generating = null; });
      return generating;
    },
    close() {
      closed = true;
      child?.kill();
    },
  };
}
