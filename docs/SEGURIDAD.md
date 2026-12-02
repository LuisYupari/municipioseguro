# Seguridad — MunicipioSeguro

| Sección | Estado |
|---|---|
| 1. Motor de verificación (integridad de comunicados) | **Implementado** y probado (Fase 5) |
| 2. Resumen de controles por pilar de la tríada CIA | **Implementado** |
| 3. Modelo de amenazas (STRIDE) y análisis OWASP Top 10 | **Implementado** en [`MODELO_DE_AMENAZAS.md`](MODELO_DE_AMENAZAS.md) (Fase 8) |

---

## 1. Motor de verificación

### 1.1 Qué garantiza y qué no

| Sí garantiza | No garantiza |
|---|---|
| Que el texto recibido es **idéntico** al registrado por un funcionario autorizado, comparando la huella SHA-256 | Por sí solo, **quién** envió el mensaje. SHA-256 no es una firma digital |
| Que el comunicado sigue **vigente**: no vencido, no retirado, no reemplazado | Que un mensaje **no registrado** sea fraudulento. Solo indica que no hay registro público |
| Que el código existe en el registro oficial | Que el ciudadano haya recibido el mensaje por un canal oficial |

La confianza en el resultado depende de **toda la cadena**:

1. **Autenticación** de los funcionarios (Supabase Auth).
2. **Autorización** en la base de datos (RLS y funciones validadas).
3. **Generación del hash en el servidor**: el cliente nunca puede imponerlo.
4. **Inmutabilidad** de lo publicado (versionado) y **auditoría** de cada operación.

### 1.2 Publicación (lado del servidor)

```mermaid
sequenceDiagram
    actor F as Funcionario
    participant P as Panel (navegador)
    participant R as RPC crear_comunicado / publicar_borrador
    participant T as Trigger comunicados_integridad
    participant A as Trigger de auditoría
    F->>P: Título, contenido, categoría, vigencia
    P->>R: Llamada con el JWT de la sesión
    R->>R: Valida sesión, rol, estado activo y municipalidad (del perfil, no de parámetros)
    R->>R: Valida datos (longitudes, categoría, fecha futura)
    R->>T: INSERT / UPDATE (en una sola transacción)
    T->>T: Normaliza el contenido
    T->>T: Genera el código MS-XXXX-XXXX-XXXX (aleatorio criptográfico, único)
    T->>T: Calcula SHA-256 del contenido normalizado
    T->>A: Registro COMUNICADO_PUBLICADO con actor, código y hash
    R-->>P: id, código, hash, fecha de publicación
```

- **Código:** 12 símbolos del alfabeto Crockford Base32 (60 bits de entropía), tomados de `gen_random_uuid()`, que usa el generador criptográfico del servidor. Se excluyen I, L, O y U para evitar confusiones al dictarlo o copiarlo.
- **Hash:** `SHA-256(UTF-8(normalizar(contenido)))` en hexadecimal. Si el cliente envía un código o un hash, el trigger los **sobrescribe**.
- **Transacción:** el código, el hash, la inserción y la auditoría ocurren en la misma transacción. Si algo falla, no queda nada a medias.
- **Inmutabilidad:** un comunicado publicado no puede editarse; un trigger lo impide incluso al propietario de la base de datos. Para corregirlo se crea una **nueva versión** con código y hash propios, y la anterior pasa a «reemplazado».

### 1.3 Normalización del contenido

Es mínima, determinista y está replicada en TypeScript (`src/lib/normalizacion.ts`). Una prueba verifica que ambas versiones producen el mismo resultado.

1. Los saltos de línea `\r\n` y `\r` se convierten en `\n`.
2. Se aplica Unicode **NFC**: «é» precompuesta y «e» seguida de una tilde combinante se consideran iguales.
3. Se recortan espacios, tabulaciones y saltos de línea **solo al inicio y al final** del texto.

**No se eliminan** enlaces, palabras, números, signos, mayúsculas ni espacios internos. Cambiar «S/ 50» por «S/ 500», añadir un enlace o duplicar un espacio produce otro hash (comprobado en `tests/db/integridad.test.ts`).

### 1.4 Pie oficial de difusión (migración 6)

La municipalidad difunde el comunicado por WhatsApp o SMS con este pie, que genera el panel (**Difusión oficial → Copiar mensaje oficial**):

```
<texto oficial>

Código de verificación: MS-XXXX-XXXX-XXXX
Verifícalo en: https://municipioseguro.vercel.app/c/MS-XXXX-XXXX-XXXX
```

El ciudadano suele copiar el mensaje **completo**. Para no marcar como discrepancia un mensaje auténtico, `privado.quitar_pie_oficial()` retira el pie antes de comparar, pero **solo** si se cumplen todas estas condiciones:

- está al final del mensaje y en líneas propias;
- su código es **el mismo** que se está verificando;
- el enlace apunta exactamente al dominio oficial, `privado.dominio_oficial()`. La línea del enlace es opcional.

Cualquier otro texto permanece en el mensaje y produce **DISCREPANCIA**. En particular, las pruebas de `tests/db/pie-oficial.test.ts` cubren estos ataques:

| Ataque | Resultado |
|---|---|
| Pie con el enlace cambiado a un dominio falso | DISCREPANCIA |
| Enlace de pago añadido después del pie | DISCREPANCIA |
| Enlace insertado entre el cuerpo y el pie | DISCREPANCIA |
| Pie de **otro** comunicado pegado a este texto | DISCREPANCIA |
| Cuerpo alterado con un pie correcto | DISCREPANCIA |

