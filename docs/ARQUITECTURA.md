# Arquitectura — MunicipioSeguro

| Sección | Estado |
|---|---|
| Arquitectura de 3 capas, actores y componentes | **Implementado** (fases 1–7) |
| Diagramas: arquitectura lógica, arquitectura física y casos de uso | **Implementado** (este documento) |
| Varias municipalidades reales, dominio propio, entornos separados de prueba y producción | **Propuesto** |

Documentos relacionados:
- modelo entidad-relación: [`BASE_DE_DATOS.md`](BASE_DE_DATOS.md) §2;
- secuencias de publicación y verificación: [`SEGURIDAD.md`](SEGURIDAD.md) §1.2 y §1.5;
- proceso de despliegue: [`DESPLIEGUE.md`](DESPLIEGUE.md) §5.

---

## 1. Visión general

MunicipioSeguro es un **registro público y confiable** de comunicados municipales. Funciona así:

1. Un funcionario autorizado publica un comunicado.
2. El servidor le asigna un **código de verificación** (`MS-XXXX-XXXX-XXXX`) y calcula la **huella SHA-256** de su texto.
3. Cuando un ciudadano recibe un mensaje por WhatsApp, SMS o redes sociales, puede comprobar en el portal si ese código existe, si el comunicado sigue vigente y si el texto recibido es idéntico al oficial.

El objetivo es que el ciudadano **verifique antes de confiar** y no caiga en mensajes falsos que suplantan a la municipalidad (phishing).

### 1.1 Actores

| Actor | Cuenta | Qué puede hacer |
|---|---|---|
| **Ciudadano** | No necesita cuenta | Consultar el registro oficial, verificar mensajes por código o por texto, compartir el enlace o el QR, leer el centro de prevención |
| **Funcionario** | Cuenta institucional creada por un administrador | Todo lo anterior, más crear borradores, publicar, crear nuevas versiones y retirar comunicados de **su** municipalidad; difundir el mensaje oficial y descargar el QR; cambiar su contraseña |
| **Administrador** | Cuenta institucional | Todo lo del funcionario, más gestionar los funcionarios de su municipalidad (alta, rol, activación) y consultar la auditoría |

El ciudadano **no tiene rol** en la base de datos: accede con la clave publicable como rol `anon` de Supabase. Los roles `funcionario` y `administrador` están en la tabla `roles` y se asignan en `usuarios`.

### 1.2 Las 3 capas

| Capa | Responsabilidad | Tecnología | Dónde se ejecuta |
|---|---|---|---|
| **1. Presentación** | Portal ciudadano (sin inicio de sesión), panel del funcionario y panel del administrador. Solo **refleja** los permisos; no los decide | React 19, TypeScript 6 (strict), Vite 8, Tailwind CSS 4, React Router 8, zod, qrcode.react, lucide-react | Navegador del usuario; archivos estáticos servidos por Vercel |
| **2. Lógica y seguridad** | Autenticación, autorización (RBAC + RLS), motor de verificación, generación del código y del hash, control de abuso y auditoría | Supabase Auth, PostgREST, funciones PostgreSQL (`SECURITY DEFINER`), triggers, Edge Function `crear-funcionario` (Deno) | Supabase (región sa-east-1, São Paulo) |
| **3. Datos** | Persistencia de las 5 entidades con restricciones, claves foráneas compuestas e índices | PostgreSQL con RLS | Supabase (misma región) |

**Regla de diseño principal:** toda autorización se impone en la capa 2, dentro de la base de datos o del servidor. Aunque alguien modifique el JavaScript del navegador o llame directamente a la API, la base de datos rechaza lo que no le corresponde. Así lo comprueban las pruebas RLS-01 a RLS-13 en Supabase real ([`RESULTADOS_DE_PRUEBAS.md`](RESULTADOS_DE_PRUEBAS.md) §3).

### 1.3 Las 5 entidades

`municipalidades`, `roles`, `usuarios`, `comunicados` y `auditoria`. El diccionario de datos completo está en [`BASE_DE_DATOS.md`](BASE_DE_DATOS.md) §3.

