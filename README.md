# Sistema Centralizado de Control Operativo
**Ministerio de Seguridad Pública – Fuerza Pública (Servidor Roleplay Costa Rica)**

Plataforma web administrativa (HTML, CSS, JS) para control operativo, gestión de funcionarios, expedientes y administración de accesos. Diseñada para desplegarse en GitHub Pages / Vercel y conectarse a **Firebase (Firestore)** y **Appwrite** (almacenamiento).

## Divisiones incluidas
- Fuerza Pública – Dirección General
- GAO – Grupo de Apoyo Operacional
- SVA – Servicio de Vigilancia Aérea
- UMT – Unidad Médica Táctica

> La plataforma se limita exclusivamente a las divisiones indicadas.

## Funcionalidades principales
- **Acceso seguro**: inicio de sesión por número de placa y contraseña (sin correo/Google).
- **Activación de cuenta**: placa + código de activación de un solo uso (entregado por el Ministro).
- **Recuperación controlada**: restablecimiento de contraseña realizado exclusivamente por el Ministro.
- **Administración de funcionarios (solo Ministro)**: registro de nombre, placa, rango, división, estado de cuenta y activación. Validación de placas duplicadas.
- **Administración de accesos (solo Ministro)**: asignar/restablecer contraseñas, suspender/reactivar cuentas, generar nuevos códigos de activación, ver estado y último cambio de contraseña.
- **Contraseñas seguras**: se almacenan como hash (SHA-256 con sal) y nunca en texto visible. La contraseña temporal se muestra una sola vez al restablecer.
- **Expedientes digitales**: historial de movimientos, sanciones/amonestaciones y capacitaciones.
- **Novedades operativas**: registro y consulta por división.
- **Reportes operativos**: estadísticas por división, rango y estado.
- **Bitácora de auditoría**: registra usuario responsable, fecha/hora, tipo y registro afectado.
- **Roles y permisos**: Ministro (control total), Dirección (supervisión), Jefes de división (ámbito de su división), Oficiales (perfil/consulta).

## Estructura del proyecto
```
/index.html                 # Acceso (login / activación / recuperación)
/css/styles.css             # Estilos institucionales
/js/firebase-config.js      # Configuración Firebase (Firestore)
/js/appwrite-config.js      # Configuración Appwrite (storage)
/js/db.js                   # Capa de datos (Firestore o modo local)
/js/auth.js                 # Autenticación, hash, sesiones, permisos
/js/app.js                  # Layout y utilidades UI
/js/login.js                # Lógica de acceso
/js/*.js                    # Lógica por módulo
/pages/*.html               # Páginas del sistema (un HTML por función)
/assets/emblem.svg          # Emblema institucional (SVG)
```

## Modo de datos (importante)
- **Con Firebase configurado**: los datos se guardan en **Cloud Firestore** (persistente, multiusuario).
- **Sin Firebase configurado**: el sistema funciona en **modo local** usando `localStorage` del navegador (persistente en ese navegador/dispositivo). Útil para pruebas y demostración.

## Configuración de Firebase (Firestore)
1. Cree un proyecto en https://console.firebase.google.com
2. Habilite **Firestore Database**.
3. Copie la configuración web del proyecto y péguela en `js/firebase-config.js`:
   ```js
   window.FB_CONFIG = {
     apiKey: "...",
     authDomain: "...",
     projectId: "...",
     storageBucket: "...",
     messagingSenderId: "...",
     appId: "..."
   };
   ```
4. Reglas de Firestore (punto de partida; ajuste para producción):
   - Para uso real, implemente reglas estrictas y considere Firebase Auth personalizado/Custom Tokens. 
   - Este proyecto usa control de acceso a nivel de aplicación (roles) y autenticación por placa/contraseña con hash.

## Configuración de Appwrite (almacenamiento)
1. Cree un proyecto en https://cloud.appwrite.io
2. Cree un bucket de Storage y copie el ID.
3. Configure `js/appwrite-config.js`:
   ```js
   window.APPWRITE_CONFIG = {
     endpoint: "https://cloud.appwrite.io/v1",
     projectId: "...",
     bucketId: "..."
   };
   ```
El módulo está preparado para integrar adjuntos/documentos en Appwrite.

## Inicialización (primera ejecución)
Si la base de datos está vacía, la pantalla de acceso mostrará un formulario de **inicialización** para crear la primera cuenta del **Ministro de Seguridad Pública** (nombre, placa e contraseña). 

- Esta opción solo aparece cuando no existen usuarios registrados.
- No hay cuentas de ejemplo incluidas en el sistema.
- Después de crear la cuenta, inicie sesión y registre al resto del personal desde *Administración de Funcionarios*.

## Despliegue
### Vercel
- Importe el repositorio y despliegue como sitio estático (sin build).

### GitHub Pages
- Suba el contenido del repositorio y habilite Pages desde la rama principal (root).

## Notas de seguridad
- No hay registro público. Solo el Ministro crea cuentas y genera códigos de activación.
- Las contraseñas no se almacenan en texto plano (hash + sal).
- El restablecimiento de contraseña solo lo realiza el Ministro; la temporal se muestra una sola vez.
- Para producción real: servir por HTTPS, endurecer reglas de Firestore, mover la autenticación sensible a backend/Cloud Functions, y aplicar políticas de contraseña y auditoría en servidor.

## Desarrollo local
Abra `index.html` con un servidor local (recomendado) para evitar restricciones del navegador:

```bash
# Python
python3 -m http.server 8080
# luego abra http://localhost:8080
```
