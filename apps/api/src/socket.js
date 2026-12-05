import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { config, isOriginAllowed } from './config.js';
import { User } from './models/User.js';
import {
  setBroadcaster,
  setDeviceBroadcaster,
  setDeviceRemoval,
  setGeofenceEventBroadcaster,
  setGeofenceChangeBroadcaster,
  setGeofenceRemoval
} from './services/hub.js';
import { validateAccess } from './services/access.js';
import { listRecentDevices, renameDevice, saveDeviceFix } from './services/devices.js';
import { listGeofences, listRecentGeofenceEvents } from './services/geofences.js';

export const runtime = { redis: false };

export async function attachSocket(server) {
  // Apps nativas (Flutter) no mandan Origin; Vercel solo admite websocket.
  const io = new Server(server, {
    path: '/socket.io',
    transports: config.vercel ? ['websocket'] : ['polling', 'websocket'],
    allowUpgrades: !config.vercel,
    perMessageDeflate: false,
    pingInterval: 25000,
    pingTimeout: 20000,
    cors: {
      origin(origin, callback) {
        callback(null, isOriginAllowed(origin));
      },
      methods: ['GET', 'POST'],
      credentials: true
    },
    allowRequest(req, callback) {
      // Acepta el handshake del celular aunque no traiga Origin.
      callback(null, true);
    }
  });

  if (process.env.REDIS_URL) {
    try {
      const { createClient } = await import('redis');
      const { createAdapter } = await import('@socket.io/redis-adapter');
      const publisher = createClient({ url: process.env.REDIS_URL });
      const subscriber = publisher.duplicate();
      await Promise.all([publisher.connect(), subscriber.connect()]);
      io.adapter(createAdapter(publisher, subscriber));
      runtime.redis = true;
      console.log('Socket.io comparte eventos entre instancias con Redis');
    } catch (error) {
      console.error('Redis no quedó conectado. Los eventos en vivo solo llegan a la misma instancia.');
      console.error(error.message);
    }
  }

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('No autenticado'));
      const payload = jwt.verify(token, config.jwtSecret);
      const user = await User.findById(payload.sub);
      if (!user || !user.active) return next(new Error('No autenticado'));
      socket.user = { id: user.id, name: user.name, role: user.role };
      next();
    } catch {
      next(new Error('Sesión inválida'));
    }
  });

  io.on('connection', (socket) => {
    socket.join('consola');

    socket.on('device:location', async (payload = {}, ack) => {
      try {
        const device = await saveDeviceFix(payload, socket.user);
        if (typeof ack === 'function') ack({ ok: true, device });
      } catch (error) {
        if (typeof ack === 'function') ack({ ok: false, message: error.message || 'No se pudo guardar la posición' });
      }
    });

    socket.on('device:rename', async (payload = {}, ack) => {
      try {
        const device = await renameDevice(payload, socket.user);
        if (typeof ack === 'function') ack({ ok: true, device });
      } catch (error) {
        if (typeof ack === 'function') ack({ ok: false, message: error.message || 'No se pudo renombrar' });
      }
    });

    socket.on('access:validate', async (payload = {}, ack) => {
      try {
        const result = await validateAccess({
          code: payload.code,
          accessPointId: payload.accessPointId,
          source: payload.source || 'socket',
          operator: socket.user
        });
        if (typeof ack === 'function') ack(result);
      } catch (error) {
        if (typeof ack === 'function') {
          ack({ ok: false, granted: false, reason: 'No se pudo validar el acceso', message: error.message });
        }
      }
    });

    listRecentDevices()
      .then((items) => socket.emit('devices:snapshot', items))
      .catch(() => socket.emit('devices:snapshot', []));

    listGeofences()
      .then((items) => socket.emit('geofences:snapshot', items))
      .catch(() => socket.emit('geofences:snapshot', []));

    listRecentGeofenceEvents(40)
      .then((items) => socket.emit('geofence:events:snapshot', items))
      .catch(() => socket.emit('geofence:events:snapshot', []));
  });

  setBroadcaster((event) => {
    io.to('consola').emit('access:event', event);
  });
  setDeviceBroadcaster((device) => {
    io.to('consola').emit('device:update', device);
  });
  setDeviceRemoval((id) => {
    io.to('consola').emit('device:remove', id);
  });
  setGeofenceEventBroadcaster((event) => {
    io.to('consola').emit('geofence:event', event);
  });
  setGeofenceChangeBroadcaster((geofence) => {
    io.to('consola').emit('geofence:update', geofence);
  });
  setGeofenceRemoval((id) => {
    io.to('consola').emit('geofence:remove', id);
  });

  return io;
}
