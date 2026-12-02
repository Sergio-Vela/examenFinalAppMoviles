# InspectaApp para Android

Aplicación Ionic + Angular con Capacitor para consumir la API desplegada de InspectaApp.

## Requisitos

- Node.js compatible con Angular 22 (este proyecto se preparó con Node 26).
- Android Studio, Android SDK Platform y Android Build Tools.
- JDK 21 para compilar el proyecto Android.

## Desarrollo

```powershell
npm install
npm start
```

La URL de la API está centralizada en `src/environments/environment.ts` y `environment.prod.ts`. Ambas apuntan al backend desplegado; no se incluyen direcciones locales ni secretos.

Si el backend responde con un error CORS desde Android, verifica que su lista de orígenes permitidos incluya el origen de Capacitor Android (`http://localhost`). Para `ng serve`, permite también el origen local que uses para desarrollo.

## Compilar y sincronizar Android

Desde esta carpeta:

```powershell
npm run build
npx cap sync android
npx cap open android
```

Android Studio abre el proyecto `android/`. Allí se puede ejecutar en un emulador o dispositivo y generar un APK firmado desde **Build > Generate Signed Bundle / APK**.

Para compilar un APK de depuración desde la terminal:

```powershell
cd android
.\gradlew.bat assembleDebug
```

El APK de depuración queda en `android/app/build/outputs/apk/debug/app-debug.apk`.

## Verificaciones

```powershell
npm run lint
npm run test:unit
npm run build
npm audit
```

La cámara y la galería utilizan Capacitor Camera. Las fotos se envían como archivos `multipart/form-data`; las imágenes almacenadas se descargan con JWT como `Blob` y se muestran mediante object URLs temporales.
