<script>
  import { api } from '../api.js';
  import { setSession } from '../session.svelte.js';

  let email = $state('ana@vigia.local');
  let password = $state('');
  let error = $state('');
  let loading = $state(false);

  async function submit(event) {
    event.preventDefault();
    error = '';
    loading = true;
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: { email, password }
      });
      setSession(data.token, data.user);
    } catch (err) {
      error = err.message;
    } finally {
      loading = false;
    }
  }
</script>

<main class="login">
  <section class="login-brand">
    <div class="brand-lockup">
      <span class="mark" aria-hidden="true"></span>
      <p>Vigía</p>
    </div>
    <h1>Cada puerta deja un rastro.</h1>
    <p class="lede">
      Consola de control de acceso. El mapa sigue la posición GPS real y avisa quién entra o sale de cada geocerca.
    </p>
    <ul class="brand-points">
      <li><b>01</b><span>Permisos por punto, día y horario</span></li>
      <li><b>02</b><span>Geocercas en Leaflet con entradas y salidas en vivo</span></li>
      <li><b>03</b><span>Leaflet + OpenStreetMap con GPS real por sockets</span></li>
    </ul>
  </section>

  <section class="login-panel">
    <form onsubmit={submit}>
      <p class="eyebrow">Ingreso a la consola</p>
      <h2>Iniciar sesión</h2>
      <label>
        <span>Correo</span>
        <input type="email" bind:value={email} autocomplete="username" required />
      </label>
      <label>
        <span>Contraseña</span>
        <input type="password" bind:value={password} autocomplete="current-password" required />
      </label>
      {#if error}<p class="banner">{error}</p>{/if}
      <button class="primary full" type="submit" disabled={loading}>
        {loading ? 'Comprobando…' : 'Entrar'}
      </button>
      <aside class="demo">
        <p>Cuentas de la primera carga en Atlas</p>
        <code>ana@vigia.local</code>
        <span>Administrador · Vigia123!</span>
        <code>luis@vigia.local</code>
        <span>Operador · Vigia123!</span>
      </aside>
    </form>
  </section>
</main>