Existe además una tabla auxiliar, `privado.limites_solicitudes`, que guarda contadores temporales del control de abuso. No es una entidad del dominio: vive en un esquema que la API no expone, nadie puede leerla desde fuera y sus filas se borran a las 2 horas (justificación en `BASE_DE_DATOS.md` §3.6).

---

## 2. Arquitectura lógica

```mermaid
flowchart TB
    subgraph Actores
        C([Ciudadano])
        F([Funcionario])
        A([Administrador])
    end

    subgraph P["Capa 1 · Presentación (React en el navegador)"]
        direction LR
        PC["Portal ciudadano<br/>/ · /verificar · /registro<br/>/c/:codigo · /prevencion"]
        PF["Panel institucional<br/>/panel · /panel/comunicados<br/>/panel/cuenta"]
        PA["Panel del administrador<br/>/panel/usuarios · /panel/auditoria"]
        SV["Servicios (src/services)<br/>cliente Supabase con clave publicable"]
    end

    subgraph L["Capa 2 · Lógica y seguridad (Supabase)"]
        direction LR
        AU["Supabase Auth<br/>correo y contraseña, JWT"]
        RPC["Funciones RPC públicas<br/>verificar_comunicado · crear_comunicado<br/>crear_nueva_version · retirar_comunicado · …"]
        PRIV["Esquema privado<br/>normalización · SHA-256 · códigos<br/>límites de solicitudes · pie oficial"]
        TRG["Triggers<br/>integridad · inmutabilidad · auditoría"]
        EF["Edge Function crear-funcionario<br/>(única que usa service_role)"]
        RLS["Políticas RLS + privilegios mínimos"]
    end

    subgraph D["Capa 3 · Datos (PostgreSQL)"]
        direction LR
        T1[(municipalidades)]
        T2[(roles)]
        T3[(usuarios)]
        T4[(comunicados)]
        T5[(auditoria)]
    end

    C --> PC
    F --> PF
    A --> PF
    A --> PA
    PC --> SV
    PF --> SV
    PA --> SV
    SV -->|"inicio de sesión"| AU
    SV -->|"HTTPS + JWT o rol anon"| RPC
    SV -->|"alta de funcionarios"| EF
    EF --> RPC
    RPC --> PRIV
    RPC --> RLS
    RLS --> D
    TRG --> D
    RPC --> TRG
```

### 2.1 Componentes del frontend

| Carpeta | Contenido principal |
|---|---|
| `src/pages/` | Páginas públicas (`HomePage`, `VerificarPage`, `RegistroPage`, `ComunicadoPage`, `PrevencionPage`, `LoginPage`, `NotFoundPage`) y del panel (`pages/panel/`: `ResumenPage`, `ComunicadosPanelPage`, `ComunicadoFormPage`, `ComunicadoPanelDetallePage`, `UsuariosPage`, `AuditoriaPage`, `MiCuentaPage`) |
| `src/features/` | `verificacion/` (verificador y resultados), `comunicados/` (difusión oficial y QR), `auth/` (contexto de sesión y rutas protegidas) |
| `src/components/` | Marca (`Logo`), diseños (`PublicLayout`, `PanelLayout`, `DemoBanner`), tarjetas y elementos de interfaz (`Dialogo`, `Estado`) |
| `src/services/` | Único lugar que llama a Supabase (`comunicados.ts`, `panel.ts`) |
| `src/hooks/` | `useAsync`, `usePaginado` (paginación en el servidor), `useInactividad` (cierre de sesión a los 30 minutos) |
| `src/lib/` | `env.ts` (rechaza claves secretas), `supabase.ts`, `normalizacion.ts` (copia de la normalización del servidor), `pieOficial.ts`, `contrasena.ts`, `filtros.ts`, `formato.ts` |

Cada página se descarga solo cuando se visita (carga diferida, `src/routes.tsx`). Así un ciudadano con datos móviles no descarga el código del panel.

