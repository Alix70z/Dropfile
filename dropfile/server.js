// Dropfile Server: Static HTTP + WebSocket Signaling & Relay Server
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const { WebSocketServer } = require('ws');

const PORT = parseInt(process.env.PORT || '3000', 10);
const SALT = crypto.randomBytes(16).toString('hex');
const PUB = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

// Discover local network IPv4 addresses
function getLocalIps() {
  const nets = os.networkInterfaces();
  const results = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      // Skip over non-IPv4 and internal (127.0.0.1) addresses
      if (net.family === 'IPv4' && !net.internal) {
        results.push({ name, address: net.address });
      }
    }
  }
  return results;
}

// HTTP request handler: static assets + health + network info API
const srv = http.createServer((req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  // Health check endpoint
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return res.end('ok');
  }

  // Network info endpoint for client QR code & connection display
  if (req.url === '/api/network') {
    const interfaces = getLocalIps();
    const primaryIp = interfaces.length > 0 ? interfaces[0].address : '127.0.0.1';
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      status: 'online',
      port: PORT,
      interfaces,
      primaryIp,
      localUrl: `http://localhost:${PORT}`,
      networkUrl: `http://${primaryIp}:${PORT}`,
      peerCount: peers.size
    }));
  }

  // Static file serving
  let reqPath = decodeURIComponent(req.url.split('?')[0]);
  if (reqPath === '/' || reqPath === '') reqPath = '/index.html';
  const filePath = path.join(PUB, path.normalize(reqPath));

  // Security check: ensure path is within PUB
  if (!filePath.startsWith(PUB)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      // Fallback for SPA routing if needed
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not Found');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
    });
    fs.createReadStream(filePath).pipe(res);
  });
});

// WebSocket Server
const wss = new WebSocketServer({
  server: srv,
  path: '/ws',
  maxPayload: 10 * 1024 * 1024, // 10MB to allow relayed chunks if needed
  verifyClient: ({ origin, req }) => {
    if (!process.env.ALLOWED_ORIGIN) return true;
    const allowed = process.env.ALLOWED_ORIGIN.split(',').map(s => s.trim().replace(/\/+$/, ''));
    if (!origin) return true;
    const cleanOrigin = origin.replace(/\/+$/, '');
    return allowed.some(a => a === cleanOrigin || cleanOrigin.includes('localhost') || cleanOrigin.includes('127.0.0.1'));
  }
});

const peers = new Map();
const rooms = new Map();
const pending = new Map();

const ADJECTIVES = ['Super', 'Cosmic', 'Solar', 'Lunar', 'Neon', 'Cyber', 'Swift', 'Amber', 'Coral', 'Cobalt', 'Violet', 'Jade', 'Titan', 'Apex', 'Echo'];
const ANIMALS = ['Falcon', 'Phoenix', 'Wolf', 'Fox', 'Lynx', 'Otter', 'Panda', 'Eagle', 'Hawk', 'Tiger', 'Dolphin', 'Gecko', 'Raven', 'Cheetah'];

const rnd = arr => arr[crypto.randomInt(arr.length)];

// Robust Client IP extractor
function getClientIp(req) {
  const cf = req.headers['cf-connecting-ip'];
  if (cf && typeof cf === 'string') return cf.trim().replace(/^::ffff:/, '');

  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded && typeof forwarded === 'string') {
    const ips = forwarded.split(',').map(s => s.trim().replace(/^::ffff:/, '')).filter(Boolean);
    if (ips.length > 0) return ips[0];
  }

  const real = req.headers['x-real-ip'];
  if (real && typeof real === 'string') return real.trim().replace(/^::ffff:/, '');

  return (req.socket?.remoteAddress || '').replace(/^::ffff:/, '').trim();
}

const hash = val => crypto.createHash('sha256').update(SALT + val).digest('hex').slice(0, 16);

