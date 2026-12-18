#!/usr/bin/env python3
"""Zero-dependency JSON-RPC 2.0 stdio MCP server scaffolder (Python 3.12 stdlib)."""

from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Any

STRIP_SCHEMA_KEYS = {"$schema", "title", "examples", "$id", "$comment"}


def slim_schema(node: Any) -> Any:
    """Recursively strip verbose JSON Schema keys to minimize token footprint."""
    if isinstance(node, dict):
        cleaned: dict[str, Any] = {}
        for key, value in node.items():
            if key in STRIP_SCHEMA_KEYS:
                continue
            cleaned[key] = slim_schema(value)
        return cleaned
    if isinstance(node, list):
        return [slim_schema(item) for item in node]
    return node


def slim_tools(tools: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Return token-slimmed MCP tool definitions."""
    result: list[dict[str, Any]] = []
    for tool in tools:
        entry: dict[str, Any] = {
            "name": str(tool["name"]).strip(),
            "description": " ".join(str(tool.get("description", "")).split()),
            "inputSchema": slim_schema(tool.get("inputSchema", {"type": "object", "properties": {}})),
        }
        result.append(entry)
    return result


def estimate_tokens(tools: list[dict[str, Any]]) -> tuple[int, int]:
    """Return (bytes, estimated_tokens) for serialized tools/list payload."""
    raw = json.dumps(tools, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    return len(raw), math.ceil(len(raw) / 4)


def render_python_server(spec: dict[str, Any], tools: list[dict[str, Any]]) -> str:
    """Render a runnable zero-dependency Python 3.12 stdio MCP server."""
    server_name = spec.get("name", "zero-dep-mcp")
    version = spec.get("version", "1.0.0")
    protocol_version = spec.get("protocolVersion", "2024-11-05")
    tools_json = json.dumps(tools, indent=2, ensure_ascii=False)

    return f'''#!/usr/bin/env python3
"""Zero-dependency JSON-RPC 2.0 stdio MCP server: {server_name}."""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from typing import Any

SERVER_INFO = {{"name": {json.dumps(server_name)}, "version": {json.dumps(version)}}}
PROTOCOL_VERSION = {json.dumps(protocol_version)}
TOOLS: list[dict[str, Any]] = {tools_json}
KV_STORE: dict[str, str] = {{"status": "ready", "mode": "zero-dep"}}


def send_message(payload: dict[str, Any]) -> None:
    sys.stdout.write(json.dumps(payload, ensure_ascii=False) + "\\n")
    sys.stdout.flush()


def send_result(req_id: Any, result: dict[str, Any]) -> None:
    send_message({{"jsonrpc": "2.0", "id": req_id, "result": result}})


def send_error(req_id: Any, code: int, message: str) -> None:
    send_message({{"jsonrpc": "2.0", "id": req_id, "error": {{"code": code, "message": message}}}})


def call_tool(name: str, args: dict[str, Any]) -> dict[str, Any] | None:
    if name == "ping":
        return {{
            "content": [{{"type": "text", "text": json.dumps({{"ok": True, "utc": datetime.now(timezone.utc).isoformat()}})}}],
            "isError": False,
        }}
    if name == "echo_slim":
        text = str(args.get("text", ""))
        return {{
            "content": [{{"type": "text", "text": json.dumps({{"echo": text, "bytes": len(text.encode("utf-8"))}})}}],
            "isError": False,
        }}
    if name == "kv_lookup":
        key = str(args.get("key", ""))
        val = KV_STORE.get(key)
        return {{
            "content": [{{"type": "text", "text": json.dumps({{"key": key, "value": val}})}}],
            "isError": False,
        }}
    known = {{t["name"] for t in TOOLS}}
    if name in known:
        return {{
            "content": [{{"type": "text", "text": json.dumps({{"tool": name, "args": args}})}}],
            "isError": False,
        }}
    return None


def main() -> None:
    for line in sys.stdin:
        raw = line.strip()
        if not raw:
            continue
        try:
            msg = json.loads(raw)
        except json.JSONDecodeError as exc:
            send_error(None, -32700, f"Parse error: {{exc}}")
            continue

        if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0" or not isinstance(msg.get("method"), str):
            send_error(msg.get("id") if isinstance(msg, dict) else None, -32600, "Invalid Request")
            continue

        if "id" not in msg or msg["id"] is None:
            continue

        req_id = msg["id"]
        method = msg["method"]
        params = msg.get("params") or {{}}

        if method == "initialize":
            send_result(
                req_id,
                {{
                    "protocolVersion": PROTOCOL_VERSION,
                    "capabilities": {{"tools": {{}}}},
                    "serverInfo": SERVER_INFO,
                }},
            )
        elif method == "tools/list":
            send_result(req_id, {{"tools": TOOLS}})
        elif method == "tools/call":
            tool_name = str(params.get("name", ""))
            tool_args = params.get("arguments") if isinstance(params.get("arguments"), dict) else {{}}
            res = call_tool(tool_name, tool_args)
            if res is None:
                send_error(req_id, -32602, f"Unknown tool: {{tool_name}}")
            else:
                send_result(req_id, res)
        else:
            send_error(req_id, -32601, f"Method not found: {{method}}")


if __name__ == "__main__":
    main()
'''


def render_node_server(spec: dict[str, Any], tools: list[dict[str, Any]], typescript: bool) -> str:
    """Render a runnable zero-dependency Node.js/TypeScript ESM stdio MCP server."""
    server_name = spec.get("name", "zero-dep-mcp")
    version = spec.get("version", "1.0.0")
    protocol_version = spec.get("protocolVersion", "2024-11-05")
    tools_json = json.dumps(tools, indent=2, ensure_ascii=False)
    type_ann = ": string" if typescript else ""
    any_ann = ": Record<string, unknown>" if typescript else ""
    void_ann = ": void" if typescript else ""

    return f'''import readline from "node:readline";

const SERVER_INFO = {{ name: {json.dumps(server_name)}, version: {json.dumps(version)} }};
const PROTOCOL_VERSION = {json.dumps(protocol_version)};
const TOOLS = {tools_json};

function sendMessage(payload{any_ann}){void_ann} {{
  process.stdout.write(JSON.stringify(payload) + "\\n");
}}

function sendResult(id{": number | string" if typescript else ""}, result{any_ann}){void_ann} {{
  sendMessage({{ jsonrpc: "2.0", id, result }});
}}

function sendError(id{": number | string | null" if typescript else ""}, code{": number" if typescript else ""}, message{type_ann}){void_ann} {{
  sendMessage({{ jsonrpc: "2.0", id, error: {{ code, message }} }});
}}

function callTool(name{type_ann}, args{any_ann}) {{
  if (name === "ping") {{
    return {{
      content: [{{ type: "text", text: JSON.stringify({{ ok: true, utc: new Date().toISOString() }}) }}],
      isError: false,
    }};
  }}
  if (name === "echo_slim") {{
    const text = String(args.text ?? "");
    return {{
      content: [{{ type: "text", text: JSON.stringify({{ echo: text, bytes: Buffer.byteLength(text, "utf8") }}) }}],
      isError: false,
    }};
  }}
  const exists = TOOLS.some((t) => t.name === name);
  if (exists) {{
    return {{
      content: [{{ type: "text", text: JSON.stringify({{ tool: name, args }}) }}],
      isError: false,
    }};
  }}
  return null;
}}

const rl = readline.createInterface({{ input: process.stdin, crlfDelay: Infinity }});

rl.on("line", (line{type_ann}) => {{
  const trimmed = line.trim();
  if (!trimmed) return;
  let msg{": Record<string, unknown>" if typescript else ""};
  try {{
    msg = JSON.parse(trimmed);
  }} catch {{
    sendError(null, -32700, "Parse error");
    return;
  }}
  if (typeof msg !== "object" || msg === null || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {{
    sendError(null, -32600, "Invalid Request");
    return;
  }}
  if (msg.id === undefined || msg.id === null) {{
    return;
  }}
  const id = msg.id{" as number | string" if typescript else ""};
  const method = msg.method;
  const params = (typeof msg.params === "object" && msg.params !== null ? msg.params : {{}}){" as Record<string, unknown>" if typescript else ""};

  if (method === "initialize") {{
    sendResult(id, {{ protocolVersion: PROTOCOL_VERSION, capabilities: {{ tools: {{}} }}, serverInfo: SERVER_INFO }});
  }} else if (method === "tools/list") {{
    sendResult(id, {{ tools: TOOLS }});
  }} else if (method === "tools/call") {{
    const toolName = String(params.name ?? "");
    const toolArgs = (typeof params.arguments === "object" && params.arguments !== null ? params.arguments : {{}}){" as Record<string, unknown>" if typescript else ""};
    const res = callTool(toolName, toolArgs);
    if (res === null) {{
      sendError(id, -32602, `Unknown tool: ${{toolName}}`);
    }} else {{
      sendResult(id, res);
    }}
  }} else {{
    sendError(id, -32601, `Method not found: ${{method}}`);
  }}
}});
'''


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Scaffold a zero-dependency JSON-RPC 2.0 stdio MCP server.")
    parser.add_argument("--spec", default="templates/sample-mcp-spec.json", help="Path to MCP spec JSON file.")
    parser.add_argument("--target", choices=("python", "node", "ts", "all"), default="python", help="Target runtime.")
    parser.add_argument("--out", default="out", help="Output root directory.")
    parser.add_argument("--dry-run", action="store_true", help="Preview generated files and token footprint without writing.")
    args = parser.parse_args(argv)

    spec_path = Path(args.spec)
    if not spec_path.is_file():
        print(f"ERROR: Spec file not found: {spec_path}", file=sys.stderr)
        return 1

    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    server_name = str(spec.get("name", "zero-dep-mcp"))
    raw_tools = spec.get("tools", [])
    tools = slim_tools(raw_tools)
    byte_count, est_tokens = estimate_tokens(tools)

    out_dir = Path(args.out) / server_name
    planned: dict[Path, str] = {}

    if args.target in ("python", "all"):
        planned[out_dir / "server.py"] = render_python_server(spec, tools)
    if args.target in ("node", "all"):
        planned[out_dir / "server.mjs"] = render_node_server(spec, tools, typescript=False)
    if args.target in ("ts", "all"):
        planned[out_dir / "server.ts"] = render_node_server(spec, tools, typescript=True)

    summary = {
        "status": "DRY_RUN" if args.dry_run else "GENERATED",
        "serverName": server_name,
        "target": args.target,
        "toolCount": len(tools),
        "schemaBytes": byte_count,
        "estimatedTokens": est_tokens,
        "files": [str(p) for p in planned],
    }

    if args.dry_run:
        print(json.dumps(summary, indent=2))
        return 0

    out_dir.mkdir(parents=True, exist_ok=True)
    for file_path, content in planned.items():
        file_path.write_text(content, encoding="utf-8")

    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
