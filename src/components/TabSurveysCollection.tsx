import React, { useState } from 'react';
import { Titulado, Empleador, ItemEmpleador } from '../types';
import { importarArchivo, NOMBRE_BASE_REAL, type ProblemaImportacion } from '../utils/importador';
import { ExploradorDatos } from './ExploradorDatos';
import {
  FileSpreadsheet,
  Upload,
  CheckCircle,
  RotateCcw,
  Database,
  AlertCircle,
  AlertTriangle
} from 'lucide-react';

interface TabSurveysCollectionProps {
  titulados: Titulado[];
  empleadores: Empleador[];
  itemsCount: number;
  problemasBase: ProblemaImportacion[];
  onSetTitulados: (titulados: Titulado[]) => void;
  onSetEmpleadores: (empleadores: Empleador[]) => void;
  onSetItems: (items: ItemEmpleador[]) => void;
  onResetToOfficial: () => void;
  onNavigate: (tab: string) => void;
}

/** Máximo de problemas listados en pantalla (el total siempre se informa). */
const MAX_PROBLEMAS_VISIBLES = 50;

export const TabSurveysCollection: React.FC<TabSurveysCollectionProps> = ({
  titulados,
  empleadores,
  itemsCount,
  problemasBase,
  onSetTitulados,
  onSetEmpleadores,
  onSetItems,
  onResetToOfficial,
  onNavigate
}) => {
  const [subTab, setSubTab] = useState<'explorador' | 'importar'>('importar');

  // Estado de la última importación
  const [importNotice, setImportNotice] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [problemasImportacion, setProblemasImportacion] = useState<ProblemaImportacion[]>([]);
  const [fuenteActiva, setFuenteActiva] = useState<string>(NOMBRE_BASE_REAL);

  const problemasVisibles = fuenteActiva === NOMBRE_BASE_REAL ? problemasBase : problemasImportacion;

  // Importación de un archivo .xlsx (libro con hojas Titulados / Empleadores) o .csv (una hoja)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    try {
      const resultado = await importarArchivo(await file.arrayBuffer(), file.name);
      const partes: string[] = [];
      if (resultado.titulados) {
        onSetTitulados(resultado.titulados);
        partes.push(`${resultado.titulados.length} titulados`);
      }
      if (resultado.empleadores) {
        onSetEmpleadores(resultado.empleadores);
        partes.push(`${resultado.empleadores.length} empleadores`);
      }
      if (resultado.items && resultado.items.length > 0) {
        onSetItems(resultado.items);
        partes.push(`${resultado.items.length} afirmaciones`);
      }
      setProblemasImportacion(resultado.problemas);

      const errores = resultado.problemas.filter((p) => p.severidad === 'error').length;
      const advertencias = resultado.problemas.length - errores;
      if (partes.length === 0) {
        setImportNotice({ message: `No se importó ningún registro de "${file.name}". Revise el detalle de problemas.`, type: 'error' });
      } else {
        setFuenteActiva(file.name);
        setImportNotice({
          message: `Se reemplazaron ${partes.join(', ')} con el archivo "${file.name}". ${errores} filas descartadas por error, ${advertencias} advertencias.`,
          type: 'success'
        });
      }
    } catch (err) {
      setProblemasImportacion([]);
      setImportNotice({
        message: `No se pudo leer "${file.name}": ${err instanceof Error ? err.message : String(err)}`,
        type: 'error'
      });
    }
  };

  const handleReset = () => {
    setFuenteActiva(NOMBRE_BASE_REAL);
    setProblemasImportacion([]);
    setImportNotice(null);
    onResetToOfficial();
  };

  const botonSubTab = (id: typeof subTab, contenido: React.ReactNode) => (
    <button
      onClick={() => setSubTab(id)}
      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap flex items-center gap-1.5 ${
        subTab === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
      }`}
    >
      {contenido}
    </button>
  );

  return (
    <div className="space-y-8">
      {/* Sub-navegación contextual */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Base de Datos e Importación
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Importa la base de encuestas en Excel (.xlsx) o CSV y explora los registros cargados
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0 overflow-x-auto py-1">
          {botonSubTab('importar', <><Upload className="w-3.5 h-3.5" /><span>Cargar Archivos</span></>)}
          {botonSubTab('explorador', <>Explorador ({titulados.length} tit / {empleadores.length} emp)</>)}
        </div>
      </div>

      {/* NOTIFICACIÓN DE ESTADO DE IMPORTACIÓN */}
      {importNotice && (
        <div className={`p-4 rounded-xl text-xs font-medium border flex items-center justify-between gap-3 ${
          importNotice.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-950' : 'bg-rose-50 border-rose-200 text-rose-950'
        }`}>
          <div className="flex items-center gap-2">
            {importNotice.type === 'success' ? <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" /> : <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />}
            <span>{importNotice.message}</span>
          </div>
          <button onClick={() => setImportNotice(null)} className="text-slate-500 hover:text-slate-800 text-xs">✕</button>
        </div>
      )}

      {/* SUBTAB IMPORTAR ARCHIVOS */}
      {subTab === 'importar' && (
        <div className="space-y-6">
          {/* Base activa */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Database className="w-4 h-4 text-sky-800" />
                <h3 className="text-sm font-bold text-slate-900">Base de Datos Activa</h3>
              </div>
              <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
                Fuente: <code className="text-slate-800 font-mono text-[11px] bg-slate-100 px-1 py-0.5 rounded">{fuenteActiva}</code>
                {' '}· {titulados.length} titulados · {empleadores.length} empleadores · {itemsCount} afirmaciones de empleadores
              </p>
            </div>

            <button
              onClick={handleReset}
              title={`Volver a cargar ${NOMBRE_BASE_REAL}`}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Recargar Base Real</span>
            </button>
          </div>

          {/* Carga de archivo del usuario */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-sky-800" />
              <h4 className="text-sm font-bold text-slate-900">Importar Archivo (.xlsx o .csv)</h4>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              <strong>Excel:</strong> libro con hojas <code className="text-[11px]">Titulados</code>, <code className="text-[11px]">Empleadores</code> y/o{' '}
              <code className="text-[11px]">Items_empleadores</code>, con las mismas columnas que la base real.{' '}
              <strong>CSV:</strong> una sola hoja (titulados o empleadores), separada por punto y coma o coma.
              Los datos importados reemplazan a los actuales.
            </p>

            <div className="border-2 border-dashed border-slate-200 rounded-lg p-5 text-center bg-slate-50/60 hover:bg-slate-50 transition-colors">
              <Upload className="w-6 h-6 text-slate-400 mx-auto mb-2" />
              <label className="text-xs font-semibold text-sky-900 hover:underline cursor-pointer block">
                Seleccionar archivo
                <input
                  type="file"
                  accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                  className="hidden"
                  onChange={(e) => void handleFileUpload(e)}
                />
              </label>
              <span className="text-[11px] text-slate-400 block mt-1">Los valores que no correspondan al catálogo se informan y quedan sin respuesta</span>
            </div>
          </div>

          {/* Informe de problemas de la fuente activa */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              {problemasVisibles.length === 0 ? (
                <CheckCircle className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600" />
              )}
              <h4 className="text-sm font-bold text-slate-900">
                Validación de la fuente activa: {problemasVisibles.length === 0 ? 'sin problemas' : `${problemasVisibles.length} problemas`}
              </h4>
            </div>

            {problemasVisibles.length > 0 && (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="p-2">Hoja</th>
                      <th className="p-2 text-right">Fila</th>
                      <th className="p-2">Columna</th>
                      <th className="p-2">Valor</th>
                      <th className="p-2">Problema</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {problemasVisibles.slice(0, MAX_PROBLEMAS_VISIBLES).map((p, i) => (
                      <tr key={i} className={p.severidad === 'error' ? 'bg-rose-50/50' : ''}>
                        <td className="p-2">{p.hoja}</td>
                        <td className="p-2 text-right font-mono">{p.fila}</td>
                        <td className="p-2 font-mono">{p.columna ?? '—'}</td>
                        <td className="p-2 font-mono truncate max-w-xs">{p.valor ?? '—'}</td>
                        <td className="p-2">{p.mensaje}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {problemasVisibles.length > MAX_PROBLEMAS_VISIBLES && (
                  <div className="p-2 text-[11px] text-slate-500 text-right border-t border-slate-100">
                    Mostrando {MAX_PROBLEMAS_VISIBLES} de {problemasVisibles.length} problemas
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* EXPLORADOR DE DATOS */}
      {subTab === 'explorador' && <ExploradorDatos titulados={titulados} empleadores={empleadores} onNavigate={onNavigate} />}
    </div>
  );
};
