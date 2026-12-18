# MCP JSON-RPC 2.0 `stdio` Protocol Reference

## Transport Framing
- **Channel**: `stdin` (client -> server) and `stdout` (server -> client).
- **Framing**: Newline-delimited JSON (`\n` per JSON-RPC 2.0 message). Never write human logs or banners to `stdout`; direct all diagnostics to `stderr`.
- **Encoding**: UTF-8 without BOM.

## Lifecycle & Required Methods
1. **`initialize` (Request)**:
   - Client sends `protocolVersion`, `capabilities`, and `clientInfo`.
   - Server responds with `protocolVersion` (e.g., `"2024-11-05"`), `capabilities: { "tools": {} }`, and `serverInfo: { "name", "version" }`.
2. **`notifications/initialized` (Notification)**:
   - Client sends notification with no `id` field.
   - Server MUST NOT send a JSON-RPC response for notifications.
3. **`tools/list` (Request)**:
   - Server returns `{ "tools": [ { "name", "description", "inputSchema" } ] }`.
4. **`tools/call` (Request)**:
   - Params: `{ "name": "<tool_name>", "arguments": { ... } }`.
   - Success response: `{ "content": [ { "type": "text", "text": "..." } ], "isError": false }`.
5. **Error Handling**:
   - Unknown method: `-32601` (`Method not found`).
   - Invalid params: `-32602` (`Invalid params`).
   - Parse error: `-32700` (`Parse error`).
   - Invalid request: `-32600` (`Invalid Request`).

## Conformance Checklist
- Reject non-object or malformed JSON with `-32700`.
- Ignore or process notifications without emitting a response object.
- Echo the exact `id` (number or string) on every request response.
- Keep `stdout` strictly reserved for JSON-RPC frames.
