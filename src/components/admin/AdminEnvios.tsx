/**
 * Envíos de los formularios públicos que todavía no están en la base oficial (plan de mejoras, A12).
 * El administrador aprueba cada envío (pasa a la base oficial y a los análisis), lo archiva
 * (queda guardado pero fuera del estudio, p. ej. registros de prueba) o lo elimina.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  cambiarEstadoEnvio,
  eliminarEnvio,
  ErrorApi,
  listarEnvios,
  type EnvioEmpleador,
  type EnvioTitulado,
  type EstadoRegistro
} from '../../utils/api';
import { EncabezadoPagina, Nota, Panel } from '../ui/Estructura';

type Tipo = 'titulados' | 'empleadores';

const fecha = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/La_Paz' }) : '—';

const ETIQUETA_ESTADO: Record<EstadoRegistro, string> = { oficial: 'Oficial', pendiente: 'Pendiente', archivado: 'Archivado' };

export function AdminEnvios() {
  const [datos, setDatos] = useState<{ titulados: EnvioTitulado[]; empleadores: EnvioEmpleador[] }>();
  const [aviso, setAviso] = useState<string>();
  const [ocupado, setOcupado] = useState<string>();

  const cargar = useCallback(async () => {
    try {
      setDatos(await listarEnvios());
    } catch (err) {
      setAviso(err instanceof ErrorApi ? err.message : 'No se pudieron cargar los envíos.');
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const accion = async (tipo: Tipo, id: number, que: EstadoRegistro | 'eliminar') => {
    setOcupado(`${tipo}-${id}`);
    setAviso(undefined);
    try {
      if (que === 'eliminar') await eliminarEnvio(tipo, id);
      else await cambiarEstadoEnvio(tipo, id, que);
      setAviso(
        que === 'eliminar'
          ? `Se eliminó el envío ${id}.`
          : que === 'oficial'
            ? `El envío ${id} pasó a la base oficial. Recargue la página para verlo en los análisis.`
            : `El envío ${id} quedó como ${ETIQUETA_ESTADO[que].toLowerCase()}.`
      );
      await cargar();
    } catch (err) {
      setAviso(err instanceof ErrorApi ? err.message : 'No se pudo completar la acción.');
    } finally {
      setOcupado(undefined);
    }
  };

  const botones = (tipo: Tipo, id: number, estado: EstadoRegistro) => (
    <div className="flex gap-2 justify-end">
      <button disabled={!!ocupado} onClick={() => void accion(tipo, id, 'oficial')} className="text-xs text-institucional hover:underline disabled:opacity-50">
        Aprobar
      </button>
      {estado !== 'archivado' && (
        <button disabled={!!ocupado} onClick={() => void accion(tipo, id, 'archivado')} className="text-xs text-slate-600 hover:underline disabled:opacity-50">
          Archivar
        </button>
      )}
      <button disabled={!!ocupado} onClick={() => void accion(tipo, id, 'eliminar')} className="text-xs text-resalte hover:underline disabled:opacity-50">
        Eliminar
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo="Envíos por revisar"
        descripcion="Respuestas de los formularios públicos que todavía no forman parte de la base oficial. Solo los envíos aprobados entran en los análisis."
      />
      {aviso && <Nota>{aviso}</Nota>}
      {!datos ? (
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Cargando envíos…
        </p>
      ) : (
        <>
          <Panel titulo={`Titulados (${datos.titulados.length})`}>
            <table className="w-full text-sm" data-testid="tabla-envios-titulados">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 text-left">
                  <th className="py-2 pr-2 font-medium">Id</th>
                  <th className="py-2 px-2 font-medium">Estado</th>
                  <th className="py-2 px-2 font-medium">Recibido</th>
                  <th className="py-2 px-2 font-medium">Consentimiento</th>
                  <th className="py-2 px-2 font-medium">Perfil</th>
                  <th className="py-2 pl-2" />
                </tr>
              </thead>
              <tbody>
                {datos.titulados.map((t) => (
                  <tr key={t.id} className="border-b border-slate-100">
                    <td className="py-2 pr-2 tabular-nums">{t.id}</td>
                    <td className="py-2 px-2">{ETIQUETA_ESTADO[t.estado]}</td>
                    <td className="py-2 px-2">{fecha(t.created_at)}</td>
                    <td className="py-2 px-2">{t.consentimiento_at ? fecha(t.consentimiento_at) : 'Sin registro (anterior al aviso)'}</td>
                    <td className="py-2 px-2 text-slate-700">
                      {t.edad} · {t.genero} · {t.situacion_laboral}
                      {t.anio_titulacion ? ` · titulado en ${t.anio_titulacion}` : ''}
                    </td>
                    <td className="py-2 pl-2">{botones('titulados', t.id, t.estado)}</td>
                  </tr>
                ))}
                {datos.titulados.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-3 text-slate-500">No hay envíos de titulados por revisar.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </Panel>
          <Panel titulo={`Empleadores (${datos.empleadores.length})`}>
            <table className="w-full text-sm" data-testid="tabla-envios-empleadores">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 text-left">
                  <th className="py-2 pr-2 font-medium">Id</th>
                  <th className="py-2 px-2 font-medium">Estado</th>
                  <th className="py-2 px-2 font-medium">Recibido</th>
                  <th className="py-2 px-2 font-medium">Consentimiento</th>
                  <th className="py-2 px-2 font-medium">Organización</th>
                  <th className="py-2 pl-2" />
                </tr>
              </thead>
              <tbody>
                {datos.empleadores.map((e) => (
                  <tr key={e.id} className="border-b border-slate-100">
                    <td className="py-2 pr-2 tabular-nums">{e.id}</td>
                    <td className="py-2 px-2">{ETIQUETA_ESTADO[e.estado]}</td>
                    <td className="py-2 px-2">{fecha(e.created_at)}</td>
                    <td className="py-2 px-2">{e.consentimiento_at ? fecha(e.consentimiento_at) : 'Sin registro (anterior al aviso)'}</td>
                    {/* Solo tipo, tamaño y rubro: el nombre de la organización no se muestra (A03) */}
                    <td className="py-2 px-2 text-slate-700">
                      {e.tipo} · {e.tamano}
                      {e.rubro ? ` · ${e.rubro}` : ''}
                    </td>
                    <td className="py-2 pl-2">{botones('empleadores', e.id, e.estado)}</td>
                  </tr>
                ))}
                {datos.empleadores.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-3 text-slate-500">No hay envíos de empleadores por revisar.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </Panel>
        </>
      )}
    </div>
  );
}
