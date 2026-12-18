import { spawn } from "node:child_process";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

interface JsonRpcResponse {
  jsonrpc: string;
  id: number | string | null;
  result?: Record<string, unknown>;
  error?: JsonRpcError;
}

interface McpTool {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

interface CheckResult {
  step: string;
  passed: boolean;
  detail: string;
}

const __filename = fileURLToPath(import.meta.url);
const __scriptDir = path.dirname(__filename);
const __repoRoot = path.resolve(__scriptDir, "..");

function parseArgs(argv: string[]): { cmd: string; timeoutMs: number } {
  let cmd = "";
  let timeoutMs = 5000;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--cmd" && i + 1 < argv.length) {
      cmd = argv[i + 1];
      i += 1;
    } else if (arg === "--timeout" && i + 1 < argv.length) {
      const parsed = Number.parseInt(argv[i + 1], 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        timeoutMs = parsed;
      }
      i += 1;
    }
  }

  if (!cmd) {
    cmd = "node scripts/demo_stdio_server.js";
  }

  return { cmd, timeoutMs };
}

function splitCommand(commandLine: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let quote: string | null = null;

  for (let i = 0; i < commandLine.length; i += 1) {
    const ch = commandLine[i];
    if (quote !== null) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }
  if (current.length > 0) {
    tokens.push(current);
  }
  return tokens;
}

function assertCondition(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(message);
  }
}

