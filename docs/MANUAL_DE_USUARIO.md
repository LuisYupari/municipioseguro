# Manual de usuario (ciudadano) — MunicipioSeguro

**Verifica antes de confiar.**

| Elemento | Estado |
|---|---|
| Funciones descritas en este manual | **Implementado** y publicado en <https://municipioseguro.vercel.app> |
| Capturas | Tomadas el 2026-12-02 en producción, simulando un celular Pixel 7 (`node scripts/capturas-portal.mjs`) |

> ⚠️ **Entorno de demostración académica.** La municipalidad («Nueva Esperanza») y sus comunicados son ficticios. MunicipioSeguro no es un servicio oficial de ninguna municipalidad real.

Este manual es para cualquier vecino o vecina. **No necesitas crear una cuenta, instalar nada ni dar tus datos.** Funciona en el navegador del celular o de la computadora.

El manual para el personal municipal está en [`MANUAL_ADMINISTRATIVO.md`](MANUAL_ADMINISTRATIVO.md).

---

## 1. ¿Para qué sirve?

Los estafadores envían mensajes por WhatsApp, SMS o redes sociales que **imitan a la municipalidad**: descuentos falsos, multas inventadas o pedidos de depósito a cuentas personales. Con MunicipioSeguro puedes comprobar, en menos de un minuto:

1. si el mensaje que recibiste **existe en el registro oficial**;
2. si **sigue vigente**;
3. si su texto es **idéntico** al publicado por la municipalidad o **fue modificado**.

Cada comunicado oficial tiene un **código de verificación** con este formato:

```
MS-XXXX-XXXX-XXXX
```

La municipalidad lo pone al final del mensaje, junto con un enlace a esta página. También aparece en el código QR de los afiches.

## 2. Partes del portal

En la parte superior verás el menú:

| Opción | Para qué sirve |
|---|---|
| **Inicio** | Verificador rápido, comunicados vigentes y recomendaciones de seguridad |
| **Verificar** | Verificador completo |
| **Registro oficial** | Lista de todos los comunicados publicados, con buscador y filtros |
| **Prevención** | Consejos para reconocer mensajes fraudulentos |
| **Acceso institucional** | Solo para el personal de la municipalidad. Los ciudadanos no lo necesitan |

En celular, si no ves todas las opciones, desliza el menú hacia la izquierda.

<img src="img/ciudadano/01-inicio.png" alt="Página de inicio en un celular" width="320">

---

## 3. Verificar un mensaje que recibiste

### 3.1 Si el mensaje trae un código (lo más común)

1. Abre <https://municipioseguro.vercel.app> y toca **Verificar**.
   - Si el mensaje trae el enlace `https://municipioseguro.vercel.app/c/MS-…`, también puedes tocarlo: te lleva directo a la página oficial del comunicado. Revisa antes que el enlace empiece **exactamente** con `https://municipioseguro.vercel.app/`.
2. Deja seleccionada la pestaña **Tengo un código**.
3. En **Código de verificación**, escribe el código. No importa si lo escribes en minúsculas, con espacios o si confundes la letra O con el cero.
4. **Recomendado:** en **Texto del mensaje recibido (opcional)**, pega el mensaje completo:
   - en WhatsApp, mantén presionado el mensaje y toca **Copiar**;
   - en el verificador, mantén presionado el recuadro y toca **Pegar**.
   Puedes pegarlo con el código y el enlace del final: el sistema los reconoce.
5. Toca **Verificar comunicado**.

<img src="img/ciudadano/02-verificar.png" alt="Verificador con la pestaña Tengo un código" width="320">

> 🔒 **Tu privacidad:** el texto que pegas solo se usa para compararlo en ese momento. **No se guarda.** El sistema tampoco abre los enlaces que contenga el mensaje.

### 3.2 Si el mensaje no trae código

1. En **Verificar**, toca la pestaña **Solo tengo el texto**.
2. Pega el mensaje completo.
3. Toca **Buscar en el registro**.

Si el texto contiene un código, el sistema lo detecta y verifica con él. Si no, busca un comunicado con **exactamente** el mismo texto. Si no lo encuentra, no significa necesariamente que sea falso: puede haber cambiado una letra. Revisa el **Registro oficial** (sección 4) o consulta a la municipalidad.

---

## 4. Qué significa cada resultado

| Resultado | Color | Qué significa | Qué hacer |
|---|---|---|---|
| **COMUNICADO VERIFICADO** | Verde | El código existe, está vigente y el texto es **idéntico** al oficial | Puedes confiar en el contenido |
| **REGISTRO OFICIAL ENCONTRADO** | Azul | El código existe y está vigente, pero no pegaste el texto | Compara tú mismo el mensaje con el texto oficial que se muestra, o vuelve a verificar pegando el texto. **Un código válido no prueba que el texto sea idéntico**: un estafador puede copiar un código real |
| **DISCREPANCIA DETECTADA** | Rojo | El código existe, pero el texto que recibiste es **diferente** al oficial | **No pagues ni entregues datos.** Lee el texto oficial que aparece debajo |
| **COMUNICADO NO REGISTRADO** | Amarillo | No hay un comunicado público con ese código | No significa que sea una estafa, pero **no actúes** hasta confirmarlo por un canal oficial (teléfono o local de la municipalidad) |
| **COMUNICADO NO VIGENTE** | Morado | El comunicado existió, pero venció, fue retirado o fue reemplazado por una versión nueva | No actúes según ese mensaje. Si fue reemplazado, abre la versión vigente |
| **ERROR DE VERIFICACIÓN** | Gris | No hubo conexión con el registro | **No dice nada** sobre el mensaje. Revisa tu internet y vuelve a intentarlo |

