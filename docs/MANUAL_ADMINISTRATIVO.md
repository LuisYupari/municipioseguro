# Manual administrativo (funcionario y administrador) — MunicipioSeguro

| Elemento | Estado |
|---|---|
| Funciones del panel descritas en este manual | **Implementado** y publicado en <https://municipioseguro.vercel.app/panel> |
| Capturas | Tomadas el 2026-12-02 en producción, con la cuenta de demostración del administrador (escritorio, 1280 px). Las mismas pantallas se revisaron en celular (Pixel 7) |
| Operación técnica (§11) | **Implementado**; la restauración en un segundo proyecto Supabase está **Pendiente** |

> ⚠️ **Entorno de demostración académica.** La municipalidad («Nueva Esperanza (DEMO)») y las cuentas son ficticias.

El manual para los ciudadanos está en [`MANUAL_DE_USUARIO.md`](MANUAL_DE_USUARIO.md).

---

## 1. Roles y permisos

| Acción | Funcionario | Administrador |
|---|---|---|
| Ver el resumen y los comunicados de **su** municipalidad (incluidos borradores) | ✅ | ✅ |
| Crear, editar, publicar y eliminar **borradores** | ✅ (los suyos) | ✅ (de su municipalidad) |
| Crear una **nueva versión** o **retirar** un comunicado publicado | ✅ (solo los que él publicó) | ✅ (cualquiera de su municipalidad) |
| Difundir el mensaje oficial y descargar el QR | ✅ | ✅ |
| Cambiar su propia contraseña (**Mi cuenta**) | ✅ | ✅ |
| Registrar funcionarios, cambiar roles, activar o desactivar cuentas | — | ✅ (nunca sobre sí mismo) |
| Consultar la **auditoría** | — | ✅ |

**Importante:** estos permisos los impone la base de datos, no la pantalla. Aunque alguien modifique la página en su navegador, el servidor rechaza cualquier operación que no le corresponda, y queda constancia en la auditoría.

Nadie puede **editar** ni **borrar** un comunicado ya publicado. Si hay un error, se crea una nueva versión o se retira. Así, un ciudadano que recibió la versión anterior siempre puede saber qué pasó con ella.

---

## 2. Ingresar al panel

1. Abre <https://municipioseguro.vercel.app> y toca **Acceso institucional** (o entra directo a `/acceso`).
2. Escribe tu **Correo institucional** y tu **Contraseña**.
3. Pulsa **Iniciar sesión**.

<img src="img/panel/00-acceso.png" alt="Pantalla de acceso institucional" width="640">

- Si los datos no son correctos, verás un mensaje genérico. Por seguridad, no se indica si el error está en el correo o en la contraseña.
- Las cuentas **no** se crean desde esta pantalla: las crea un administrador (§7).
- Si tu cuenta fue desactivada, el panel te lo indicará y no podrás operar.

### 2.1 Primer ingreso: cambia la contraseña temporal

Si un administrador te creó la cuenta, recibiste una **contraseña temporal**. Cámbiala de inmediato (§8).

### 2.2 Cierre de sesión

- Para salir, pulsa **Salir** (arriba a la derecha).
- Si no usas el panel durante **30 minutos**, la sesión se cierra sola. Dos minutos antes aparece el aviso «Sesión por expirar» con el botón **Seguir conectado**.
- En una computadora compartida de la municipalidad, **sal siempre** al terminar.

---

## 3. Resumen

Al ingresar verás tu nombre, tu municipalidad y los conteos reales de comunicados: vigentes, borradores, vencidos, retirados, reemplazados y total. El administrador ve además los usuarios activos e inactivos.

<img src="img/panel/01-resumen.png" alt="Resumen del panel con conteos reales" width="640">

El menú del panel tiene: **Resumen**, **Comunicados**, **Nuevo** y, para el administrador, **Usuarios** y **Auditoría**. Tu nombre (arriba a la derecha) abre **Mi cuenta**.