async function main(): Promise<void> {
  const { cmd, timeoutMs } = parseArgs(process.argv.slice(2));
  const parts = splitCommand(cmd);
  assertCondition(parts.length > 0, "Command string must not be empty.");

  const executable = parts[0];
  const args = parts.slice(1);

  const child = spawn(executable, args, {
    cwd: __repoRoot,
    stdio: ["pipe", "pipe", "pipe"],
  });

  const stderrChunks: string[] = [];
  child.stderr.on("data", (chunk: Buffer) => {
    stderrChunks.push(chunk.toString("utf8"));
  });

  const rl = readline.createInterface({
    input: child.stdout,
    crlfDelay: Infinity,
  });

  const pending = new Map<number, {
    resolve: (res: JsonRpcResponse) => void;
    reject: (err: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }>();

  rl.on("line", (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return;
    }
    try {
      const msg = JSON.parse(trimmed) as JsonRpcResponse;
      if (typeof msg.id === "number" && pending.has(msg.id)) {
        const entry = pending.get(msg.id)!;
        clearTimeout(entry.timer);
        pending.delete(msg.id);
        entry.resolve(msg);
      }
    } catch (err) {
      // Ignore unparseable lines in listener; assertions handle missing responses
    }
  });

  const sendRequest = (id: number, method: string, params?: Record<string, unknown>): Promise<JsonRpcResponse> => {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Timeout waiting for response to ${method} (id=${id})`));
      }, timeoutMs);

      pending.set(id, { resolve, reject, timer });
      const payload = JSON.stringify({
        jsonrpc: "2.0",
        id,
        method,
        params: params ?? {},
      });
      child.stdin.write(payload + "\n");
    });
  };

  const sendNotification = (method: string, params?: Record<string, unknown>): void => {
    const payload = JSON.stringify({
      jsonrpc: "2.0",
      method,
      params: params ?? {},
    });
    child.stdin.write(payload + "\n");
  };

  const checks: CheckResult[] = [];
  let tools: McpTool[] = [];
  let totalSchemaBytes = 0;
  let estimatedTokens = 0;

  try {
    // 1. initialize
    const initRes = await sendRequest(1, "initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "mcp-conformance-tester", version: "1.0.0" },
    });
    assertCondition(!initRes.error, `initialize returned error: ${JSON.stringify(initRes.error)}`);
    const initResult = initRes.result ?? {};
    assertCondition(typeof initResult.protocolVersion === "string", "Missing protocolVersion in initialize");
    assertCondition(
      typeof initResult.serverInfo === "object" && initResult.serverInfo !== null,
      "Missing serverInfo in initialize",
    );
    const serverInfo = initResult.serverInfo as Record<string, unknown>;
    checks.push({
      step: "initialize",
      passed: true,
      detail: `protocol=${String(initResult.protocolVersion)} server=${String(serverInfo.name ?? "unknown")}`,
    });

    // 2. notifications/initialized
    sendNotification("notifications/initialized", {});
    checks.push({
      step: "notifications/initialized",
      passed: true,
      detail: "Sent notification without id",
    });

    // 3. tools/list + token footprint calculation
    const listRes = await sendRequest(2, "tools/list", {});
    assertCondition(!listRes.error, `tools/list returned error: ${JSON.stringify(listRes.error)}`);
    const listResult = listRes.result ?? {};
    assertCondition(Array.isArray(listResult.tools), "tools/list result.tools is not an array");
    tools = listResult.tools as McpTool[];
    assertCondition(tools.length > 0, "tools/list returned 0 tools");

    const serializedTools = JSON.stringify(tools);
    totalSchemaBytes = Buffer.byteLength(serializedTools, "utf8");
    estimatedTokens = Math.ceil(totalSchemaBytes / 4);

    checks.push({
      step: "tools/list",
      passed: true,
      detail: `count=${tools.length} bytes=${totalSchemaBytes} est_tokens=${estimatedTokens}`,
    });

    // 4. tools/call on ping (or first tool)
    const targetTool = tools.find((t) => t.name === "ping") ?? tools[0];
    const callRes = await sendRequest(3, "tools/call", {
      name: targetTool.name,
      arguments: {},
    });
    assertCondition(!callRes.error, `tools/call(${targetTool.name}) returned error: ${JSON.stringify(callRes.error)}`);
    const callResult = callRes.result ?? {};
    assertCondition(Array.isArray(callResult.content), `tools/call(${targetTool.name}) missing content array`);
    checks.push({
      step: `tools/call(${targetTool.name})`,
      passed: true,
      detail: `content_items=${(callResult.content as unknown[]).length}`,
    });

    // 5. Optional echo_slim check if present
    const echoTool = tools.find((t) => t.name === "echo_slim");
    if (echoTool) {
      const echoRes = await sendRequest(4, "tools/call", {
        name: "echo_slim",
        arguments: { text: "hello-mcp" },
      });
      assertCondition(!echoRes.error, `tools/call(echo_slim) error: ${JSON.stringify(echoRes.error)}`);
      const echoText = JSON.stringify(echoRes.result ?? {});
      assertCondition(echoText.includes("hello-mcp"), "echo_slim response missing echoed text");
      checks.push({
        step: "tools/call(echo_slim)",
        passed: true,
        detail: "Echoed 'hello-mcp' successfully",
      });
    }

    // 6. Invalid method -> -32601
    const invalidRes = await sendRequest(5, "nonexistent/method", {});
    assertCondition(
      invalidRes.error !== undefined && invalidRes.error.code === -32601,
      `Expected -32601 for unknown method, got: ${JSON.stringify(invalidRes)}`,
    );
    checks.push({
      step: "error(-32601)",
      passed: true,
      detail: `Verified Method not found (-32601)`,
    });
  } finally {
    rl.close();
    child.stdin.end();
    child.kill();
  }

  const perToolFootprint = tools.map((tool) => {
    const bytes = Buffer.byteLength(JSON.stringify(tool), "utf8");
    return {
      name: tool.name,
      bytes,
      estTokens: Math.ceil(bytes / 4),
    };
  });

  const report = {
    status: "PASS",
    command: cmd,
    checks,
    tokenFootprint: {
      totalTools: tools.length,
      totalBytes: totalSchemaBytes,
      estimatedTokens,
      perTool: perToolFootprint,
    },
    stderrLines: stderrChunks.join("").trim() ? stderrChunks.join("").trim().split(/\r?\n/) : [],
  };

  console.log(JSON.stringify(report, null, 2));
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(JSON.stringify({ status: "FAIL", error: message }, null, 2));
  process.exit(1);
});
