import { Geofence } from '../models/Geofence.js';
import { GeofenceEvent } from '../models/GeofenceEvent.js';
import { publishGeofenceEvent } from './hub.js';

const EARTH_RADIUS_M = 6371000;

export function distanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function isInsideGeofence(lat, lng, fence) {
  return distanceMeters(lat, lng, fence.lat, fence.lng) <= fence.radiusM;
}

function plain(doc) {
  return JSON.parse(JSON.stringify(doc));
}

export async function listGeofences() {
  const items = await Geofence.find().sort({ name: 1 });
  return items.map(plain);
}

export async function listRecentGeofenceEvents(limit = 80) {
  const items = await GeofenceEvent.find().sort({ createdAt: -1 }).limit(limit);
  return items.map(plain);
}

export async function evaluateDeviceGeofences(device) {
  const fences = await Geofence.find({ active: true });
  const previous = new Set((device.insideGeofences || []).map((id) => String(id)));
  const nextIds = [];
  const transitions = [];

  for (const fence of fences) {
    const id = String(fence._id);
    const inside = isInsideGeofence(device.lat, device.lng, fence);
    if (inside) nextIds.push(fence._id);
    const wasInside = previous.has(id);
    if (inside && !wasInside) {
      transitions.push({ type: 'enter', fence });
    } else if (!inside && wasInside) {
      transitions.push({ type: 'exit', fence });
    }
  }

  // Keep membership for fences that were deactivated while the device was inside.
  for (const id of previous) {
    if (fences.some((fence) => String(fence._id) === id)) continue;
    const stillTracked = (device.insideGeofences || []).find((item) => String(item) === id);
    if (stillTracked) nextIds.push(stillTracked);
  }

  device.insideGeofences = nextIds;
  await device.save();

  const events = [];
  for (const transition of transitions) {
    const event = await GeofenceEvent.create({
      type: transition.type,
      geofence: transition.fence._id,
      geofenceName: transition.fence.name,
      deviceKey: device.deviceKey,
      deviceName: device.name,
      user: device.user,
      userName: device.userName,
      lat: device.lat,
      lng: device.lng,
      source: device.source
    });
    const item = plain(event);
    publishGeofenceEvent(item);
    events.push(item);
  }

  return { device, events };
}
