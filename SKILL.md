---
name: mcp-server-zero-dep-scaffolder
description: "Scaffold zero-dependency JSON-RPC 2.0 stdio MCP servers in Python or Node.js/TypeScript and run live conformance & token-footprint tests. | Khởi tạo MCP server stdio JSON-RPC 2.0 không phụ thuộc bằng Python hoặc Node.js/TypeScript và kiểm thử tuân thủ trực tiếp kèm đo dung lượng token."
---

# MCP Server Zero-Dep Scaffolder

> **Language Rule / Quy tắc ngôn ngữ:** Respond in the same language as the user's request (English or Vietnamese). Keep code identifiers, JSON-RPC method names, and file paths verbatim.

## Overview / Tổng quan

This skill scaffolds minimal, zero-dependency Model Context Protocol (MCP) servers over `stdio` JSON-RPC 2.0 from a compact JSON specification (`templates/sample-mcp-spec.json`) and verifies live protocol compliance using a Node 26 native TypeScript tester.

Kỹ năng này giúp khởi tạo MCP server tối giản, không dùng thư viện ngoài qua `stdio` JSON-RPC 2.0 từ file đặc tả JSON (`templates/sample-mcp-spec.json`) và kiểm thử giao thức trực tiếp bằng bộ test TypeScript chạy nguyên bản trên Node 26.

## Workflow / Quy trình thực hiện

1. **Design Token-Slim Tool Schemas**:
   - Read [token-slim-tool-design.md](references/token-slim-tool-design.md) before adding new tools to `templates/sample-mcp-spec.json`.
   - Keep descriptions concise, flatten schemas, and avoid `$schema`, `title`, or `examples`.
2. **Scaffold the Server**:
   - Preview with dry-run:
     ```bash
     python scripts/scaffold_mcp_server.py --spec templates/sample-mcp-spec.json --dry-run
     ```
   - Generate Python (`python`), Node.js (`node`), TypeScript (`ts`), or all (`all`):
     ```bash
     python scripts/scaffold_mcp_server.py --spec templates/sample-mcp-spec.json --target all --out out
     ```
3. **Run Live Conformance & Token Footprint Test**:
   - Execute the Node 26 ESM type-stripping conformance harness against the demo or scaffolded server:
     ```bash
     node scripts/mcp_conformance_tester.ts --cmd "node scripts/demo_stdio_server.js"
     ```
   - Verifies: `initialize`, `notifications/initialized`, `tools/list`, `tools/call`, `-32601` unknown method error, and reports `tools/list` byte/token footprint.
4. **Cross-Platform Wrappers**:
   - Bash: `scripts/run_mcp_scaffolder.sh`
   - PowerShell: `scripts/Invoke-McpScaffolder.ps1`

## Protocol & References / Tài liệu tham khảo

- [MCP JSON-RPC 2.0 stdio Protocol](references/mcp-jsonrpc-stdio-protocol.md)
- [Token-Slim Tool Design](references/token-slim-tool-design.md)
- [Sample MCP Spec](templates/sample-mcp-spec.json)
- [Sample Client Config](templates/mcp-client-config.sample.json)
