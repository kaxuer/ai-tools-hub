/** 登录用户的 Debian 外网出口。未登录、跨站或内网目标一律拒绝。 */

const ISOLATION_HEADERS = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "credentialless",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Origin-Agent-Cluster": "?1"
};

function applyIsolationHeaders(headers) {
  const next = new Headers(headers);
  for (const [key, value] of Object.entries(ISOLATION_HEADERS)) next.set(key, value);
  return next;
}

export const WISP_PATH = "/linux/wisp";

const WISP_TCP = 1;
const WISP_UDP = 2;
const CLOSE_CLEAN = 2;
const CLOSE_REFUSED = 0x44;
const CLOSE_BLOCKED = 0x41;
const INITIAL_CREDIT = 128;
const MAX_STREAMS = 24;
const MAX_PACKET = 256 * 1024;

const BLOCKED_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata.google.com"
]);

function textResponse(status, body) {
  return new Response(body, {
    status,
    headers: applyIsolationHeaders({
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store"
    })
  });
}

export function isSameRequestOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

function ipv4ToInt(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return null;
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

export function isPrivateAddress(address) {
  const value = String(address || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!value) return true;
  if (value === "::1" || value === "0:0:0:0:0:0:0:1") return true;
  if (value.startsWith("fe80:") || value.startsWith("fc") || value.startsWith("fd")) return true;
  if (value.startsWith("::ffff:")) return isPrivateAddress(value.slice(7));
  const ip = ipv4ToInt(value);
  if (ip == null) return false;
  const octet = (shift) => (ip >>> shift) & 255;
  if (octet(24) === 0 || octet(24) === 10 || octet(24) === 127) return true;
  if (octet(24) === 169 && octet(16) === 254) return true;
  if (octet(24) === 172 && octet(16) >= 16 && octet(16) <= 31) return true;
  if (octet(24) === 192 && octet(16) === 168) return true;
  if (octet(24) === 100 && octet(16) >= 64 && octet(16) <= 127) return true;
  if (ip >= ipv4ToInt("224.0.0.0")) return true;
  return false;
}

export function isBlockedHostname(hostname) {
  const host = String(hostname || "").trim().toLowerCase().replace(/\.$/, "");
  if (!host || host.length > 253) return true;
  if (BLOCKED_HOSTS.has(host)) return true;
  if (host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".lan")) return true;
  if (host === "toai.work" || host.endsWith(".toai.work") || host === "ai.zezhi.work" || host.endsWith(".zezhi.work")) return true;
  if (isPrivateAddress(host)) return true;
  return !/^[a-z0-9.-]+$/.test(host) && !host.includes(":");
}

export function parseConnectPayload(payload) {
  if (!(payload instanceof Uint8Array) || payload.length < 4) return null;
  const type = payload[0];
  const port = payload[1] | (payload[2] << 8);
  const hostname = new TextDecoder().decode(payload.subarray(3)).trim().toLowerCase();
  if (!hostname || port < 1 || port > 65535) return null;
  return { type, port, hostname };
}

export async function packetBytes(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (data && typeof data.arrayBuffer === "function") return new Uint8Array(await data.arrayBuffer());
  return null;
}

function packet(type, streamId, payload = new Uint8Array()) {
  const out = new Uint8Array(5 + payload.length);
  out[0] = type;
  new DataView(out.buffer).setUint32(1, streamId, true);
  out.set(payload, 5);
  return out;
}

function continuePacket(streamId, credit = INITIAL_CREDIT) {
  const payload = new Uint8Array(4);
  new DataView(payload.buffer).setUint32(0, credit, true);
  return packet(3, streamId, payload);
}

async function defaultSession(request, env) {
  const { createAuth } = await import("./auth.js");
  return createAuth(env).api.getSession({ headers: request.headers });
}

