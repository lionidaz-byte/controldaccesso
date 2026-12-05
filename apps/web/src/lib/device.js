const KEY = 'vigia_device_key';
const NAME = 'vigia_device_name';

export function getDeviceKey() {
  let key = localStorage.getItem(KEY);
  if (!key) {
    key = crypto.randomUUID();
    localStorage.setItem(KEY, key);
  }
  return key;
}

export function getDeviceName() {
  return localStorage.getItem(NAME) || '';
}

export function setDeviceName(name) {
  localStorage.setItem(NAME, name);
}

function moved(fromLat, fromLng, lat, lng) {
  const earth = 6371000;
  const toRad = (value) => (value * Math.PI) / 180;
  const dLat = toRad(lat - fromLat);
  const dLng = toRad(lng - fromLng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(fromLat)) * Math.cos(toRad(lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * earth * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function watchThisDevice(onFix, onError) {
  if (!navigator.geolocation) {
    onError('Este navegador no puede leer la ubicación del dispositivo.');
    return () => {};
  }

  let lastSent = 0;
  let lastLat = null;
  let lastLng = null;

  const deliver = (position) => {
    const lat = position.coords.latitude;
    const lng = position.coords.longitude;
    const now = Date.now();
    const far = lastLat == null || moved(lastLat, lastLng, lat, lng) > 15;
    if (!far && now - lastSent < 8000) return;
    lastSent = now;
    lastLat = lat;
    lastLng = lng;
    onFix(position);
  };

  const fail = (error) => {
    if (error.code === 1) {
      onError('El navegador bloqueó la ubicación. Actívala para publicar GPS real en el mapa.');
      return;
    }
    if (error.code === 2) {
      onError('El GPS no está disponible en este dispositivo.');
      return;
    }
    onError('No se pudo leer el GPS real de este dispositivo.');
  };

  // Solo posiciones del hardware; sin recorrido ni coordenadas inventadas.
  const options = { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 };
  navigator.geolocation.getCurrentPosition(deliver, fail, options);
  const watchId = navigator.geolocation.watchPosition(deliver, fail, options);
  return () => navigator.geolocation.clearWatch(watchId);
}
