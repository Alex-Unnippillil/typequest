// Optional four-seat LAN server, no npm dependencies or public signaling needed.
import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { isIPv4 } from 'node:net';
import { networkInterfaces } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.avif': 'image/avif', '.wav': 'audio/wav', '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
};

function lanIP() {
  if (isIPv4(process.env.LAN_ADDRESS)) return process.env.LAN_ADDRESS;
  try {
    const adapters = Object.entries(networkInterfaces())
      .filter(([name]) => !/virtual|vmware|docker|veth|vbox|vethernet|loopback/i.test(name));
    return adapters.flatMap(([, entries]) => entries).find(({ address, internal }) =>
      !internal && isIPv4(address) && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address)
    )?.address;
  } catch {
    return undefined; // Some sandboxes don't support network interface enumeration.
  }
}

function finish(res, code) {
  res.writeHead(code).end();
}
async function serveFile(req, res, path, address) {
  const file = path === '/' ? '/index.html' : path;
  const type = mime[extname(file)];
  // Only public assets and scripts. Keep source tests, .git and server files private.
  if (!type || file === '/package.json' ||
      !/^\/(?:(?:assets|audio|fonts|vendor)\/(?:[\w-]+\/)*)?[\w-][\w.-]*$/.test(file)) {
    return finish(res, 404);
  }
  const target = join(root, file);
  if (await realpath(target) !== target) return finish(res, 404);
  const data = await readFile(target);
  if (file === '/rooms.js') {
    res.setHeader('X-TypeQuest-Rooms', '1');
    if (address && /^(?:localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host)) {
      res.setHeader('X-TypeQuest-Address', address);
    }
  }
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length });
  res.end(req.method === 'HEAD' ? undefined : data);
}

async function readPacket(req) {
  let raw = '';
  req.setEncoding('utf8');
  for await (const part of req) {
    raw += part;
    if (raw.length > 16_384) return null;
  }
  try { return JSON.parse(raw); } catch { return null; }
}

export function createGameServer(address = lanIP()) {
  const rooms = new Map();
  function endRoom(room) {
    if (rooms.get(room.id) !== room) return;
    rooms.delete(room.id);
    for (const { stream } of room.players.values()) stream.end();
    room.players.clear();
  }
  function disconnect(room, token) {
    const player = room.players.get(token);
    if (!player) return;
    if (player.self === 'host') return endRoom(room);
    room.players.delete(token);
    room.owner.write(JSON.stringify({ status: 'left', player: player.self }) + '\n');
  }
  function connect(res, { id, token, host, self }) {
    let room = rooms.get(id);
    if (host) {
      if (self !== 'host') return finish(res, 400);
      if (room) return finish(res, 409);
      if (rooms.size >= 64) return finish(res, 503);
      room = { id, owner: res, players: new Map() };
      rooms.set(id, room);
    } else {
      if (!room) return finish(res, 404);
      if (typeof self !== 'string' || !/^[0-9a-f]{32}$/.test(self)) return finish(res, 400);
      if (room.players.size >= 4 || room.players.has(token) ||
          [...room.players.values()].some(p => p.self === self)) return finish(res, 409);
    }
    room.players.set(token, { self, stream: res });
    res.on('close', () => disconnect(room, token));
    res.writeHead(200, {
      'Content-Type': 'application/x-ndjson',
      'X-Accel-Buffering': 'no',
    });
    if (!host) room.owner.write(JSON.stringify({ status: 'join', player: self }) + '\n');
    res.write('{"status":"connected"}\n');
  }
  function forward(res, { id, token, message, drop, to, reason }) {
    const room = rooms.get(id);
    const source = room?.players.get(token);
    if (!source) return finish(res, 403);
    const host = source.self === 'host';
    if (!host && (drop || to)) return finish(res, 403);
    if (drop) {
      if (typeof to !== 'string' || !to || typeof reason !== 'string') return finish(res, 400);
    } else if (!message || typeof message !== 'object' || Array.isArray(message)) return finish(res, 400);

    for (const [key, { self, stream }] of room.players) {
      if (token === key || (host ? to && self !== to : self !== 'host')) continue;
      if (stream.writableLength > 64_000) {
        stream.destroy();
        continue;
      }
      if (drop) {
        room.players.delete(key);
        stream.end(JSON.stringify({ status: 'reject', reason: reason.slice(0, 150) }) + '\n');
      } else {
        stream.write(JSON.stringify({ message, from: source.self }) + '\n');
      }
    }
    finish(res, 204);
  }

  const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const path = req.url.split('?')[0];
    try {
      if (req.method === 'HEAD' || req.method === 'GET') {
        return await serveFile(req, res, path, address);
      }
      if (req.method !== 'POST' || !['/_room/connect', '/_room/send'].includes(path)) return finish(res, 404);
      if (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host &&
          req.headers.origin !== 'https://' + req.headers.host) return finish(res, 403);
      if (req.headers['content-type'] !== 'application/json') return finish(res, 415);
      if (Number(req.headers['content-length']) > 16_384) return finish(res, 413);
      const packet = await readPacket(req);
      if (!packet || ![packet.id, packet.token].every(value =>
        typeof value === 'string' && /^[a-f0-9]{32}$/.test(value)
      )) return finish(res, 400);
      if (path === '/_room/send') return forward(res, packet);
      if (typeof packet.host !== 'boolean') return finish(res, 400);
      connect(res, packet);
    } catch {
      if (res.headersSent) res.destroy();
      else finish(res, 404);
    }
  });

  const heartbeat = setInterval(() => {
    for (const room of rooms.values()) {
      for (const { stream } of room.players.values()) stream.write('\n');
    }
  }, 10_000);
  heartbeat.unref();
  server.on('close', () => clearInterval(heartbeat));
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const address = lanIP();
  const server = createGameServer(address);
  server.listen(Number(process.env.PORT || 8080), '0.0.0.0', () => {
    const { port } = server.address();
    console.log('TypeQuest is running at http://localhost:' + port + '/');
    if (address) console.log('Local network URL: http://' + address + ':' + port + '/');
    else console.log('To invite a LAN friend, open the game using this computer’s LAN IP or set LAN_ADDRESS.');
  });
}