// Detect cloud hosting
const IS_CLOUD = !!(process.env.RENDER || process.env.RAILWAY_ENVIRONMENT || process.env.FLY_APP_NAME || process.env.DYNO || process.env.KOYEB_APP_NAME || process.env.KOYEB_DEPLOYMENT_DOMAIN || process.env.CLOUD_MODE);

// Group clients by network
function getNetworkKey(ip) {
  if (!ip || ip === '127.0.0.1' || ip === '::1') return 'lan';

  // Private IPv4 ranges -> same LAN
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/  .test(ip)) return 'lan';

  // Private IPv6
  if (/^(fe80|fc|fd)/i.test(ip)) return 'lan';

  // Public IPv6: group by /64 prefix
  if (ip.includes(':')) {
    const parts = ip.split(':').filter(Boolean);
    return 'v6:' + hash(parts.slice(0, 4).join(':'));
  }

  // Public IPv4: group by /24 subnet (carrier-grade NAT)
  const octets = ip.split('.');
  if (octets.length === 4) return 'cgnat:' + hash(octets.slice(0, 3).join('.'));

  return 'v4:' + hash(ip);
}

const tx = (peer, obj) => {
  if (peer && peer.ws && peer.ws.readyState === 1) {
    try {
      peer.ws.send(JSON.stringify(obj));
    } catch (e) {
      console.error('Send error:', e.message);
    }
  }
};

const join = (peer, key) => {
  if (!rooms.has(key)) rooms.set(key, new Set());
  rooms.get(key).add(peer.id);
  peer.keys.add(key);
};

const leave = (peer, key) => {
  const r = rooms.get(key);
  if (r) {
    r.delete(peer.id);
    if (!r.size) rooms.delete(key);
  }
  peer.keys.delete(key);
};

const leaveRooms = peer => {
  [...peer.keys].filter(k => k.startsWith('room:')).forEach(k => leave(peer, k));
};

function broadcast() {
  for (const p of peers.values()) {
    const list = [];
    for (const q of peers.values()) {
      if (q === p) continue;
      const sharedKeys = [...p.keys].filter(k => q.keys.has(k));
      if (!sharedKeys.length) continue;
      const kind = sharedKeys.some(k => k.startsWith('pair:'))
        ? 'paired'
        : sharedKeys.some(k => k.startsWith('room:'))
          ? 'room'
          : 'local';
      list.push({
        id: q.id,
        name: q.name,
        type: q.type,
        platform: q.platform || 'unknown',
        kind
      });
    }
    tx(p, { t: 'peers', list });
  }
}

