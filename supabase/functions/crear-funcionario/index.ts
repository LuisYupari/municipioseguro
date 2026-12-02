// Edge Function: crear-funcionario
// Crea una cuenta de funcionario/administrador. Se ejecuta en el SERVIDOR de
// Supabase: la service_role key nunca llega al navegador.
//
// Flujo:
//  1. Valida el JWT del usuario que llama y que sea administrador ACTIVO.
//  2. Crea la cuenta en Supabase Auth con una contraseña temporal aleatoria.
//  3. Crea el perfil institucional (RPC solo ejecutable por service_role),
//     que además vuelve a validar al administrador y registra auditoría.
//  4. Si el paso 3 falla, elimina la cuenta creada (sin cuentas huérfanas).
import { createClient } from 'npm:@supabase/supabase-js@2';

// CORS restringido a los orígenes de la propia aplicación (defensa en profundidad:
// la autorización real la da el JWT del administrador). Se puede ampliar con el
// secreto ORIGENES_PERMITIDOS="https://a.com,https://b.com".
const ORIGENES_FIJOS = [
  'https://municipioseguro.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...(Deno.env.get('ORIGENES_PERMITIDOS') ?? '').split(',').map((o) => o.trim()).filter(Boolean),
];
// Despliegues de vista previa de Vercel del mismo proyecto y cuenta.
const PREVIEW_VERCEL = /^https:\/\/municipioseguro-[a-z0-9-]+-luisyupari\.vercel\.app$/;

function cabecerasCors(origen: string | null): Record<string, string> {
  const base = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
  if (origen && (ORIGENES_FIJOS.includes(origen) || PREVIEW_VERCEL.test(origen))) {
    return { ...base, 'Access-Control-Allow-Origin': origen };
  }
  return base; // Sin Allow-Origin: el navegador bloquea la respuesta para otros sitios.
}

// Contraseña temporal aleatoria (CSPRNG) con muestreo por rechazo para no introducir sesgo.
function contrasenaTemporal(): string {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const limite = 256 - (256 % alfabeto.length);
  let s = '';
  while (s.length < 16) {
    for (const b of crypto.getRandomValues(new Uint8Array(32))) {
      if (b < limite && s.length < 16) s += alfabeto[b % alfabeto.length];
    }
  }
  // Grupos legibles + un dígito y un símbolo garantizados.
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}-${s.slice(12)}7!`;
}

// Errores de la BD cuyo mensaje redactamos nosotros (seguros de mostrar).
const CODIGOS_PROPIOS = new Set(['22023', '42501', 'P0001', 'P0002']);

Deno.serve(async (req) => {
  const cors = cabecerasCors(req.headers.get('Origin'));
  const responder = (estado: number, cuerpo: Record<string, unknown>) =>
    new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return responder(405, { error: 'Método no permitido.' });

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const authHeader = req.headers.get('Authorization') ?? '';

  // 1. Identidad y rol del solicitante (con SU token, sujeto a RLS).
  const comoUsuario = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: perfil, error: errPerfil } = await comoUsuario.rpc('mi_perfil');
  if (errPerfil || !perfil) return responder(401, { error: 'Debes iniciar sesión.' });
  if (perfil.rol !== 'administrador' || perfil.estado !== 'activo') {
    return responder(403, { error: 'Solo un administrador activo puede crear cuentas.' });
  }

  // Validación de entradas.
  let cuerpo: { nombre?: unknown; correo?: unknown; rol?: unknown };
  try {
    cuerpo = await req.json();
  } catch {
    return responder(400, { error: 'Solicitud inválida.' });
  }
  const nombre = typeof cuerpo.nombre === 'string' ? cuerpo.nombre.trim() : '';
  const correo = typeof cuerpo.correo === 'string' ? cuerpo.correo.trim().toLowerCase() : '';
  const rol = cuerpo.rol === 'administrador' ? 'administrador' : cuerpo.rol === 'funcionario' ? 'funcionario' : '';
  if (nombre.length < 3 || nombre.length > 120) return responder(400, { error: 'El nombre debe tener entre 3 y 120 caracteres.' });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo) || correo.length > 254) return responder(400, { error: 'Correo inválido.' });
  if (!rol) return responder(400, { error: 'Rol inválido.' });

  // 2. Crear la cuenta (servidor, service_role).
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const contrasena = contrasenaTemporal();
  const { data: creado, error: errCrear } = await admin.auth.admin.createUser({
    email: correo,
    password: contrasena,
    email_confirm: true,
  });
  if (errCrear || !creado.user) {
    const duplicado = /already|registered|exists/i.test(errCrear?.message ?? '');
    return responder(400, { error: duplicado ? 'Ya existe una cuenta con ese correo.' : 'No se pudo crear la cuenta.' });
  }

  // 3. Perfil institucional + auditoría.
  const { error: errPerfilNuevo } = await admin.rpc('registrar_usuario_institucional', {
    p_id_auth: creado.user.id,
    p_nombre: nombre,
    p_correo: correo,
    p_nombre_rol: rol,
    p_id_administrador: perfil.id_usuario,
  });
  if (errPerfilNuevo) {
    // 4. Compensación: no dejar cuentas sin perfil.
    await admin.auth.admin.deleteUser(creado.user.id);
    const propio = CODIGOS_PROPIOS.has((errPerfilNuevo as { code?: string }).code ?? '');
    return responder(400, { error: propio ? errPerfilNuevo.message : 'No se pudo registrar el perfil institucional.' });
  }

  // La contraseña temporal se muestra UNA vez al administrador; no se almacena.
  return responder(200, { id_usuario: creado.user.id, correo, contrasena_temporal: contrasena });
});