async function defaultResolve(hostname) {
  if (isPrivateAddress(hostname) || /^\d+\.\d+\.\d+\.\d+$/.test(hostname) || hostname.includes(":")) {
    return [hostname];
  }
  const answers = [];
  for (const type of ["A", "AAAA"]) {
    const response = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(hostname)}&type=${type}`, {
      headers: { Accept: "application/dns-json" }
    });
    if (!response.ok) continue;
    const data = await response.json();
    for (const answer of data.Answer || []) {
      if (answer?.data) answers.push(String(answer.data));
    }
  }
  return answers;
}

async function defaultConnect(hostname, port) {
  const { connect } = await import("cloudflare:sockets");
  return connect({ hostname, port });
}

async function destinationAllowed(hostname, resolveHost) {
  if (isBlockedHostname(hostname)) return false;
  let addresses = [];
  try {
    addresses = await resolveHost(hostname);
  } catch {
    return false;
  }
  if (!addresses.length) return false;
  return addresses.every((address) => !isPrivateAddress(address));
}

function attachWisp(server, { resolveHost, connectHost }) {
  const streams = new Map();

  const send = (bytes) => {
    try { server.send(bytes); } catch {}
  };

  const closeStream = (streamId, reason) => {
    const stream = streams.get(streamId);
    if (!stream) return;
    streams.delete(streamId);
    try { stream.writer?.close?.(); } catch {}
    try { stream.socket?.close?.(); } catch {}
    send(packet(4, streamId, Uint8Array.of(reason)));
  };

  server.addEventListener("message", (event) => {
    void onMessage(event.data);
  });
  server.addEventListener("close", () => {
    for (const streamId of [...streams.keys()]) closeStream(streamId, CLOSE_CLEAN);
  });

  async function onMessage(data) {
    const bytes = await packetBytes(data);
    if (!bytes || bytes.length < 5 || bytes.length > MAX_PACKET) return;
    const type = bytes[0];
    const streamId = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(1, true);
    const payload = bytes.subarray(5);

    if (type === 1) {
      if (streams.has(streamId) || streams.size >= MAX_STREAMS) {
        send(packet(4, streamId, Uint8Array.of(CLOSE_REFUSED)));
        return;
      }
      const target = parseConnectPayload(payload);
      if (!target || target.type === WISP_UDP) {
        send(packet(4, streamId, Uint8Array.of(target?.type === WISP_UDP ? 0x48 : CLOSE_BLOCKED)));
        return;
      }
      if (target.type !== WISP_TCP || !(await destinationAllowed(target.hostname, resolveHost))) {
        send(packet(4, streamId, Uint8Array.of(CLOSE_BLOCKED)));
        return;
      }
      try {
        const socket = await connectHost(target.hostname, target.port);
        const writer = socket.writable.getWriter();
        streams.set(streamId, { socket, writer });
        send(continuePacket(streamId));
        void pumpSocket(streamId, socket);
      } catch {
        send(packet(4, streamId, Uint8Array.of(CLOSE_REFUSED)));
      }
      return;
    }

    const stream = streams.get(streamId);
    if (!stream) return;
    if (type === 2) {
      try {
        await stream.writer.write(payload);
        send(continuePacket(streamId));
      } catch {
        closeStream(streamId, CLOSE_REFUSED);
      }
      return;
    }
    if (type === 4) closeStream(streamId, CLOSE_CLEAN);
  }

  async function pumpSocket(streamId, socket) {
    const reader = socket.readable.getReader();
    try {
      while (streams.has(streamId)) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value?.byteLength) send(packet(2, streamId, value instanceof Uint8Array ? value : new Uint8Array(value)));
      }
      closeStream(streamId, CLOSE_CLEAN);
    } catch {
      closeStream(streamId, CLOSE_REFUSED);
    }
  }

  send(continuePacket(0));
}

export async function serveWispProxy(request, env, deps = {}) {
  if (!isSameRequestOrigin(request)) return textResponse(403, "forbidden");
  let session = null;
  try {
    session = await (deps.getSession || defaultSession)(request, env);
  } catch {
    session = null;
  }
  if (!session?.user) return textResponse(401, "login required");

  const upgrade = String(request.headers.get("Upgrade") || "").toLowerCase();
  if (upgrade !== "websocket" || typeof WebSocketPair !== "function") {
    return textResponse(426, "websocket required");
  }

  const pair = new WebSocketPair();
  const client = pair[0];
  const server = pair[1];
  server.accept();
  attachWisp(server, {
    resolveHost: deps.resolveHost || defaultResolve,
    connectHost: deps.connectHost || defaultConnect
  });
  return new Response(null, {
    status: 101,
    webSocket: client,
    headers: applyIsolationHeaders({ "Cache-Control": "no-store" })
  });
}
