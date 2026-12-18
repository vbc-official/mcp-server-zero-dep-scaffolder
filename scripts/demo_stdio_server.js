#!/usr/bin/env node
"use strict";

const readline = require("node:readline");

const SERVER_INFO = {
  name: "demo-zero-dep-mcp",
  version: "1.0.0",
};

const PROTOCOL_VERSION = "2024-11-05";

const TOOLS = [
  {
    name: "ping",
    description: "Check server liveness and return UTC timestamp.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "echo_slim",
    description: "Echo a compact text payload with byte length.",
    inputSchema: {
      type: "object",
      properties: {
        text: {
          type: "string",
          description: "Payload text to echo.",
        },
      },
      required: ["text"],
      additionalProperties: false,
    },
  },
];

function sendMessage(payload) {
  process.stdout.write(JSON.stringify(payload) + "\n");
}

function sendResult(id, result) {
  sendMessage({ jsonrpc: "2.0", id, result });
}

function sendError(id, code, message, data) {
  const error = data !== undefined ? { code, message, data } : { code, message };
  sendMessage({ jsonrpc: "2.0", id: id ?? null, error });
}

function handleToolCall(params) {
  const name = params && typeof params.name === "string" ? params.name : "";
  const args = params && typeof params.arguments === "object" && params.arguments !== null
    ? params.arguments
    : {};

  if (name === "ping") {
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            ok: true,
            server: SERVER_INFO.name,
            utc: new Date().toISOString(),
          }),
        },
      ],
      isError: false,
    };
  }

  if (name === "echo_slim") {
    if (typeof args.text !== "string") {
      return {
        content: [{ type: "text", text: "Invalid argument: 'text' must be a string." }],
        isError: true,
      };
    }
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            echo: args.text,
            bytes: Buffer.byteLength(args.text, "utf8"),
          }),
        },
      ],
      isError: false,
    };
  }

  return null;
}

function handleLine(line) {
  const trimmed = line.trim();
  if (!trimmed) {
    return;
  }

  let msg;
  try {
    msg = JSON.parse(trimmed);
  } catch (err) {
    sendError(null, -32700, "Parse error", String(err.message || err));
    return;
  }

  if (typeof msg !== "object" || msg === null || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    sendError(msg && msg.id !== undefined ? msg.id : null, -32600, "Invalid Request");
    return;
  }

  const hasId = Object.prototype.hasOwnProperty.call(msg, "id") && msg.id !== undefined;
  const id = msg.id;
  const method = msg.method;
  const params = msg.params || {};

  // Notifications must not emit a response
  if (!hasId) {
    return;
  }

  if (method === "initialize") {
    sendResult(id, {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {
        tools: {},
      },
      serverInfo: SERVER_INFO,
    });
    return;
  }

  if (method === "tools/list") {
    sendResult(id, { tools: TOOLS });
    return;
  }

  if (method === "tools/call") {
    const toolResult = handleToolCall(params);
    if (toolResult === null) {
      sendError(id, -32602, "Unknown tool: " + String(params.name || ""));
      return;
    }
    sendResult(id, toolResult);
    return;
  }

  sendError(id, -32601, "Method not found: " + method);
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on("line", handleLine);
rl.on("close", () => process.exit(0));
