<script>
  import { onMount } from 'svelte';
  import { api } from './api.js';
  import { session, setSession } from './session.svelte.js';
  import { live, upsertDevice, upsertGeofence, pushGeofenceEvent } from './live.svelte.js';
  import { connectLive, disconnectLive, publishFix } from './socket.js';
  import { getDeviceKey, getDeviceName, watchThisDevice } from './device.js';
  import { labelOf } from './format.js';
  import { roles } from './labels.js';
  import Dashboard from './views/Dashboard.svelte';
  import MapView from './views/Map.svelte';
  import Credentials from './views/Credentials.svelte';
  import Points from './views/Points.svelte';
  import Permissions from './views/Permissions.svelte';
  import Log from './views/Log.svelte';
  import Operators from './views/Operators.svelte';

  const items = [
    { id: 'panel', label: 'Panel' },
    { id: 'mapa', label: 'Mapa' },
    { id: 'credenciales', label: 'Credenciales' },
    { id: 'puntos', label: 'Puntos' },
    { id: 'permisos', label: 'Permisos' },
    { id: 'bitacora', label: 'Bitácora' },
    { id: 'operadores', label: 'Operadores', admin: true }
  ];

  let view = $state('panel');
  let bootError = $state('');
  const isAdmin = $derived(session.user?.role === 'admin');
  const nav = $derived(items.filter((item) => !item.admin || isAdmin));
  const current = $derived(items.find((item) => item.id === view));

  onMount(() => {
    const socket = connectLive(session.token);
    let latestFix = null;
    const sendFix = (position) => {
      latestFix = position;
      live.locationError = '';
      publishFix({
        coords: position.coords,
        deviceKey: getDeviceKey(),
        name: getDeviceName(),
        source: 'web'
      });
    };
    const onConnect = () => {
      live.connected = true;
      live.socketError = '';
      if (latestFix) sendFix(latestFix);
    };
    const onDisconnect = () => {
      live.connected = false;
    };
    const onError = (err) => {
      live.connected = false;
      live.socketError = /No autenticado|Sesión/.test(err.message)
        ? err.message
        : 'Sin conexión con el canal de sockets';
    };
    const onEvent = (event) => {
      live.events = [event, ...live.events.filter((item) => item._id !== event._id)].slice(0, 80);
      live.tick += 1;
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onError);
    socket.on('access:event', onEvent);
    socket.on('devices:snapshot', (items) => {
      const known = new Map(live.devices.map((item) => [item.deviceKey, item]));
      for (const item of items) {
        const previous = known.get(item.deviceKey);
        if (!previous || new Date(item.lastSeen) >= new Date(previous.lastSeen)) known.set(item.deviceKey, item);
      }
      live.devices = [...known.values()].sort((a, b) => new Date(b.lastSeen) - new Date(a.lastSeen));
    });
    socket.on('device:update', upsertDevice);
    socket.on('device:remove', (id) => {
      live.devices = live.devices.filter((item) => item._id !== id);
    });
    socket.on('geofences:snapshot', (items) => {
      live.geofences = [...items].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    });
    socket.on('geofence:update', upsertGeofence);
    socket.on('geofence:remove', (id) => {
      live.geofences = live.geofences.filter((item) => item._id !== id);
    });
    socket.on('geofence:events:snapshot', (items) => {
      live.geofenceEvents = items;
    });
    socket.on('geofence:event', pushGeofenceEvent);
    if (socket.connected) onConnect();

    const stopWatch = watchThisDevice(sendFix, (message) => {
      live.locationError = message;
    });

    Promise.all([
      api('/api/events?limit=80'),
      api('/api/geofence-events?limit=80'),
      api('/api/geofences'),
      api('/api/devices'),
      api('/api/health')
    ])
      .then(([events, geofenceEvents, geofences, devices, health]) => {
        live.events = events.items;
        live.geofenceEvents = geofenceEvents.items;
        live.geofences = geofences.items;
        if (Array.isArray(devices.items) && devices.items.length) {
          const known = new Map(live.devices.map((item) => [item.deviceKey, item]));
          for (const item of devices.items) {
            const previous = known.get(item.deviceKey);
            if (!previous || new Date(item.lastSeen) >= new Date(previous.lastSeen)) known.set(item.deviceKey, item);
          }
          live.devices = [...known.values()].sort((a, b) => new Date(b.lastSeen) - new Date(a.lastSeen));
        }
        if (health.timeZone) live.zone = health.timeZone;
        bootError = '';
      })
      .catch((err) => {
        bootError = err.message;
      });

    return () => {
      stopWatch();
      disconnectLive();
    };
  });

  function logout() {
    disconnectLive();
    live.connected = false;
    live.events = [];
    live.geofenceEvents = [];
    live.devices = [];
    live.geofences = [];
    live.tick = 0;
    live.socketError = '';
    live.locationError = '';
    setSession(null, null);
  }
</script>

<div class="shell">
  <aside class="sidebar">
    <div class="side-brand">
      <span class="mark" aria-hidden="true"></span>
      <div>
        <strong>Vigía</strong>
        <span>Control de acceso</span>
      </div>
    </div>
    <nav>
      {#each nav as item (item.id)}
        <button type="button" class:active={view === item.id} onclick={() => (view = item.id)}>
          {item.label}
        </button>
      {/each}
    </nav>
    <div class="side-user">
      <div>
        <strong>{session.user.name}</strong>
        <span>{labelOf(roles, session.user.role)}</span>
      </div>
      <button type="button" class="ghost" onclick={logout}>Salir</button>
    </div>
  </aside>

  <section class="workspace">
    <header class="topbar">
      <div>
        <p class="eyebrow">{current?.label}</p>
        <p class="zone">{live.zone}</p>
      </div>
      <p class="link-state" class:on={live.connected}>
        <i></i>
        {live.connected ? 'Sockets en vivo' : 'Sockets sin enlace'}
      </p>
    </header>
    {#if bootError}<p class="banner page-banner">{bootError}</p>{/if}
    {#if live.socketError && !live.connected}<p class="banner page-banner">{live.socketError}</p>{/if}

    {#if view === 'panel'}
      <Dashboard />
    {:else if view === 'mapa'}
      <MapView />
    {:else if view === 'credenciales'}
      <Credentials canEdit={isAdmin} />
    {:else if view === 'puntos'}
      <Points canEdit={isAdmin} />
    {:else if view === 'permisos'}
      <Permissions canEdit={isAdmin} />
    {:else if view === 'bitacora'}
      <Log />
    {:else if view === 'operadores'}
      <Operators />
    {/if}
  </section>
</div>
