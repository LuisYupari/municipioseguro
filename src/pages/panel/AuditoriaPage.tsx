import { useState } from 'react';
import { Cargando, MensajeError } from '@/components/ui/Estado';
import { useAsync } from '@/hooks/useAsync';
import { formatearFechaHora } from '@/lib/formato';
import { listarAuditoria, listarUsuarios, type FiltrosAuditoria } from '@/services/panel';

const ACCIONES = [
  'COMUNICADO_PUBLICADO', 'COMUNICADO_NUEVA_VERSION', 'COMUNICADO_REEMPLAZADO', 'COMUNICADO_RETIRADO',
  'COMUNICADO_BORRADOR_CREADO', 'COMUNICADO_BORRADOR_ACTUALIZADO', 'COMUNICADO_BORRADOR_ELIMINADO',
  'USUARIO_CREADO', 'USUARIO_ROL_CAMBIADO', 'USUARIO_ACTIVADO', 'USUARIO_DESACTIVADO', 'USUARIO_ACTUALIZADO',
  'MUNICIPALIDAD_CREADA', 'MUNICIPALIDAD_ACTUALIZADA',
];

const describir = (d: Record<string, unknown>) =>
  ['titulo', 'codigo_verificacion', 'nombre', 'rol_anterior', 'rol_nuevo', 'estado_nuevo', 'motivo']
    .filter((k) => d[k] !== undefined && d[k] !== null)
    .map((k) => `${k.replace(/_/g, ' ')}: ${String(d[k])}`)
    .join(' · ');

export function AuditoriaPage() {
  const [f, setF] = useState<FiltrosAuditoria>({});
  const { datos, cargando, error } = useAsync(() => listarAuditoria(f), [JSON.stringify(f)]);
  const usuarios = useAsync(listarUsuarios, []);
  const campo = 'mt-1 w-full rounded-lg border border-pizarra/30 bg-white px-2 py-1.5 text-sm font-normal';
  const set = (k: keyof FiltrosAuditoria, v: string) => setF((p) => ({ ...p, [k]: v || undefined }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-marino">Registro de auditoría</h1>
        <p className="text-sm text-pizarra">Bitácora inmutable generada por la base de datos. Muestra los últimos 200 eventos que cumplen los filtros.</p>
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
      {cargando && <Cargando />}
      {error && <MensajeError>{error}</MensajeError>}
      {datos && datos.length === 0 && <p className="py-6 text-center text-sm text-pizarra">No hay registros con esos filtros.</p>}
      <ul className="divide-y divide-niebla overflow-hidden rounded-xl border border-niebla bg-white text-sm">
        {datos?.map((r) => (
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
    </div>
  );
}
