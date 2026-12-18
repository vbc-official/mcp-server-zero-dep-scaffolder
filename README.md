# mcp-server-zero-dep-scaffolder

Zero-dependency JSON-RPC 2.0 `stdio` Model Context Protocol (MCP) server scaffolder and live conformance tester for Python 3.12 and Node.js 26.

Bộ khởi tạo MCP Server `stdio` JSON-RPC 2.0 không phụ thuộc (zero-dependency) và công cụ kiểm thử tuân thủ trực tiếp dành cho Python 3.12 và Node.js 26.

---

## Key Capabilities / Tính năng chính

- **Zero-Dependency Scaffolding (`scripts/scaffold_mcp_server.py`)**:
  - Uses Python 3.12 standard library only (`argparse`, `json`, `pathlib`).
  - Generates runnable `stdio` JSON-RPC 2.0 MCP servers in Python (`server.py`), Node.js ESM (`server.mjs`), or TypeScript (`server.ts`) from `templates/sample-mcp-spec.json`.
  - Strips redundant JSON Schema metadata (`$schema`, `title`, `examples`, `$id`, `$comment`) to keep `tools/list` payloads token-slim.
- **Live Conformance & Token-Footprint Tester (`scripts/mcp_conformance_tester.ts`)**:
  - Native Node 26 ESM TypeScript (type-stripping compatible, zero build step).
  - Spawns any MCP `stdio` server child process and executes live JSON-RPC 2.0 requests: `initialize`, `notifications/initialized`, `tools/list`, `tools/call`, and invalid method `-32601`.
  - Reports per-tool and total `tools/list` byte size and estimated token footprint.
- **Working Demo Server (`scripts/demo_stdio_server.js`)**:
  - Implements `ping` and `echo_slim` over `stdio` JSON-RPC 2.0 for immediate end-to-end verification.
- **Cross-Platform Automation**:
  - `scripts/run_mcp_scaffolder.sh` (Bash)
  - `scripts/Invoke-McpScaffolder.ps1` (PowerShell)

---

## Quick Start / Bắt đầu nhanh

### 1. Preview & Scaffold / Xem trước & Khởi tạo

```bash
python scripts/scaffold_mcp_server.py --spec templates/sample-mcp-spec.json --dry-run
python scripts/scaffold_mcp_server.py --spec templates/sample-mcp-spec.json --target all --out out
```

### 2. Run Live Conformance Test / Chạy kiểm thử trực tiếp

```bash
node scripts/mcp_conformance_tester.ts --cmd "node scripts/demo_stdio_server.js"
```

### 3. Run via Shell or PowerShell / Chạy qua Bash hoặc PowerShell

```bash
bash scripts/run_mcp_scaffolder.sh templates/sample-mcp-spec.json python out true
```

```powershell
.\scripts\Invoke-McpScaffolder.ps1 -Spec templates/sample-mcp-spec.json -Target python -DryRun
```

---

## Repository Structure / Cấu trúc thư mục

- `plugin.json`: Plugin manifest for Agent Marketplace & skill discovery.
- `SKILL.md` & `skills/mcp-server-zero-dep-scaffolder/SKILL.md`: Bilingual AI agent skill instructions.
- `scripts/scaffold_mcp_server.py`: Python 3.12 stdlib MCP server generator.
- `scripts/mcp_conformance_tester.ts`: Node 26 native TypeScript live JSON-RPC 2.0 conformance tester.
- `scripts/demo_stdio_server.js`: Zero-dependency Node.js `stdio` MCP demo server.
- `scripts/run_mcp_scaffolder.sh`: Bash runner script.
- `scripts/Invoke-McpScaffolder.ps1`: PowerShell runner script.
- `templates/sample-mcp-spec.json`: Sample token-slim MCP server specification.
- `templates/mcp-client-config.sample.json`: Sample client `mcpServers` configuration.
- `references/mcp-jsonrpc-stdio-protocol.md`: JSON-RPC 2.0 `stdio` protocol reference.
- `references/token-slim-tool-design.md`: Best practices for token-slim MCP tool schemas.

---

## License

MIT License (c) 2026 VBC. See [LICENSE](LICENSE).
