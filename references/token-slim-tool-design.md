# Token-Slim MCP Tool Schema Design

## Why Token Footprint Matters
Every MCP client injects the full `tools/list` payload into the model context window on every turn. Bloated tool descriptions, nested redundant schemas, and unused `default` or `examples` blocks waste context tokens and degrade tool-calling accuracy.

## Core Principles
1. **Concise Descriptions**: Keep tool `description` under 15 words and property `description` under 10 words.
2. **Flat Input Schemas**: Prefer shallow `object` schemas with explicit `required` arrays and `additionalProperties: false`.
3. **No Redundant Metadata**: Omit `$schema`, `title`, `examples`, and verbose prose inside `inputSchema`.
4. **Compact Responses**: Return structured JSON strings or concise key-value text in `content[0].text` rather than decorative markdown walls.
5. **Budget Target**: Aim for <= 120 tokens per tool definition (`~4 chars/token` heuristic) and <= 1,500 tokens total per server.

## Measuring Footprint
Use `scripts/mcp_conformance_tester.ts` to inspect live `tools/list` byte size and estimated token footprint (`Math.ceil(bytes / 4)`) during CI or local verification.