---

## 4. Crear y publicar un comunicado

1. Pulsa **Nuevo** en el menú (o **Nuevo comunicado** en el resumen).
2. Completa:
   - **Título** (5 a 200 caracteres).
   - **Contenido oficial** (10 a 5000 caracteres). **Es el texto exacto que los ciudadanos podrán comparar**: revisa la ortografía, las cifras, las fechas y los canales de pago antes de publicar.
   - **Categoría:** salud, residuos, actividades, vías, trámites, tributos, alertas, cultura u otros.
   - **Vigente hasta (opcional):** fecha a partir de la cual el comunicado figurará como vencido.
3. Pulsa **Vista previa** y revisa cómo se verá.
4. Elige una opción:
   - **Guardar borrador:** queda guardado sin código ni hash y **no** lo ven los ciudadanos. Podrás editarlo después.
   - **Publicar ahora:** el servidor genera el **código de verificación** y la **huella SHA-256**, y el comunicado aparece en el registro público.
   - **Seguir editando:** vuelve al formulario.

<img src="img/panel/03-nuevo-comunicado.png" alt="Formulario de nuevo comunicado" width="640">

> Nunca pegues en el contenido contraseñas, datos personales de vecinos ni enlaces acortados. El contenido publicado es público y permanente.

### 4.1 Gestionar borradores

En el detalle de un borrador tienes tres botones:
- **Editar:** cambia el título, el contenido, la categoría o la vigencia.
- **Publicar:** pide confirmación y lo publica con código y hash.
- **Eliminar borrador:** pide confirmación. Solo se pueden eliminar borradores; queda registrado en la auditoría.

---

## 5. Lista y detalle de comunicados

En **Comunicados** verás los de tu municipalidad, de más reciente a más antiguo.

- **Pestañas:** Todos, Publicados vigentes, Borradores, Vencidos, Retirados y Reemplazados (cada una con su cantidad).
- **Buscador:** por título o código.
- Si hay muchos, usa la paginación al final de la lista.

<img src="img/panel/02-comunicados.png" alt="Lista de comunicados del panel con pestañas de estado" width="640">

Pulsa un comunicado para abrir su **detalle**: estado, categoría, texto, fechas de publicación y de vigencia, **código de verificación** y **hash SHA-256 (calculado por el servidor)**.

<img src="img/panel/04-detalle-y-difusion.png" alt="Detalle de un comunicado con la sección Difusión oficial" width="640">

---

## 6. Difundir, corregir y retirar

### 6.1 Difundir por WhatsApp, SMS o redes

En el detalle de un comunicado publicado, la columna **Difusión oficial** prepara el mensaje listo para enviar:

1. Pulsa **Copiar mensaje oficial**. Se copia el texto con este pie al final:

   ```
   Código de verificación: MS-XXXX-XXXX-XXXX
   Verifícalo en: https://municipioseguro.vercel.app/c/MS-XXXX-XXXX-XXXX
   ```

2. Pégalo **sin cambios** en WhatsApp, SMS o la red social. Si añades o cambias una sola palabra, los ciudadanos que lo verifiquen verán **DISCREPANCIA**.
3. Para afiches o documentos, descarga el **código QR**:
   - **PNG:** para documentos y publicaciones en redes.
   - **SVG:** para imprimir afiches en cualquier tamaño sin perder calidad.

El enlace **Ver página pública** abre la página que verá el ciudadano.

En celular, la misma pantalla se muestra en una sola columna:

<img src="img/panel/movil-04-detalle-y-difusion.png" alt="Detalle y difusión en celular" width="280">

### 6.2 Corregir un comunicado publicado: nueva versión

1. En el detalle, pulsa **Nueva versión**.
2. El formulario se abre con el texto actual. Haz los cambios y escribe el **Motivo de la actualización** (por ejemplo, «Cambio de fecha del evento»).
3. Revisa la vista previa y pulsa **Publicar nueva versión**.