### 2.2 Componentes del backend

| Componente | Archivo | Función |
|---|---|---|
| Esquema y restricciones | `supabase/migrations/20261201000100_esquema_base.sql` | 5 tablas, claves foráneas compuestas e índices |
| Integridad y auditoría | `…000200_integridad_y_auditoria.sql` | Normalización, SHA-256, generación del código, inmutabilidad y triggers de auditoría |
| Seguridad | `…000300_seguridad_rls.sql` | Funciones de contexto (rol y municipalidad leídos de `usuarios`), políticas RLS y privilegios mínimos |
| API | `…000400_funciones_api.sql` | Motor de verificación, gestión de comunicados y usuarios, límites de solicitudes |
| Alta de funcionarios | `…000500_registro_funcionarios.sql` + `supabase/functions/crear-funcionario/index.ts` | La Edge Function crea la cuenta en Supabase Auth con `service_role`; la función SQL valida que quien la pide sea un administrador activo y registra la auditoría |
| Pie oficial | `20261202000600_pie_oficial.sql` | Permite verificar el mensaje completo de WhatsApp, con el código y el enlace al final |

### 2.3 Decisiones de arquitectura

| Decisión | Alternativa descartada | Motivo |
|---|---|---|
| Lógica de negocio en funciones PostgreSQL | Servidor propio (Node/Express) | Menos piezas que mantener y proteger; la autorización queda junto a los datos y la transacción es atómica |
| Escrituras solo por RPC; sin INSERT/UPDATE/DELETE directos | CRUD directo por PostgREST con RLS | Cada operación valida rol, estado y municipalidad, y escribe su auditoría en la misma transacción |
| Hash y código generados por un trigger | Calcularlos en el navegador | El cliente no es confiable: si los calculara él, podría imponer un hash falso |
| Rol y municipalidad leídos de `usuarios` | Leerlos de `user_metadata` o del JWT | El usuario puede modificar `user_metadata`; la tabla solo la cambia un administrador |
| Edge Function únicamente para crear cuentas | Usar `service_role` en el frontend | La clave `service_role` salta toda la RLS; nunca debe llegar al navegador |
| Versionado en lugar de edición | Editar el comunicado publicado | Una edición silenciosa rompería la confianza: un ciudadano podría tener el texto anterior |
| SPA estática en Vercel | Renderizado en el servidor | Plan gratuito, CDN global, despliegue automático y *rollback* inmediato |

---

## 3. Arquitectura física

```mermaid
flowchart LR
    subgraph Usuario["Dispositivo del usuario"]
        NAV["Navegador<br/>(celular o computadora)"]
    end

    subgraph GH["GitHub"]
        REPO["Repositorio<br/>LuisYupari/municipioseguro<br/>rama main"]
    end

    subgraph VC["Vercel (plan Hobby, CDN global)"]
        BUILD["Compilación<br/>npm run build"]
        CDN["Archivos estáticos<br/>index.html + assets<br/>cabeceras CSP, HSTS"]
    end

    subgraph SB["Supabase (plan gratuito, sa-east-1 São Paulo)"]
        GW["API Gateway HTTPS"]
        AUTH["Auth (GoTrue)"]
        REST["PostgREST<br/>(funciones RPC)"]
        EDGE["Edge Function<br/>crear-funcionario (Deno)"]
        PG[("PostgreSQL<br/>5 entidades + RLS")]
    end

    subgraph Local["Equipo del autor"]
        DEV["Código fuente, pruebas<br/>y scripts de respaldo"]
        BK[("backups/<br/>(fuera de Git)")]
    end

    NAV -->|"HTTPS<br/>municipioseguro.vercel.app"| CDN
    NAV -->|"HTTPS + clave publicable<br/>(y JWT si hay sesión)"| GW
    GW --> AUTH
    GW --> REST
    GW --> EDGE
    REST --> PG
    AUTH --> PG
    EDGE -->|"service_role<br/>(solo en el servidor)"| AUTH
    EDGE --> REST
    DEV -->|"git push"| REPO
    REPO -->|"webhook: despliegue automático"| BUILD
    BUILD --> CDN
    DEV -->|"SQL Editor: migraciones"| PG
    PG -->|"node scripts/respaldo.mjs<br/>(TLS)"| BK
```

