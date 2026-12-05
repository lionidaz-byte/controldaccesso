import { io } from 'socket.io-client';
import { apiBase } from './config.js';

let socket;

export function getSocket() {
  return socket;
}

export function connectLive(token) {
  disconnectLive();
  // En Vercel el long-polling no funciona; el móvil y la consola usan solo websocket.
  const remote = Boolean(apiBase) || import.meta.env.PROD;
  socket = io(apiBase || undefined, {
    auth: { token },
    path: '/socket.io',
    transports: remote ? ['websocket'] : ['websocket', 'polling'],
    upgrade: !remote,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
    timeout: 20000
  });
  return socket;
}

export function disconnectLive() {
  if (!socket) return;
  socket.removeAllListeners();
  socket.disconnect();
  socket = null;
}

export function publishFix(position) {
  if (!socket?.connected) return;
  socket.emit('device:location', {
    deviceKey: position.deviceKey,
    name: position.name,
    lat: position.coords.latitude,
    lng: position.coords.longitude,
    accuracy: position.coords.accuracy,
    heading: position.coords.heading,
    speed: position.coords.speed,
    source: position.source || 'web'
  });
}

export function renameRemoteDevice(deviceKey, name) {
  if (!socket?.connected) return;
  socket.emit('device:rename', { deviceKey, name });
}
