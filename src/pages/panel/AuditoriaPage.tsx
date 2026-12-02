import { useState } from 'react';
import { Cargando, MensajeError } from '@/components/ui/Estado';
import { useAsync } from '@/hooks/useAsync';
import { usePaginado } from '@/hooks/usePaginado';
import { formatearFechaHora } from '@/lib/formato';
import { listarAuditoria, listarUsuarios, type FiltrosAuditoria } from '@/services/panel';

const ACCIONES = [
  'COMUNICADO_PUBLICADO', 'COMUNICADO_NUEVA_VERSION', 'COMUNICADO_REEMPLAZADO', 'COMUNICADO_RETIRADO',
  'COMUNICADO_BORRADOR_CREADO', 'COMUNICADO_BORRADOR_ACTUALIZADO', 'COMUNICADO_BORRADOR_ELIMINADO',
  'USUARIO_CREADO', 'USUARIO_ROL_CAMBIADO', 'USUARIO_ACTIVADO', 'USUARIO_DESACTIVADO', 'USUARIO_ACTUALIZADO',
  'MUNICIPALIDAD_CREADA', 'MUNICIPALIDAD_ACTUALIZADA',
];

/** Nombres legibles de los campos que la base de datos guarda en `detalles`. */
const CAMPOS_DETALLE: [clave: string, etiqueta: string][] = [
  ['titulo', 'Título'],
  ['codigo_verificacion', 'Código de verificación'],
  ['nombre', 'Nombre'],
  ['rol_anterior', 'Rol anterior'],
  ['rol_nuevo', 'Rol nuevo'],
  ['estado_nuevo', 'Estado nuevo'],
  ['motivo', 'Motivo'],
];

const describir = (d: Record<string, unknown>) =>
  CAMPOS_DETALLE
    .filter(([k]) => d[k] !== undefined && d[k] !== null)
    .map(([k, etiqueta]) => `${etiqueta}: ${String(d[k])}`)
    .join(' · ');

export function AuditoriaPage() {
  const [f, setF] = useState<FiltrosAuditoria>({});
  const lista = usePaginado((p) => listarAuditoria(f, p), JSON.stringify(f));
  const usuarios = useAsync(listarUsuarios, []);
  const campo = 'mt-1 w-full rounded-lg border border-pizarra/30 bg-white px-2 py-1.5 text-sm font-normal';
  const set = (k: keyof FiltrosAuditoria, v: string) => setF((p) => ({ ...p, [k]: v || undefined }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-marino">Registro de auditoría</h1>
        <p className="text-sm text-pizarra">Bitácora inmutable generada por la base de datos. Nadie puede modificarla ni eliminarla.</p>
      </div>
      <div className="grid gap-3 rounded-xl border border-niebla bg-white p-3 sm:grid-cols-4">
        <label className="text-xs font-semibold text-pizarra">Usuario
          <select className={campo} value={f.idUsuario ?? ''} onChange={(e) => set('idUsuario', e.target.value)}>
            <option value="">Todos</option>
            {usuarios.datos?.map((u) => <option key={u.id_usuario} value={u.id_usuario}>{u.nombre}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-pizarra">Acción
          <select className={campo} value={f.accion ?? ''} onChange={(e) => set('accion', e.target.value)}>
            <option value="">Todas</option>
            {ACCIONES.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-pizarra">Desde<input type="date" className={campo} value={f.desde ?? ''} onChange={(e) => set('desde', e.target.value)} /></label>
        <label className="text-xs font-semibold text-pizarra">Hasta<input type="date" className={campo} value={f.hasta ?? ''} onChange={(e) => set('hasta', e.target.value)} /></label>
      </div>

      {lista.error && <MensajeError>{lista.error}</MensajeError>}
      {!lista.cargando && !lista.error && (
        <p className="text-xs text-pizarra" aria-live="polite">
          {lista.total === 0 ? 'No hay registros con esos filtros.' : `Mostrando ${lista.items.length} de ${lista.total} eventos.`}
        </p>
      )}

      {lista.items.length > 0 && (
        <ul className="divide-y divide-niebla overflow-hidden rounded-xl border border-niebla bg-white text-sm">
          {lista.items.map((r) => (
            <li key={r.id_auditoria} className="p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded bg-niebla px-2 py-0.5 font-mono text-xs font-semibold text-marino">{r.accion}</span>
                <span className="text-xs text-pizarra">{formatearFechaHora(r.fecha)}</span>
              </div>
              <p className="mt-1 text-xs text-pizarra">Actor: <strong className="text-tinta">{r.actor?.nombre ?? 'Sistema'}</strong></p>
              <p className="mt-1 break-words text-xs text-tinta">{describir(r.detalles)}</p>
            </li>
          ))}
        </ul>
      )}

      {lista.cargando && <Cargando />}
      {!lista.cargando && lista.hayMas && (
        <button onClick={lista.cargarMas} className="mx-auto block rounded-lg border border-marino bg-white px-4 py-2 text-sm font-semibold text-marino hover:bg-niebla">
          Cargar más eventos
        </button>
      )}
    </div>
  );
}
