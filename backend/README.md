# InspectaApp Backend

API REST de InspectaApp, implementada con Node.js, TypeScript, Express, Sequelize y PostgreSQL. La aplicación sigue Clean Architecture en `src/domain`, `src/application`, `src/infrastructure` y `src/presentation`.

## Requisitos

- Node.js 20 o posterior.
- PostgreSQL 14 o posterior.
- npm.

## Instalación y configuración

Desde esta carpeta:

```powershell
npm install
Copy-Item .env.example .env
```

Edite `.env` con una base PostgreSQL local, `JWT_SECRET` de al menos 32 caracteres, `USER_CREATION_KEY` y los valores de almacenamiento. `DATABASE_URL` puede reemplazar a `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` y `DB_PASSWORD`. No copie credenciales al repositorio.

`CORS_ORIGIN` acepta una lista separada por comas de orígenes web autorizados, por ejemplo `http://localhost:8100`. Las solicitudes sin encabezado `Origin` (Postman y clientes móviles nativos) no dependen de CORS. `UPLOAD_DIR` es local configurable en desarrollo; en producción debe ser una ruta absoluta persistente fuera del repositorio. La carpeta se sirve únicamente mediante el recurso de contenido autenticado, nunca como directorio estático.

## Base de datos

Cree primero la base de datos configurada y ejecute:

```powershell
npm run db:migrate
npm run db:seed
```

Las migraciones crean las cuatro tablas, claves foráneas, restricciones, índices y la secuencia PostgreSQL global limitada a 999. Los seeders de tipos son idempotentes e insertan cuatro tipos iniciales. No se utiliza `sequelize.sync({ alter: true })`.

## Ejecución

Desarrollo:

```powershell
npm run dev
```

Compilación y producción:

```powershell
npm run build
npm start
```

El servidor escucha en `PORT`. Para ejecutar las migraciones/seeders en producción, compile y ejecute:

```powershell
npm run db:migrate:prod
npm run db:seed:prod
```

Use una base persistente y una copia de respaldo antes de migrar.

## Endpoints

Todos los endpoints funcionales privados exigen `Authorization: Bearer <JWT>`.

| Método | Ruta | Acceso |
|---|---|---|
| `POST` | `/auth/login` | Público |
| `POST` | `/usuarios` | `X-ADMIN-KEY` |
| `GET` | `/perfil` | JWT |
| `PUT` | `/perfil` | JWT |
| `GET` | `/tipos-inspeccion` | JWT |
| `POST` | `/inspecciones` | JWT |
| `GET` | `/inspecciones` | JWT; filtro opcional `estado` |
| `GET` | `/inspecciones/:id` | JWT y propiedad |
| `DELETE` | `/inspecciones/:id` | JWT y propiedad |

El recurso `GET /media/:identificador` transmite fotografías solo con JWT y comprueba la propiedad de la inspección. No se publica `UPLOAD_DIR`. Angular debe solicitar la URL con `HttpClient`, recibir un `Blob`, crear un object URL para presentarlo y revocarlo cuando ya no se utilice.

### Crear inspector desde Postman

`POST {{BASE_URL}}/usuarios` con `Content-Type: application/json`, encabezado `X-ADMIN-KEY` igual a `USER_CREATION_KEY` y:

```json
{
  "nombre_completo": "Ana López",
  "email": "ana@example.com",
  "password": "contraseña-de-al-menos-8",
  "telefono": "5555-0101",
  "cargo": "Inspectora",
  "zona_asignada": "Zona 1"
}
```

La respuesta no contiene la contraseña ni su hash. No hay pantalla de registro en la aplicación móvil.

### Crear inspección desde Postman

Use `POST {{BASE_URL}}/inspecciones`, JWT Bearer y `form-data`. Envíe `nombre_sitio`, `tipo_inspeccion_id`, `fecha_inspeccion` (`YYYY-MM-DD`), `estado`, `requiere_seguimiento` (`true`/`false`) y repita el campo `fotografias` por archivo. Añada `severidad` y `observaciones` según el estado; si requiere seguimiento, añada `fecha_seguimiento`.

El backend genera `INS-3330-NNN` con correlativo global PostgreSQL. El carné 202403330 y sufijo 3330 son propios del proyecto, no del inspector.

## Fotografías y eliminación

Se admiten JPEG, PNG y WebP, con máximo por archivo `MAX_FILE_SIZE` (5 MiB por defecto) y entre una y tres fotografías por inspección; las inspecciones críticas requieren al menos dos. Extensión, MIME y firma/contenido se validan en backend.

Para borrar una inspección, los archivos se mueven primero a cuarentena; se eliminan sus registros dentro de una transacción PostgreSQL. Si la transacción falla, se restauran los archivos. Si PostgreSQL confirma la eliminación, se responde `200`; un fallo posterior de limpieza física se registra como incidencia y los archivos en cuarentena quedan para resolución operativa. No se promete recuperación automática durable tras una caída del servidor.

## Pruebas

```powershell
npm test
```

La suite ordinaria usa repositorios en memoria y no necesita conectarse a PostgreSQL. Para la prueba de concurrencia de secuencia, configure `TEST_DATABASE_URL` para una base **exclusiva de pruebas** cuyo nombre termine en `_test`, por ejemplo `inspectaapp_test`, y ejecute:

```powershell
$env:TEST_DATABASE_URL = "postgres://usuario:clave@localhost:5432/inspectaapp_test"
npm run test:integration
```

La prueba verifica el sufijo `_test` antes de truncar datos y probar solicitudes concurrentes. No apunte `TEST_DATABASE_URL` a una base real.

## Variables de entorno

Consulte `.env.example`. `INSPECTION_CODE_PREFIX` debe ser exactamente `3330` (cuatro dígitos); el servicio falla al iniciar si falta o tiene otro formato. `MAX_FILE_SIZE` está expresado en bytes. El calendario de negocio es `America/Guatemala`; fechas de inspección/seguimiento son `YYYY-MM-DD`, mientras los timestamps se guardan en UTC.

La carpeta `uploads/`, `.env` y `dist/` están excluidos por `.gitignore`. En producción, mantenga la carpeta de fotografías fuera del repositorio y configure permisos de sistema adecuados para el usuario del servicio.
