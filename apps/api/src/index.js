import express from 'express';
import cors from 'cors';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { config, isOriginAllowed, usingDefaultSecret } from './config.js';
import { connectDb } from './db.js';
import { seedIfEmpty } from './seed.js';
import { attachSocket, runtime } from './socket.js';
import api from './routes/api.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

if (!config.mongoUri) {
  throw new Error('Falta MONGODB_URI. En Vercel defínela en las variables del proyecto de la API.');
}
if (config.vercel && usingDefaultSecret) {
  throw new Error('Define JWT_SECRET en las variables del proyecto de la API en Vercel.');
}

const app = express();
app.set('trust proxy', 1);
app.use(cors({
  origin(origin, callback) {
    callback(null, isOriginAllowed(origin));
  },
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization'],
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS']
}));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'vigia-api',
    servicio: 'control-accesos-api',
    modo: 'tracking-geocercas',
    db: mongoose.connection.readyState === 1 ? 'conectada' : 'desconectada',
    sockets: true,
    socketPath: '/socket.io',
    socketTransport: config.vercel ? 'websocket' : 'polling,websocket',
    mobile: {
      auth: 'POST /api/auth/login',
      socketPath: '/socket.io',
      transports: config.vercel ? ['websocket'] : ['websocket', 'polling'],
      eventsIn: ['device:location', 'device:rename', 'access:validate'],
      eventsOut: ['devices:snapshot', 'device:update', 'device:remove', 'geofence:event', 'access:event']
    },
    redis: runtime.redis,
    timeZone: config.timeZone,
    zona: config.timeZone,
    vercel: config.vercel,
    hora: new Date().toISOString()
  });
});

app.use('/api', api);

app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'Ruta no encontrada' });
});

const webDist = path.resolve(__dirname, '../../web/dist');
const hasWeb = !config.vercel && existsSync(path.join(webDist, 'index.html'));
if (hasWeb) {
  app.use(express.static(webDist));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return next();
    }
    res.sendFile(path.join(webDist, 'index.html'));
  });
} else if (!config.vercel) {
  app.get('/', (_req, res) => {
    res.type('html').send(
      '<p>La consola aún no está compilada. Ejecuta <code>npm run build</code> y vuelve a abrir esta dirección, o usa <a href="http://localhost:5173">http://localhost:5173</a>.</p>'
    );
  });
} else {
  app.get('/', (_req, res) => {
    res.type('html').send(
      '<!doctype html><meta charset="utf-8"><title>Vigía API</title>' +
        '<body style="font-family:system-ui;padding:2rem;line-height:1.5">' +
        '<h1>Vigía API</h1>' +
        '<p>Este proyecto es solo la API. La app del celular usa este host por HTTPS.</p>' +
        '<p>Comprobación: <a href="/api/health">/api/health</a></p>' +
        '<p>Login: <code>POST /api/auth/login</code></p>' +
        '</body>'
    );
  });
}

app.use((error, _req, res, _next) => {
  if (error?.name === 'CastError') {
    return res.status(400).json({ message: 'Identificador inválido' });
  }
  if (error?.code === 11000) {
    return res.status(409).json({ message: 'Ese registro ya existe' });
  }
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  res.status(status).json({ message: error.message || 'Error interno' });
});

const server = http.createServer(app);
await attachSocket(server);
await connectDb();
await seedIfEmpty();

function lanAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((net) => net && net.family === 'IPv4' && !net.internal)
    .map((net) => net.address);
}

if (!config.vercel) {
  server.listen(config.port, '0.0.0.0', () => {
    if (usingDefaultSecret) {
      console.warn('JWT_SECRET no está definido. Se usa una clave de desarrollo.');
    }
    console.log(`Consola y API en http://localhost:${config.port}`);
    for (const address of lanAddresses()) {
      console.log(`API para el celular: http://${address}:${config.port}`);
    }
    if (!hasWeb) console.log('Consola web en http://localhost:5173');
  });
}

export default server;
