# FilaCero Mobile

Aplicación móvil de FilaCero para clientes, construida con Expo SDK 58, React Native, TypeScript y Expo Router. La autenticación móvil usa exclusivamente `/auth/*`; los tokens se almacenan con `expo-secure-store`.

## Requisitos

- Node.js LTS y npm
- Expo Go compatible con SDK 58 para ejecutar en dispositivo
- API FilaCero disponible en la red local

## Instalación y desarrollo

```bash
npm install
npm start
```

La variable `EXPO_PUBLIC_API_URL` apunta por defecto a `http://10.0.2.2:8000/api/v1`, dirección del host accesible desde el emulador Android. Para un iPhone o Android físico conectado a la misma red Wi-Fi, copia `.env.example` a `.env` y sustituye `10.0.2.2` por la dirección IPv4 LAN de la PC donde se ejecuta el backend, por ejemplo `http://192.168.1.25:8000/api/v1`. Asegúrate de permitir el puerto del backend en el firewall.

Las variables `EXPO_PUBLIC_*` se incluyen en el bundle de la app; no deben contener secretos.

## Verificación

```bash
npm run typecheck
npm run lint
```

El contrato de API y las especificaciones del proyecto están en [`docs/`](./docs/).
