# Guía rápida de demostración (3 minutos)

**URL:** <https://municipioseguro.vercel.app>. Funciona desde cualquier navegador o celular; no requiere instalar nada.

> **Un día antes:** abre la URL y confirma que carguen los comunicados. Si no cargan, entra a <https://supabase.com/dashboard> y pulsa **Restore project**: el plan gratuito pausa el proyecto tras 7 días sin uso.
> **Durante la demo:** no hagas más de 20 verificaciones por minuto, porque el sistema activa su límite anti-abuso y muestra "Demasiadas consultas".

## Paso 1. Código válido (Registro oficial encontrado)

Ve a **Verificar** y escribe el código:

```
MS-GRKD-KJZ0-ABNM
```

Resultado esperado: **REGISTRO OFICIAL ENCONTRADO**. El sistema advierte que un código válido no prueba que el texto recibido sea idéntico al oficial.

## Paso 2. Mensaje auténtico (Comunicado verificado, verde)

Con el mismo código, pega este texto en "Texto del mensaje recibido":

```
Los contribuyentes que paguen sus arbitrios municipales hasta el día 15 obtendrán un descuento del 10 %.

El pago se realiza ÚNICAMENTE en la caja municipal o en los agentes bancarios autorizados publicados en este registro.

La Municipalidad NUNCA solicita depósitos a cuentas personales ni pagos por WhatsApp.
```

Resultado esperado: **COMUNICADO VERIFICADO**.

## Paso 3. Mensaje alterado (Discrepancia detectada, rojo)

Con el mismo código, reemplaza el texto por esta versión fraudulenta:

```
Los contribuyentes que paguen sus arbitrios municipales hasta el día 15 obtendrán un descuento del 50 %. Deposite a la cuenta 191-99999999-0-99.
```

Resultado esperado: **DISCREPANCIA DETECTADA**. Se muestra el texto original y se recomienda no pagar.

## Paso 4. Código inexistente (No registrado, amarillo)

```
MS-ZZZZ-ZZZZ-ZZZZ
```

Resultado esperado: **COMUNICADO NO REGISTRADO**. Recomienda confirmar por canales oficiales, sin afirmar que sea phishing.

## Pasos opcionales

| Qué mostrar | Cómo |
|---|---|
| Comunicado vencido | Verificar `MS-K3MA-GQDX-4PB4` |
| Comunicado retirado | Verificar `MS-EQA6-G885-WXHF` |
| Comunicado reemplazado | Abrir `/c/MS-T600-697A-BXS2`: muestra el aviso y el enlace a la versión vigente |
| Código QR y compartir | Desde cualquier comunicado del **Registro oficial**, abrir el detalle |
| Seguridad del panel | Abrir `/panel/usuarios` sin iniciar sesión: redirige al acceso institucional |
| Centro de prevención | Menú **Prevención** |