Si el ciudadano no escribe el código, el verificador lo **detecta dentro del mensaje** pegado (`extraerCodigo`) y verifica con él.

### 1.5 Verificación ciudadana

```mermaid
sequenceDiagram
    actor C as Ciudadano
    participant W as Portal (navegador)
    participant V as RPC verificar_comunicado
    participant DB as PostgreSQL
    C->>W: Código (o mensaje con el código) y texto opcional
    W->>V: HTTPS (clave publicable, rol anon)
    V->>V: Límite de solicitudes (20/min, 300/h por cliente)
    V->>V: Límite de tamaño (10 000 caracteres) y formato del código
    V->>DB: Busca el código (excluye borradores y municipalidades inactivas)
    DB-->>V: Hash oficial, estado y vigencia
    V->>V: Retira el pie oficial (si corresponde) y normaliza
    V->>V: SHA-256 del texto recibido y comparación
    V-->>W: Resultado + comunicado oficial (el texto recibido NO se guarda)
    W-->>C: Resultado con colores y recomendaciones
```

| Resultado | Condición | Presentación |
|---|---|---|
| REGISTRO OFICIAL ENCONTRADO | Código vigente y sin texto para comparar | Azul. Advierte que un código válido no prueba que el texto sea idéntico |
| COMUNICADO VERIFICADO | Código vigente y texto idéntico | Verde |
| DISCREPANCIA DETECTADA | Código vigente y texto distinto | Rojo. Muestra el original y recomienda no pagar ni entregar datos |
| COMUNICADO NO REGISTRADO | No existe un registro público con ese código | Amarillo. **No** lo califica de phishing; recomienda confirmar por canales oficiales |
| COMUNICADO NO VIGENTE | Vencido, retirado o reemplazado | Morado. Muestra el motivo y la versión vigente |
| ERROR DE VERIFICACIÓN | Falla de red o del servicio (lo determina el navegador) | Gris. Aclara que **no** indica si el comunicado existe |

### 1.6 Protección del endpoint público

| Riesgo | Control |
|---|---|
| Enumeración o fuerza bruta de códigos | 60 bits de entropía. Límite de 20 consultas por minuto y 300 por hora por cliente; la búsqueda por texto, 10 y 100 |
| Seguimiento de ciudadanos | El límite usa **SHA-256(sal secreta \| IP)**; la IP no se guarda y los contadores se borran a las 2 horas |
| Exposición de datos personales | El texto pegado por el ciudadano solo se usa en memoria y **no se almacena** (comprobado en `tests/db/verificacion.test.ts`) |
| Denegación de servicio por textos grandes | Rechazo de más de 10 000 caracteres en el navegador y en el servidor |
| Inyección SQL | Funciones con parámetros tipados y `search_path` vacío. El código se valida con una expresión regular antes de consultar |
| XSS | React escapa todo el contenido. `dangerouslySetInnerHTML` e `innerHTML` están prohibidos por ESLint. La política CSP solo permite scripts propios |
| Enlaces maliciosos en el texto pegado | Nunca se visitan ni se convierten en enlaces activos |

### 1.7 Enlace permanente y QR

- Cada comunicado publicado tiene la URL `https://municipioseguro.vercel.app/c/<código>`.
- El QR se genera en el navegador con `qrcode.react`, sin servicios externos, y se descarga en PNG (1024 px) o SVG desde el panel.
- Los enlaces y los QR usan **siempre el dominio de producción**, aunque se generen desde una vista previa o en local, para que no apunten a entornos de prueba.

---

## 2. Resumen de controles por pilar (tríada CIA)

| Pilar | Controles implementados |
|---|---|
| **Confidencialidad** | Supabase Auth; RBAC basado en la tabla `usuarios`, nunca en `user_metadata`; RLS en todas las tablas; aislamiento por municipalidad mediante claves foráneas compuestas; privilegios mínimos (anon y authenticated sin escritura directa); `service_role` solo en la Edge Function; cierre de sesión tras 30 minutos de inactividad; cambio de contraseña con reautenticación |
| **Integridad** | SHA-256 calculado en el servidor; códigos únicos; validación en el navegador y en la base de datos; restricciones y triggers; inmutabilidad y versionado; auditoría que no se puede modificar ni borrar; operaciones en transacciones |
| **Disponibilidad** | Manejo de errores sin detalles internos; límites de solicitudes; carga diferida de páginas; despliegue con *rollback* en Vercel; respaldo lógico con huella SHA-256 y restauración probada (13/13, HU-12). Respaldo diario automático: **Propuesto** |

## 3. Modelo de amenazas y OWASP Top 10

El análisis completo está en [`MODELO_DE_AMENAZAS.md`](MODELO_DE_AMENAZAS.md):

- activos, actores de amenaza y límites de confianza (§1 a §3);
- análisis STRIDE del portal, del panel, de la Edge Function y de la base de datos (§4);
- las diez categorías de OWASP Top 10:2021, con el control y la evidencia de cada una (§5). Ocho quedan mitigadas; A07 (sin MFA) y A09 (sin alertas automáticas) quedan **parciales**;
- riesgos residuales y controles **propuestos** (§6).
