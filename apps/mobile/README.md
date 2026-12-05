# Vigía móvil (Flutter / Android)

Cliente Android que publica el GPS del teléfono a la API de Vigía por Socket.io.

## Credenciales (las mismas que la consola web)

| Correo | Contraseña | Rol |
| --- | --- | --- |
| ana@vigia.local | Vigia123! | Administrador |
| luis@vigia.local | Vigia123! | Operador |

## Servidor

- En la misma Wi‑Fi que la PC: `http://IP-DE-LA-PC:4000` (la API imprime `API para el celular`).
- API publicada: por defecto `https://controlaccesos-one.vercel.app` (cámbiala en el login si usas otro deploy).

## Build

```powershell
cd apps\mobile
flutter pub get
flutter build apk --release
```

APK: `apps/mobile/build/app/outputs/flutter-apk/app-release.apk`  
Copia útil: `apps/mobile/dist/vigia-android.apk`

## Contrato

1. `POST /api/auth/login` → JWT
2. Socket.io en `/socket.io` con `auth: { token }`
3. Emite `device:location` con `{ deviceKey, name, lat, lng, accuracy, source: "movil" }`
4. Escucha `devices:snapshot` y `device:update`
