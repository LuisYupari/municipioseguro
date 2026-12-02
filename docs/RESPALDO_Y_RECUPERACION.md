# Respaldo y recuperación — MunicipioSeguro (HU-12)

| Elemento | Estado |
|---|---|
| Respaldo lógico de las 5 entidades con huella SHA-256 (`scripts/respaldo.mjs`) | **Implementado** y ejecutado sobre Supabase real (2026-12-02) |
| Prueba de restauración en una base nueva y vacía (`scripts/restaurar-prueba.mjs`) | **Implementado** y ejecutado: 13 de 13 comprobaciones |
| Restauración en un proyecto Supabase nuevo | **Pendiente**: procedimiento documentado (§4), no ejecutado porque requiere crear un segundo proyecto |
| Respaldos automáticos diarios | **Propuesto**: el plan gratuito de Supabase no incluye copias descargables; se haría con una tarea programada (por ejemplo, GitHub Actions con un secreto) |

## 1. Qué se respalda y qué no

| Se respalda (archivo JSON) | No se respalda, y por qué |
|---|---|
| `municipalidades`, `roles`, `usuarios`, `comunicados` y `auditoria`, completas | **El esquema:** su fuente de verdad son las migraciones versionadas en `supabase/migrations`. El respaldo registra qué migraciones existían |
| Identificador y correo de las cuentas de Supabase Auth | **Las contraseñas:** nunca salen de Supabase Auth |
| La lista de migraciones aplicadas | **`privado.limites_solicitudes`:** son contadores temporales del control de abuso |

**Protección del archivo:**
- Los respaldos se guardan en `backups/`, carpeta **excluida de Git** porque contienen correos de los funcionarios.
- Cada respaldo va acompañado de un archivo `.sha256`. Si el respaldo se altera, la huella deja de coincidir y la restauración se detiene.
- La conexión usa TLS. Para verificar además el certificado del servidor, se puede indicar `SUPABASE_DB_CA`.
- La exportación se hace dentro de una transacción `repeatable read`, de modo que se obtiene una foto coherente de los datos.

## 2. Cómo hacer un respaldo

1. Crear el archivo `.env.pruebas.local` a partir de `.env.pruebas.example` y completar `SUPABASE_DB_URL`. El valor se obtiene así:
   1. En Supabase, pulsar el botón **Connect** de la barra superior.
   2. Elegir la pestaña **Direct**.
   3. En *Connection Method*, elegir **Session pooler**.
   4. Copiar la dirección que empieza con `postgresql://`.
   5. Reemplazar `[YOUR-PASSWORD]` por la contraseña de la base de datos. Si se olvidó, se cambia con **Reset database password**; conviene usar solo letras y números.
2. Ejecutar:
   ```powershell
   node scripts/respaldo.mjs
   ```
3. El resultado queda en `backups/respaldo-<fecha>.json` y `backups/respaldo-<fecha>.json.sha256`.

Conviene copiar ambos archivos a un almacenamiento externo cifrado y no a un servicio público.

## 3. Cómo probar que el respaldo se puede restaurar

```powershell
node scripts/restaurar-prueba.mjs backups/respaldo-<fecha>.json
```

El script hace lo siguiente:

1. Comprueba la huella SHA-256 del archivo.
2. Crea una base PostgreSQL **nueva y vacía** (PGlite) con las migraciones del repositorio.
3. Genera el SQL de restauración, el mismo que se usaría en Supabase, y lo aplica en **una sola transacción**: si algo falla, no se aplica nada. Durante la carga se desactivan solo los triggers de usuario (auditoría, integridad) para conservar las fechas y los actores originales. Las claves foráneas y las restricciones siguen activas.
4. Verifica:
   - que los conteos de las 5 tablas coinciden;
   - el SHA-256 de cada comunicado publicado;
   - que no hay relaciones huérfanas;
   - que la auditoría sigue siendo inmutable;
   - que el motor de verificación responde;
   - que el SQL se niega a sobrescribir una base que ya tiene datos.
5. Escribe la evidencia en `docs/evidencias/<fecha>_restauracion.md`.

### Resultado de la prueba real (2026-12-02)

- **Respaldo:** `respaldo-2026-12-02T13-29-55-960Z.json`, huella `c625c8c3…ddbfb`.
- **Contenido:** 2 municipalidades, 2 roles, 4 usuarios, 18 comunicados y 33 eventos de auditoría.
- **Resultado:** **13 de 13 comprobaciones superadas**, con 16 de 16 hashes de comunicados íntegros.
- **Evidencia:** [`evidencias/2026-12-02_restauracion.md`](evidencias/2026-12-02_restauracion.md).

## 4. Recuperación ante desastre en un proyecto Supabase nuevo (procedimiento)

*Este procedimiento está documentado, pero no se ha ejecutado (**Pendiente**).*

1. Crear un proyecto nuevo en Supabase, en la región `sa-east-1`.
2. Instalar el esquema:
   1. Ejecutar `npm run db:paquete`.
   2. Abrir **SQL Editor** en el proyecto nuevo.
   3. Pegar y ejecutar el contenido de `supabase/dist/instalacion.sql`.
3. Volver a crear las cuentas de Supabase Auth **con los mismos identificadores**. La restauración se detiene con el mensaje *"Faltan cuentas en Supabase Auth…"* si falta alguna. Las contraseñas no se respaldan, así que al recrear cada cuenta en **Authentication → Users** se le asigna una contraseña temporal que el funcionario cambia en **Mi cuenta**.
4. Generar el SQL. `node scripts/restaurar-prueba.mjs` deja `backups/restaurar-<fecha>.sql`. Ejecutarlo en el SQL Editor del proyecto nuevo.
5. Volver a desplegar la Edge Function `crear-funcionario` y actualizar en Vercel `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`.
6. Verificar un código conocido en `/verificar`. El resultado esperado es "COMUNICADO VERIFICADO".

**Objetivos de referencia (propuestos):**
- **RPO:** 24 horas, si se respalda a diario.
- **RTO:** alrededor de 1 hora, siguiendo los pasos anteriores.
