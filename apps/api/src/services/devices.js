import { Device } from '../models/Device.js';
import { httpError } from './httpError.js';
import { publishDevice } from './hub.js';
import { evaluateDeviceGeofences } from './geofences.js';

const deviceKeyPattern = /^[A-Za-z0-9_-]{8,80}$/;

export function plain(doc) {
  return JSON.parse(JSON.stringify(doc));
}

function readFix(payload, user) {
  const deviceKey = String(payload.deviceKey || '');
  const lat = Number(payload.lat);
  const lng = Number(payload.lng);
  if (!deviceKeyPattern.test(deviceKey)) throw httpError(400, 'Identificador de dispositivo inválido');
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw httpError(400, 'Coordenadas inválidas');
  }
  if (lat === 0 && lng === 0) throw httpError(400, 'La posición recibida no es una ubicación real');

  const accuracy = Number(payload.accuracy);
  const heading = Number(payload.heading);
  const speed = Number(payload.speed);
  const name = String(payload.name || '').trim().slice(0, 80) || user.name;

  return {
    deviceKey,
    name,
    lat,
    lng,
    accuracy: Number.isFinite(accuracy) && accuracy >= 0 ? Math.round(accuracy) : null,
    heading: Number.isFinite(heading) ? heading : null,
    speed: Number.isFinite(speed) && speed >= 0 ? speed : null,
    source: payload.source === 'movil' ? 'movil' : 'web'
  };
}

async function claim(deviceKey, user) {
  const existing = await Device.findOne({ deviceKey });
  if (existing && String(existing.user) !== String(user.id) && user.role !== 'admin') {
    throw httpError(403, 'Ese dispositivo pertenece a otra cuenta');
  }
  return existing;
}

export async function saveDeviceFix(payload, user) {
  const fix = readFix(payload, user);
  await claim(fix.deviceKey, user);
  const device = await Device.findOneAndUpdate(
    { deviceKey: fix.deviceKey },
    {
      $set: {
        name: fix.name,
        user: user.id,
        userName: user.name,
        lat: fix.lat,
        lng: fix.lng,
        accuracy: fix.accuracy,
        heading: fix.heading,
        speed: fix.speed,
        source: fix.source,
        lastSeen: new Date()
      }
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const { device: evaluated } = await evaluateDeviceGeofences(device);
  const item = plain(evaluated);
  publishDevice(item);
  return item;
}

export async function renameDevice(payload, user) {
  const deviceKey = String(payload.deviceKey || '');
  if (!deviceKeyPattern.test(deviceKey)) throw httpError(400, 'Identificador de dispositivo inválido');
  const existing = await claim(deviceKey, user);
  if (!existing) throw httpError(404, 'Este dispositivo aún no reporta una posición');
  existing.name = String(payload.name || '').trim().slice(0, 80) || user.name;
  await existing.save();
  const item = plain(existing);
  publishDevice(item);
  return item;
}

export async function listRecentDevices() {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const items = await Device.find({ lastSeen: { $gte: since } }).sort({ lastSeen: -1 });
  return items.map(plain);
}