| Nodo | Proveedor | Datos que contiene | Protección |
|---|---|---|---|
| Navegador | Usuario | Sesión (JWT) mientras está abierta | CSP `script-src 'self'`, sin `innerHTML`, cierre por inactividad |
| CDN | Vercel | Solo archivos públicos compilados; la clave **publicable** de Supabase (es pública por diseño) | HTTPS, HSTS, `X-Frame-Options: DENY`, `vercel.json` |
| API y base de datos | Supabase | Las 5 entidades; credenciales en `auth.users` | TLS, RLS en todas las tablas, privilegios mínimos, funciones con `search_path` vacío |
| Edge Function | Supabase | Accede a `SUPABASE_SERVICE_ROLE_KEY` desde el entorno del servidor | Valida el JWT del administrador; CORS restringido al dominio oficial |
| Repositorio | GitHub | Código, migraciones, documentación | `.env*` excluido (salvo `.env.example`); sin secretos |
| Respaldos | Equipo del autor | Copia JSON de las 5 entidades con huella SHA-256 | Carpeta `backups/` fuera de Git; sin contraseñas |

**Limitación del entorno académico:** hay un solo proyecto Supabase y un solo despliegue en Vercel. Producción, vistas previas y pruebas reales usan los mismos datos ficticios. En una implantación real se separarían los entornos (**Propuesto**).

---

## 4. Casos de uso

Mermaid no tiene un diagrama de casos de uso nativo. Se representa con un diagrama de flujo: los actores a la izquierda, los casos de uso como óvalos y las relaciones de herencia entre actores con flechas punteadas.

```mermaid
flowchart LR
    C([Ciudadano])
    F([Funcionario])
    A([Administrador])

    subgraph Sistema["MunicipioSeguro"]
        CU01(["CU-01 Consultar el registro oficial<br/>(HU-01)"])
        CU02(["CU-02 Verificar por código<br/>(HU-02)"])
        CU03(["CU-03 Comparar el texto recibido<br/>(HU-03)"])
        CU04(["CU-04 Ver el resultado y el original<br/>(HU-04)"])
        CU05(["CU-05 Compartir enlace o QR<br/>(HU-05)"])
        CU11(["CU-11 Consultar el centro de prevención<br/>(HU-11)"])
        CU06(["CU-06 Iniciar sesión / cambiar contraseña<br/>(HU-06)"])
        CU07(["CU-07 Crear y publicar comunicados<br/>(HU-07)"])
        CU08(["CU-08 Crear nueva versión o retirar<br/>(HU-08)"])
        CU13(["CU-13 Difundir mensaje oficial y QR<br/>(HU-05, HU-07)"])
        CU09(["CU-09 Gestionar funcionarios y roles<br/>(HU-09)"])
        CU10(["CU-10 Consultar la auditoría<br/>(HU-10)"])
    end

    C --- CU01
    C --- CU02
    C --- CU03
    C --- CU05
    C --- CU11
    CU02 -.->|incluye| CU04
    CU03 -.->|incluye| CU04

    F --- CU06
    F --- CU07
    F --- CU08
    F --- CU13

    A --- CU09
    A --- CU10

    F -.->|"también es"| C
    A -.->|"hereda permisos de"| F
```