Resultado:
- la versión nueva recibe **otro código y otro hash**;
- la anterior pasa a **Reemplazado** y queda enlazada a la nueva;
- quien verifique el código anterior verá **COMUNICADO NO VIGENTE** con un enlace a la versión vigente.

**Vuelve a difundir** el mensaje oficial de la nueva versión.

### 6.3 Retirar un comunicado

1. En el detalle, pulsa **Retirar**.
2. Escribe el motivo (obligatorio). El ciudadano lo verá al verificar el código.
3. Pulsa **Retirar comunicado** para confirmar.

El retiro es **definitivo**: un comunicado retirado no se puede volver a publicar. Si hace falta, crea un comunicado nuevo.

---

## 7. Gestión de usuarios (solo administrador)

En **Usuarios** verás a los funcionarios de tu municipalidad con su rol, estado y fecha de alta. No puedes cambiar tu propio rol ni desactivarte: para eso se necesita otro administrador.

<img src="img/panel/05-usuarios.png" alt="Lista de funcionarios y roles" width="640">

### 7.1 Registrar un funcionario

1. Pulsa **Registrar funcionario**.
2. Completa **Nombre completo**, **Correo** y **Rol** (Funcionario o Administrador).
3. Pulsa **Crear cuenta**.
4. Aparece el aviso **Cuenta creada** con el correo y una **contraseña temporal**.
   - **Se muestra una sola vez** y no se guarda en la plataforma: cópiala en ese momento.
   - Entrégala a la persona por un canal seguro (en persona o por llamada), **nunca** en un grupo de WhatsApp ni por correo sin cifrar.
   - Pídele que la cambie en **Mi cuenta** en su primer ingreso.
5. Pulsa **Entendido**.

<img src="img/panel/06-usuarios-alta.png" alt="Formulario para registrar un funcionario" width="640">

### 7.2 Cambiar el rol

Elige el nuevo rol en la lista desplegable del usuario y confirma en el diálogo **Cambiar rol**. El cambio se aplica de inmediato y queda auditado.

### 7.3 Desactivar o reactivar una cuenta

- Pulsa **Desactivar** y confirma. La persona **pierde el acceso de inmediato**, aunque tenga una sesión abierta. Hazlo cuando alguien deja la municipalidad o si sospechas que su contraseña fue robada.
- Para devolverle el acceso, pulsa **Activar**.
- Las cuentas no se eliminan, para conservar la auditoría de lo que hicieron.

---

## 8. Mi cuenta: cambiar la contraseña

1. Pulsa tu nombre, arriba a la derecha.
2. En **Cambiar contraseña**, escribe la **Contraseña actual**, la **Nueva contraseña** y **Repite la nueva contraseña**.
3. Pulsa **Cambiar contraseña**.

<img src="img/panel/08-mi-cuenta.png" alt="Mi cuenta con el formulario de cambio de contraseña" width="640">

Reglas de la nueva contraseña:
- al menos **10 caracteres**, con **letras y números**;
- distinta de la actual;
- no debe contener la parte del correo antes de la @.

---

## 9. Auditoría (solo administrador)

En **Auditoría** verás todas las operaciones de tu municipalidad: quién las hizo, cuándo y sobre qué comunicado o usuario. Las genera la base de datos automáticamente y **nadie puede modificarlas ni eliminarlas**, ni siquiera el administrador.

Filtros disponibles: **Usuario**, **Acción**, **Desde** y **Hasta**.

<img src="img/panel/07-auditoria.png" alt="Registro de auditoría con filtros" width="640">