Ejemplos reales del portal:

| Registro encontrado (sin texto) | Verificado (texto idéntico) |
|---|---|
| <img src="img/ciudadano/03-registro-encontrado.png" alt="Resultado: registro oficial encontrado" width="300"> | <img src="img/ciudadano/04-verificado.png" alt="Resultado: comunicado verificado" width="300"> |

| Discrepancia (texto alterado) | No registrado | No vigente (vencido) |
|---|---|---|
| <img src="img/ciudadano/05-discrepancia.png" alt="Resultado: discrepancia detectada, con el texto oficial" width="240"> | <img src="img/ciudadano/06-no-registrado.png" alt="Resultado: comunicado no registrado" width="240"> | <img src="img/ciudadano/07-no-vigente.png" alt="Resultado: comunicado no vigente" width="240"> |

En la discrepancia, el mensaje falso decía «descuento del **50 %**» y pedía depositar en una cuenta; el oficial dice «descuento del **10 %**» y que **nunca** se piden depósitos a cuentas personales.

**¿Qué es el «Detalle técnico (SHA-256)»?** Es una huella del texto: si cambia una sola letra, la huella cambia por completo. Así el sistema detecta cualquier modificación. No necesitas entenderla para usar el verificador.

### 4.1 Mensaje «Demasiadas consultas»

Para impedir abusos, cada conexión puede hacer hasta **20 verificaciones por minuto**. Si ves este mensaje, espera un minuto y vuelve a intentarlo.

---

## 5. Consultar el registro oficial

1. Toca **Registro oficial**.
2. Escribe en el buscador una palabra del título, el código o una palabra clave, y toca **Buscar** (en celular es el botón de la lupa).
3. Usa los filtros para ver solo una **municipalidad**, una **categoría** (salud, tributos, vías, etc.), los **vigentes** o los **no vigentes**, o un rango de **fechas**.
4. Toca un comunicado para abrir su página oficial.

<img src="img/ciudadano/08-registro.png" alt="Registro oficial con buscador y filtros" width="320">

## 6. Página oficial de un comunicado y compartir

Cada comunicado tiene una dirección permanente: `https://municipioseguro.vercel.app/c/<código>`. Allí verás el texto oficial, la municipalidad, las fechas, la categoría, el estado y un código QR.

- **Copiar enlace oficial:** copia la dirección para pegarla en un chat.
- **Compartir:** abre el menú de compartir del celular (WhatsApp, Telegram, etc.).
- **Código QR:** al escanearlo con la cámara se abre esta misma página.

Si el comunicado fue **reemplazado**, la página lo avisa y muestra un enlace a la **versión vigente**:

<img src="img/ciudadano/09-reemplazado.png" alt="Comunicado reemplazado con enlace a la versión vigente" width="320">

## 7. Centro de prevención

En **Prevención** encontrarás consejos sobre seis temas: mensajes fraudulentos, enlaces sospechosos, suplantación de identidad institucional, solicitudes falsas de pagos, solicitudes de datos personales y verificación mediante canales oficiales.

<img src="img/ciudadano/10-prevencion.png" alt="Centro de prevención del phishing" width="320">

### Reglas de oro

1. La municipalidad **nunca** pide depósitos a cuentas personales ni pagos por WhatsApp.
2. **Verifica antes de pagar**, aunque el mensaje parezca urgente.
3. Desconfía de los enlaces acortados o con nombres parecidos al oficial.
4. **Nunca** compartas contraseñas, claves de tarjetas ni códigos que te lleguen por SMS.
5. Ante la duda, llama a la municipalidad o acércate a su local.

---

## 8. Preguntas frecuentes

**¿Tengo que registrarme?** No. El portal ciudadano no tiene cuentas.

**¿Guardan el mensaje que pego?** No. Se compara en el momento y se descarta. Tampoco se guarda tu dirección IP: para el control de abuso se usa una huella irreversible que se borra a las 2 horas.

**Me salió «No registrado». ¿Es una estafa?** No necesariamente. Puede ser un comunicado que la municipalidad no registró o un código mal escrito. Por eso el sistema no lo califica de fraude: confírmalo por un canal oficial antes de actuar.

**Me salió «Verificado». ¿Puedo confiar al 100 %?** Significa que el texto es idéntico al publicado por un funcionario autorizado en el registro oficial. Aun así, sigue las reglas de oro: los pagos se hacen solo por los canales que indique el propio comunicado.

**¿Funciona en cualquier celular?** Sí, en cualquier navegador moderno. La página es liviana y se adapta a pantallas pequeñas.