| Caso de uso | Actor principal | Precondición | Resultado |
|---|---|---|---|
| CU-01 Consultar el registro | Ciudadano | Ninguna | Lista paginada en el servidor, con búsqueda y filtros; nunca muestra borradores |
| CU-02 Verificar por código | Ciudadano | Tener un código (o un mensaje que lo contenga) | REGISTRO OFICIAL ENCONTRADO, NO REGISTRADO o NO VIGENTE |
| CU-03 Comparar el texto | Ciudadano | Tener el texto recibido | COMUNICADO VERIFICADO o DISCREPANCIA DETECTADA (con el original) |
| CU-05 Compartir | Ciudadano | Comunicado publicado | Enlace `/c/<código>` copiado o compartido; QR |
| CU-06 Iniciar sesión | Funcionario | Cuenta activa creada por un administrador | Acceso al panel de su municipalidad |
| CU-07 Publicar | Funcionario | Sesión activa | Comunicado con código y hash generados por el servidor; evento de auditoría |
| CU-08 Nueva versión o retiro | Funcionario (autor) o administrador | Comunicado publicado | Versión nueva y la anterior «reemplazada», o comunicado «retirado» con motivo |
| CU-09 Gestionar funcionarios | Administrador | Sesión activa | Alta con contraseña temporal; cambio de rol; activación o desactivación (nunca sobre sí mismo) |
| CU-10 Auditoría | Administrador | Sesión activa | Eventos de su municipalidad filtrados por usuario, acción y fechas |
| CU-11 Prevención | Ciudadano | Ninguna | Recomendaciones contra el phishing |
| CU-13 Difundir | Funcionario | Comunicado publicado | Mensaje con pie oficial copiado; QR en PNG o SVG |

La relación entre casos de uso e historias continúa en [`TRAZABILIDAD.md`](TRAZABILIDAD.md).

---

## 5. Flujos principales

### 5.1 Publicar un comunicado

Lo describe el diagrama de secuencia de [`SEGURIDAD.md`](SEGURIDAD.md) §1.2. En resumen:

1. El panel envía título, contenido, categoría y vigencia.
2. La función RPC valida sesión, rol, estado y municipalidad.
3. El trigger normaliza el texto, genera el código y calcula el SHA-256.
4. La auditoría se registra en la **misma transacción**.

### 5.2 Verificar un mensaje

Lo describe el diagrama de secuencia de [`SEGURIDAD.md`](SEGURIDAD.md) §1.5. El texto que pega el ciudadano se usa solo en memoria y **no se guarda**.

### 5.3 Ciclo de vida de un comunicado

```mermaid
stateDiagram-v2
    [*] --> borrador: crear_comunicado (guardar)
    [*] --> publicado: crear_comunicado (publicar ahora)
    borrador --> borrador: actualizar_borrador
    borrador --> publicado: publicar_borrador
    borrador --> [*]: eliminar_borrador
    publicado --> reemplazado: crear_nueva_version
    publicado --> retirado: retirar_comunicado (motivo obligatorio)
    reemplazado --> [*]
    retirado --> [*]
    note right of publicado
        Código y SHA-256 fijos.
        No se edita ni se borra.
        Vigencia: vigente o vencido
        según fecha_vencimiento.
    end note
```

---

## 6. Atributos de calidad

| Atributo | Cómo se logra | Evidencia |
|---|---|---|
| Seguridad | RLS, RBAC desde la tabla `usuarios`, SHA-256 en el servidor, auditoría inmutable, CSP | [`SEGURIDAD.md`](SEGURIDAD.md), [`MODELO_DE_AMENAZAS.md`](MODELO_DE_AMENAZAS.md), 36/36 pruebas en Supabase real |
| Usabilidad y accesibilidad | Diseño *mobile-first*, seis estados con color, ícono y texto, foco visible | axe WCAG 2.1 AA sin violaciones; E2E en Pixel 7 |
| Rendimiento con pocos recursos | Carga diferida, paginación en el servidor, fuentes del sistema, sin animaciones pesadas | E2E en producción |
| Disponibilidad | CDN de Vercel, *rollback* inmediato, respaldo restaurable | Restauración 13/13 |
| Mantenibilidad | TypeScript estricto, migraciones versionadas, 159 pruebas automáticas | `npm test` |
| Costo | Planes gratuitos de Vercel y Supabase | Modelo B2G referencial de S/ 300 al mes por municipalidad (propuesta académica, **no implementada**) |
