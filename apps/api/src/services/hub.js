let broadcast = () => {};
let deviceBroadcast = () => {};
let deviceRemoval = () => {};
let geofenceEventBroadcast = () => {};
let geofenceChangeBroadcast = () => {};
let geofenceRemovalBroadcast = () => {};

export function setBroadcaster(fn) {
  broadcast = fn;
}

export function publishAccess(event) {
  broadcast(event);
}

export function setDeviceBroadcaster(fn) {
  deviceBroadcast = fn;
}

export function publishDevice(device) {
  deviceBroadcast(device);
}

export function setDeviceRemoval(fn) {
  deviceRemoval = fn;
}

export function publishDeviceRemoval(id) {
  deviceRemoval(id);
}

export function setGeofenceEventBroadcaster(fn) {
  geofenceEventBroadcast = fn;
}

export function publishGeofenceEvent(event) {
  geofenceEventBroadcast(event);
}

export function setGeofenceChangeBroadcaster(fn) {
  geofenceChangeBroadcast = fn;
}

export function publishGeofenceChange(geofence) {
  geofenceChangeBroadcast(geofence);
}

export function setGeofenceRemoval(fn) {
  geofenceRemovalBroadcast = fn;
}

export function publishGeofenceRemoval(id) {
  geofenceRemovalBroadcast(id);
}