// WebSocket Connection handling
wss.on('connection', (ws, req) => {
  const clientIp = getClientIp(req);
  const netKey = getNetworkKey(clientIp);

  const peer = {
    id: crypto.randomUUID(),
    ws,
    name: rnd(ADJECTIVES) + ' ' + rnd(ANIMALS),
    type: 'desktop',
    platform: 'desktop',
    ip: clientIp,
    keys: new Set(),
    isAlive: true
  };

  peers.set(peer.id, peer);
  join(peer, 'net:' + netKey);
  // On cloud deployments, also join a global group so all users share discovery
  if (IS_CLOUD) join(peer, 'net:cloud-global');

  // Send welcome packet with peer ID, default name, network group, and cloud mode flag
  tx(peer, {
    t: 'hello',
    id: peer.id,
    name: peer.name,
    networkKey: netKey,
    ip: clientIp,
    isCloud: IS_CLOUD
  });

  broadcast();

  // Heartbeat pong listener
  ws.on('pong', () => {
    peer.isAlive = true;
  });

  ws.on('message', data => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }

    switch (msg.t) {
      case 'ping':
        peer.isAlive = true;
        tx(peer, { t: 'pong' });
        break;

      case 'info':
        if (msg.name) peer.name = String(msg.name).trim().slice(0, 32);
        if (msg.type && ['mobile', 'tablet', 'desktop'].includes(msg.type)) peer.type = msg.type;
        if (msg.platform) peer.platform = String(msg.platform).slice(0, 16);
        (msg.pairs || []).slice(0, 100).forEach(s => {
          if (/^[0-9a-f]{32}$/.test(s)) join(peer, 'pair:' + s);
        });
        broadcast();
        break;

      case 'join-room': {
        const code = String(msg.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
        if (code.length < 3) {
          return tx(peer, { t: 'error', msg: 'Room code must be at least 3 characters' });
        }
        leaveRooms(peer);
        join(peer, 'room:' + code);
        tx(peer, { t: 'room', code });
        broadcast();
        break;
      }

      case 'leave-room':
        leaveRooms(peer);
        tx(peer, { t: 'room', code: null });
        broadcast();
        break;

      case 'pair-start': {
        const code = String(crypto.randomInt(100000, 999999));
        pending.set(code, {
          owner: peer.id,
          secret: crypto.randomBytes(16).toString('hex'),
          exp: Date.now() + 180000 // 3 minutes expiration
        });
        tx(peer, { t: 'pair-code', code, exp: 180 });
        break;
      }

      case 'pair-confirm': {
        const code = String(msg.code || '').trim();
        const entry = pending.get(code);
        const owner = entry && peers.get(entry.owner);

        if (!entry || entry.exp < Date.now() || !owner || owner === peer) {
          return tx(peer, { t: 'error', msg: 'Invalid or expired pairing code' });
        }

        pending.delete(code);
        const secret = entry.secret;
        [peer, owner].forEach(p => {
          join(p, 'pair:' + secret);
          tx(p, { t: 'paired', secret });
        });
        broadcast();
        break;
      }

      case 'signal': {
        // WebRTC signaling (offer/answer/candidate)
        const recipient = peers.get(msg.to);
        if (recipient && [...peer.keys].some(k => recipient.keys.has(k))) {
          tx(recipient, { t: 'signal', from: peer.id, data: msg.data });
        }
        break;
      }

      case 'relay': {
        // Fallback relay when direct WebRTC is blocked by firewall / symmetric NAT
        const recipient = peers.get(msg.to);
        if (recipient && [...peer.keys].some(k => recipient.keys.has(k))) {
          tx(recipient, { t: 'relay', from: peer.id, data: msg.data });
        }
        break;
      }
    }
  });

  ws.on('close', () => {
    [...peer.keys].forEach(k => leave(peer, k));
    peers.delete(peer.id);
    broadcast();
  });

  ws.on('error', () => {
    try { ws.close(); } catch {}
  });
});

// Periodic heartbeat to prevent proxies and mobile OS from closing idle WebSockets
const heartbeat = setInterval(() => {
  for (const [id, peer] of peers.entries()) {
    if (peer.isAlive === false) {
      try { peer.ws.terminate(); } catch {}
      peers.delete(id);
      continue;
    }
    peer.isAlive = false;
    try {
      peer.ws.ping();
    } catch {
      peers.delete(id);
    }
  }
}, 25000);

// Cleanup expired pairing codes
const pairCleanup = setInterval(() => {
  const now = Date.now();
  for (const [k, v] of pending.entries()) {
    if (v.exp < now) pending.delete(k);
  }
}, 30000);

// Start server on 0.0.0.0 to bind all network interfaces
srv.listen(PORT, '0.0.0.0', () => {
  const ips = getLocalIps();
  console.log('\n=============================================================');
  console.log('   🚀 DROPFILE - FAST LOCAL & P2P FILE SHARING SYSTEM');
  console.log('=============================================================');
  console.log(`   ➜ Local Access:    http://localhost:${PORT}`);
  if (ips.length > 0) {
    ips.forEach(net => {
      console.log(`   ➜ Network (${net.name}): http://${net.address}:${PORT}`);
    });
    console.log('\n   💡 Open the Network URL on your phone or other device');
    console.log('      on the same Wi-Fi network to start sharing files!');
  } else {
    console.log('   ➜ Connect your device to a Wi-Fi network for LAN sharing.');
  }
  console.log('=============================================================\n');
});
