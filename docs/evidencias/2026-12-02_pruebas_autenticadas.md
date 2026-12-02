# Evidencia: pruebas autenticadas contra Supabase real

- **Fecha de ejecución:** 2026-12-02T13:29:46.948Z
- **Proyecto:** `erjaxvllvlmnnuneeqfv.supabase.co` (datos ficticios)
- **Script:** `scripts/pruebas-supabase-real.mjs` con `--con-publicacion`
- **Ejecutado por:** el autor, con las credenciales de 3 cuentas de demostración (admin y funcionario de una municipalidad, y un funcionario de otra). Este informe no contiene contraseñas ni tokens.
- **Resultado:** 36 de 36 pruebas superadas.

| ID | HU | Prueba | Resultado esperado | Resultado observado | Estado |
|---|---|---|---|---|---|
| AUT-01 | HU-06 | Inicio de sesión del administrador | Sesión iniciada y perfil administrador | rol=administrador, estado=activo | ✅ Superada |
| AUT-02 | HU-06 | Inicio de sesión del funcionario | Sesión iniciada y perfil funcionario | rol=funcionario, municipalidad=Municipalidad Distrital de Nueva Esperanza (DEMO) | ✅ Superada |
| AUT-03 | HU-06 | Inicio de sesión del funcionario de otra municipalidad | Municipalidad distinta a la del administrador | municipalidad=Municipalidad Distrital de Los Álamos (DEMO) | ✅ Superada |
| AUT-04 | HU-06 | Contraseña incorrecta | Rechazado sin revelar detalles | HTTP 400: Invalid login credentials | ✅ Superada |
| AUT-05 | HU-06 | Registro público de cuentas deshabilitado | signUp rechazado | Rechazado: Signups not allowed for this instance | ✅ Superada |
| RLS-01 | HU-07 | El funcionario ve borradores de su municipalidad y ninguno ajeno | Solo borradores de su municipalidad | 1 borradores propios, 0 ajenos | ✅ Superada |
| RLS-02 | HU-07 | El funcionario de otra municipalidad no ve los borradores de la primera | 0 borradores ajenos | 0 visibles | ✅ Superada |
| RLS-03 | HU-10 | El funcionario no puede leer la auditoría | 0 filas | 0 filas | ✅ Superada |
| RLS-04 | HU-09 | El funcionario solo ve su propio perfil | 1 usuario (él mismo) | 1 usuarios visibles | ✅ Superada |
| RLS-05 | HU-09 | El administrador ve usuarios y auditoría solo de su municipalidad | Ningún registro ajeno | 3 usuarios, 21 eventos, ajenos: 0 | ✅ Superada |
| RLS-06 | HU-07 | Inserción directa en comunicados (sin RPC) | Rechazada | Rechazado: permission denied for table comunicados | ✅ Superada |
| RLS-07 | HU-09 | Escalada: el funcionario se asigna rol de administrador por la API | Rechazada | Rechazado: permission denied for table usuarios | ✅ Superada |
| RLS-08 | HU-09 | Escalada: el funcionario usa una función de administrador | Rechazada | Rechazado: Solo un administrador puede gestionar usuarios. | ✅ Superada |
| RLS-09 | HU-09 | El administrador no puede cambiar su propio rol | Rechazado | Rechazado: No puedes modificar tu propio rol ni tu propio estado. | ✅ Superada |
| RLS-10 | HU-09 | El administrador no puede desactivar a un usuario de otra municipalidad | Rechazado | Rechazado: Usuario no encontrado en tu municipalidad. | ✅ Superada |
| RLS-11 | HU-08 | El funcionario no puede retirar un comunicado de otra municipalidad | Rechazado | Rechazado: Comunicado no encontrado en tu municipalidad. | ✅ Superada |
| RLS-12 | HU-10 | Borrado de la auditoría por el administrador | Sin efecto (0 filas borradas) | Rechazado: permission denied for table auditoria | ✅ Superada |
| RLS-13 | HU-09 | Función reservada al servidor (registrar_usuario_institucional) | Rechazada | Rechazado: permission denied for function registrar_usuario_institucional | ✅ Superada |
| GES-01 | HU-07 | El funcionario crea un borrador (sin código ni hash) | estado=borrador, código nulo | estado=borrador, código=null | ✅ Superada |
| GES-02 | HU-01 | El borrador no es visible para el ciudadano | 0 filas | 0 filas | ✅ Superada |
| GES-03 | HU-07 | Validación del servidor: título demasiado corto | Rechazado con mensaje en español | El título debe tener entre 5 y 200 caracteres. | ✅ Superada |
| GES-04 | HU-08 | El funcionario de otra municipalidad no puede eliminar el borrador | Rechazado | Rechazado: Comunicado no encontrado en tu municipalidad. | ✅ Superada |
| GES-05 | HU-08 | El autor elimina su borrador | Eliminado | eliminado | ✅ Superada |
| GES-06 | HU-10 | La auditoría registra creación y eliminación del borrador con el actor | BORRADOR_CREADO y BORRADOR_ELIMINADO del funcionario | COMUNICADO_BORRADOR_ELIMINADO, COMUNICADO_BORRADOR_CREADO | ✅ Superada |
| DES-01 | HU-09 | Un funcionario desactivado pierde el acceso de inmediato | Operación rechazada | Rechazado: Tu cuenta no está autorizada o se encuentra desactivada. | ✅ Superada |
| DES-02 | HU-09 | Al reactivarlo recupera el acceso | Perfil activo | estado=activo | ✅ Superada |
| DES-03 | HU-10 | La auditoría registra la desactivación y reactivación | USUARIO_DESACTIVADO y USUARIO_ACTIVADO por el administrador | USUARIO_ACTIVADO, USUARIO_DESACTIVADO | ✅ Superada |
| EDG-01 | HU-09 | Un funcionario no puede crear cuentas (Edge Function) | HTTP 403 | HTTP 403: Solo un administrador activo puede crear cuentas. | ✅ Superada |
| EDG-02 | HU-09 | La Edge Function valida los datos del administrador | HTTP 400 (correo inválido), sin crear cuenta | HTTP 400: Correo inválido. | ✅ Superada |
| EDG-03 | HU-09 | CORS: un sitio ajeno no recibe permiso de origen | Sin Access-Control-Allow-Origin | Sin cabecera | ✅ Superada |
| PUB-01 | HU-07 | El funcionario publica: código y hash generados por el servidor | Código MS-… y hash de 64 hex | código=MS-TM93-5401-S0Z3 | ✅ Superada |
| PUB-02 | HU-03 | El ciudadano verifica el mensaje con el pie oficial | COMUNICADO_VERIFICADO | COMUNICADO_VERIFICADO | ✅ Superada |
| PUB-03 | HU-08 | Nueva versión: la anterior pasa a "reemplazado" y queda enlazada | Nuevo código; anterior reemplazado | nuevo=MS-PWVM-8YK6-MVJS, anterior=reemplazado | ✅ Superada |
| PUB-04 | HU-08 | Retiro con motivo: el ciudadano ve "no vigente" | COMUNICADO_NO_VIGENTE (retirado) | COMUNICADO_NO_VIGENTE (retirado) | ✅ Superada |
| PUB-05 | HU-08 | Un comunicado publicado no puede editarse directamente | Rechazado | Rechazado: Solo los borradores pueden editarse. Para cambiar un comunicado publicado, cree una nueva versión. | ✅ Superada |
| PUB-06 | HU-10 | La auditoría registra publicación, nueva versión, reemplazo y retiro | 4 acciones del funcionario | COMUNICADO_PUBLICADO, COMUNICADO_NUEVA_VERSION, COMUNICADO_REEMPLAZADO, COMUNICADO_RETIRADO | ✅ Superada |