| Acción | Significado |
|---|---|
| `COMUNICADO_BORRADOR_CREADO` / `_ACTUALIZADO` / `_ELIMINADO` | Gestión de borradores |
| `COMUNICADO_PUBLICADO` | Publicación (incluye el código y el hash) |
| `COMUNICADO_NUEVA_VERSION` y `COMUNICADO_REEMPLAZADO` | Corrección mediante una nueva versión |
| `COMUNICADO_RETIRADO` | Retiro, con su motivo |
| `USUARIO_CREADO`, `USUARIO_ROL_CAMBIADO`, `USUARIO_ACTIVADO`, `USUARIO_DESACTIVADO`, `USUARIO_ACTUALIZADO` | Gestión de usuarios |
| `MUNICIPALIDAD_CREADA`, `MUNICIPALIDAD_ACTUALIZADA` | Datos de la municipalidad |

El actor **Sistema** corresponde a operaciones hechas directamente en la base de datos, por ejemplo la carga de los datos de demostración.

**Revisión recomendada:** una vez por semana, filtra por `COMUNICADO_PUBLICADO`, `COMUNICADO_RETIRADO` y `USUARIO_ROL_CAMBIADO`, y confirma que cada evento corresponde a una acción autorizada. Si encuentras algo sospechoso, sigue §10.

---

## 10. Qué hacer ante un incidente

| Situación | Qué hacer |
|---|---|
| Circula un mensaje falso a nombre de la municipalidad | Publica un comunicado de alerta (categoría **Alertas**) que explique el engaño y difúndelo con su código |
| Se publicó un comunicado con un error | Crea una **nueva versión** (§6.2) y vuelve a difundir |
| Sospechas que robaron la contraseña de un funcionario | Un administrador **desactiva** la cuenta (§7.3), revisa la auditoría de esa persona y **retira** lo que haya publicado sin autorización |
| Olvidaste tu contraseña | Pide a un administrador que te cree una cuenta nueva o que el responsable técnico la restablezca en Supabase (§11). El panel no tiene recuperación por correo porque las cuentas de demostración usan correos ficticios |
| El portal dice «No fue posible conectarse con el registro oficial» | Ver §11.1 |

---

## 11. Operación técnica (responsable técnico)

Estas tareas las hace quien administra la plataforma, no el personal municipal. Los pasos detallados están en [`DESPLIEGUE.md`](DESPLIEGUE.md) y [`RESPALDO_Y_RECUPERACION.md`](RESPALDO_Y_RECUPERACION.md).

### 11.1 Pausa del plan gratuito de Supabase

Supabase pausa el proyecto tras **7 días sin uso**. Uno o dos días antes de cualquier demostración:
1. Abre <https://municipioseguro.vercel.app>, pulsa **Registro oficial** y comprueba que aparezcan comunicados.
2. Si no aparecen, entra a <https://supabase.com/dashboard>, abre el proyecto **municipioseguro** y pulsa **Restore project**. Espera a que el estado diga **Healthy**. Los datos se conservan.

### 11.2 Crear el primer administrador de una municipalidad

El panel solo permite que un administrador cree a otros. El primero se crea así:
1. En Supabase: **Authentication → Users → Add user → Create new user**, con **Auto Confirm User** marcado.
2. En **SQL Editor**, ejecutar `privado.aprovisionar_usuario(correo, nombre, id_municipalidad, 'administrador')`. Esta función no se puede llamar desde la API.

### 11.3 Respaldo

Antes de cada cambio importante y antes de cada entrega:

```powershell
node scripts/respaldo.mjs
```

Guarda el `.json` y su `.sha256` (carpeta `backups/`) en un almacenamiento externo cifrado. Para comprobar que se puede restaurar:

```powershell
node scripts/restaurar-prueba.mjs backups/respaldo-<fecha>.json
```

### 11.4 Reglas que no se deben romper

- **Nunca** copiar la clave `service_role` ni la `sb_secret_…` en `.env.local` ni en Vercel. La aplicación las rechaza.
- No editar migraciones ya instaladas: los cambios de la base de datos se hacen con una **migración nueva**.
- No borrar comunicados publicados directamente en la base de datos: rompería la confianza en el registro (y los triggers lo impiden).
