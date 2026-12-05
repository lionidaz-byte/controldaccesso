export const live = $state({
  connected: false,
  socketError: '',
  locationError: '',
  events: [],
  geofenceEvents: [],
  devices: [],
  geofences: [],
  tick: 0,
  zone: 'America/Mexico_City'
});

export function upsertDevice(device) {
  const rest = live.devices.filter((item) => item.deviceKey !== device.deviceKey && item._id !== device._id);
  live.devices = [device, ...rest].sort((a, b) => new Date(b.lastSeen) - new Date(a.lastSeen));
}

export function upsertGeofence(geofence) {
  const rest = live.geofences.filter((item) => item._id !== geofence._id);
  live.geofences = [...rest, geofence].sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export function pushGeofenceEvent(event) {
  live.geofenceEvents = [event, ...live.geofenceEvents.filter((item) => item._id !== event._id)].slice(0, 80);
  live.tick += 1;
}
