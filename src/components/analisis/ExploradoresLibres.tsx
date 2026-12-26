import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { Titulado } from '../../types';
import {
  construirTablasPorCapa,
  construirTablaVariables,
  frecuenciasVariable,
  VARIABLES_TITULADOS
} from '../../utils/analisis';
import { chiPorCapas, NOMBRE_METODO, pruebaIndependencia } from '../../utils/estadistica';
import { exportarTablaXlsx } from '../../utils/exportador';
import { num, pct } from '../../utils/formato';
import { BarrasHorizontales } from '../graficos/BarrasHorizontales';
import { MapaCalor } from '../graficos/MapaCalor';
import { Nota, Panel, Seccion, Selector } from '../ui/Estructura';

const ALFA = 0.05;
const CATEGORICAS_TITULADOS = VARIABLES_TITULADOS.filter((v) => !v.multiple);

const pTexto = (p: number | null | undefined) => (p === null || p === undefined ? '—' : p < 0.0001 ? '< 0.0001' : p.toFixed(4));

function ListaDesplegable({
  id,
  etiqueta,
  valor,
  onCambiar,
  opciones
}: {
  id: string;
  etiqueta: string;
  valor: string;
  onCambiar: (v: string) => void;
  opciones: Array<{ valor: string; texto: string }>;
}) {
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <label htmlFor={id} className="text-xs font-medium text-slate-600">
        {etiqueta}
      </label>
      <select
        id={id}
        value={valor}
        onChange={(e) => onCambiar(e.target.value)}
        className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-sm bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-institucional"
      >
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Explorador libre de frecuencias (simple o selección múltiple) con exportación a Excel. */
export function ExploradorFrecuenciasPanel({ titulados }: { titulados: Titulado[] }) {
  const [varId, setVarId] = useState<string>(VARIABLES_TITULADOS[0].id);
  const variable = VARIABLES_TITULADOS.find((v) => v.id === varId) ?? VARIABLES_TITULADOS[0];

  const res = useMemo(() => frecuenciasVariable(titulados, variable), [titulados, variable]);

  let acumulada = 0;
  const filas = res.tabla.filas.map((f) => {
    acumulada += f.porcentaje;
    return { ...f, acumulada };
  });

  const exportar = () =>
    void exportarTablaXlsx(`frecuencias-${variable.id}`, variable.nombre, [
      [variable.nombre, `n = ${res.respondieron} respondieron`],
      ['Categoría', 'Absoluta', 'Relativa (%)', ...(res.multiple ? [] : ['Acumulada (%)'])],
      ...filas.map((f) => [f.categoria, f.n, Number(f.porcentaje.toFixed(1)), ...(res.multiple ? [] : [Number(f.acumulada.toFixed(1))])]),
      ['Total', res.multiple ? res.totalMarcas : res.respondieron, res.multiple ? `${num(res.promedioPorPersona, 2)} marcas/persona` : 100]
    ]);

  return (
    <Seccion
      titulo="Explorador libre de frecuencias"
      descripcion="Distribuciones de frecuencia de cualquier pregunta. En preguntas de selección múltiple los porcentajes se calculan sobre quienes respondieron (pueden sumar más de 100 %)."
    >
      <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
        <div className="w-full sm:w-80">
          <ListaDesplegable
            id="frecuencias-variable"
            etiqueta="Variable"
            valor={variable.id}
            onCambiar={setVarId}
            opciones={VARIABLES_TITULADOS.map((v) => ({ valor: v.id, texto: v.nombre }))}
          />
        </div>
        <button
          type="button"
          onClick={exportar}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Exportar Excel
        </button>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel
          titulo={variable.nombre}
          interpretacion={
            res.multiple
              ? `n = ${res.respondieron} personas respondieron (${res.totalMarcas} marcas; promedio ${num(res.promedioPorPersona, 2)} por persona).`
              : `n = ${res.respondieron} respuestas válidas${res.sinRespuesta > 0 ? ` · ${res.sinRespuesta} sin respuesta o fuera de rama` : ''}.`
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="py-2 pr-3 text-left font-medium">Categoría</th>
                  <th className="py-2 px-2 text-right font-medium">Absoluta</th>
                  <th className="py-2 px-2 text-right font-medium">Relativa</th>
                  {!res.multiple && <th className="py-2 pl-2 text-right font-medium">Acumulada</th>}
                </tr>
              </thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.categoria} className="border-b border-slate-100 last:border-0">
                    <td className="py-1.5 pr-3 text-slate-800">{f.categoria}</td>
                    <td className="py-1.5 px-2 text-right font-medium">{f.n}</td>
                    <td className="py-1.5 px-2 text-right">{pct(f.porcentaje)}</td>
                    {!res.multiple && <td className="py-1.5 pl-2 text-right text-slate-500">{pct(f.acumulada)}</td>}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 font-medium text-slate-700">
                  <td className="py-2 pr-3">Total</td>
                  <td className="py-2 px-2 text-right">{res.multiple ? res.totalMarcas : res.respondieron}</td>
                  <td className="py-2 px-2 text-right">{res.multiple ? `${num(res.promedioPorPersona, 2)} / pers.` : pct(100)}</td>
                  {!res.multiple && <td />}
                </tr>
              </tfoot>
            </table>
          </div>
        </Panel>

        <Panel titulo="Distribución gráfica">
          <BarrasHorizontales
            datos={filas.map((f) => ({ categoria: f.categoria, n: f.n, porcentaje: f.porcentaje }))}
            anchoEtiquetas={190}
          />
        </Panel>
      </div>
    </Seccion>
  );
}

/** Explorador libre de 2 variables y prueba estratificada por una 3.ª variable de control. */
export function ExploradorCrucesPanel({ titulados }: { titulados: Titulado[] }) {
  const [codFila, setCodFila] = useState<string>('nivel_2');
  const [codCol, setCodCol] = useState<string>('financiamiento_2');
  const [codControl, setCodControl] = useState<string>('');
  const [modo, setModo] = useState<'frecuencias' | 'porcentaje'>('frecuencias');

  const vf = CATEGORICAS_TITULADOS.find((v) => v.id === codFila) ?? CATEGORICAS_TITULADOS[0];
  const vc = CATEGORICAS_TITULADOS.find((v) => v.id === codCol) ?? CATEGORICAS_TITULADOS[1];
  const vz = CATEGORICAS_TITULADOS.find((v) => v.id === codControl && v.id !== vf.id && v.id !== vc.id);

  const distintas = vf.id !== vc.id;
  const tabla = useMemo(() => construirTablaVariables(titulados, vf, vc), [titulados, vf, vc]);
  const prueba = useMemo(() => (distintas ? pruebaIndependencia(tabla, ALFA) : null), [distintas, tabla]);
  const capas = useMemo(
    () => (distintas && vz ? construirTablasPorCapa(titulados, vf, vc, vz) : []),
    [distintas, vz, titulados, vf, vc]
  );
  const estratos = useMemo(() => (capas.length > 0 ? chiPorCapas(capas.map((c) => c.tabla), ALFA) : null), [capas]);

  const exportar = () => {
    const hojas: Array<Array<string | number>> = [
      [`Cruce: ${vf.nombre} × ${vc.nombre}`, modo === 'frecuencias' ? 'Frecuencias' : '% por fila'],
      ['', ...tabla.columnas, 'Total'],
      ...tabla.filas.map((f, i) => [
        f,
        ...tabla.columnas.map((_, j) =>
          modo === 'frecuencias'
            ? tabla.observadas[i][j]
            : Number((tabla.totalesFila[i] > 0 ? (100 * tabla.observadas[i][j]) / tabla.totalesFila[i] : 0).toFixed(1))
        ),
        tabla.totalesFila[i]
      ]),
      ['Total', ...tabla.totalesColumna, tabla.total]
    ];
    if (prueba) {
      hojas.push(
        [],
        ['Método oficial', NOMBRE_METODO[prueba.metodoOficial]],
        ['χ² sin corrección', Number(prueba.sinCorreccion.estadistico.toFixed(4))],
        ['p-valor oficial', Number(prueba.pValorOficial.toFixed(6))],
        ['V de Cramér', Number(prueba.vCramer.toFixed(4))]
      );
    }
    if (vz && estratos) {
      hojas.push(
        [],
        [`Prueba por capas (control: ${vz.nombre})`],
        ['χ² acumulado', Number(estratos.chi2.toFixed(4))],
        ['gl acumulados', estratos.gl],
        ['p-valor global', estratos.pValor === null ? '' : Number(estratos.pValor.toFixed(6))],
        ['Capas significativas', `${estratos.significativas} de ${estratos.calculadas}`]
      );
    }
    void exportarTablaXlsx(`cruce-${vf.id}-${vc.id}${vz ? `-por-${vz.id}` : ''}`, 'Cruce libre', hojas);
  };

  return (
    <Seccion
      titulo="Explorador libre de cruces y variable de control"
      descripcion="Cruce cualquier par de variables categóricas (incluidas agrupaciones para cumplir la regla de Cochran) y opcionalmente estratifique por una tercera variable de control."
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <Selector
          etiqueta="Modo"
          valor={modo}
          onCambiar={(v) => setModo(v as 'frecuencias' | 'porcentaje')}
          opciones={[
            { valor: 'frecuencias', texto: 'Frecuencias' },
            { valor: 'porcentaje', texto: '% por fila' }
          ]}
        />
        <button
          type="button"
          onClick={exportar}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Exportar Excel
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-white border border-slate-200 rounded-md p-4">
        <ListaDesplegable
          id="cruce-filas"
          etiqueta="Variable en filas"
          valor={vf.id}
          onCambiar={setCodFila}
          opciones={CATEGORICAS_TITULADOS.map((v) => ({ valor: v.id, texto: v.nombre }))}
        />
        <ListaDesplegable
          id="cruce-columnas"
          etiqueta="Variable en columnas"
          valor={vc.id}
          onCambiar={setCodCol}
          opciones={CATEGORICAS_TITULADOS.map((v) => ({ valor: v.id, texto: v.nombre }))}
        />
        <ListaDesplegable
          id="cruce-control"
          etiqueta="Variable de control (3.ª)"
          valor={vz?.id ?? ''}
          onCambiar={setCodControl}
          opciones={[{ valor: '', texto: 'Ninguna (cruce de 2 variables)' }, ...CATEGORICAS_TITULADOS.map((v) => ({ valor: v.id, texto: v.nombre }))]}
        />
      </div>

      {!distintas ? (
        <Nota>Elija dos variables distintas para construir la tabla cruzada.</Nota>
      ) : tabla.total === 0 ? (
        <Nota>Sin respuestas en común entre ambas variables (pertenecen a ramas distintas de la encuesta).</Nota>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            <Panel className="lg:col-span-3" titulo={`${vf.nombre} × ${vc.nombre}`} fuente={`n = ${tabla.total} registros`}>
              <MapaCalor tabla={tabla} etiquetaFilas={vf.nombre} />
            </Panel>

            <Panel className="lg:col-span-2" titulo="Prueba de independencia">
              {!prueba ? (
                <p className="text-sm text-slate-600">Se requieren al menos dos filas y dos columnas con datos para calcular la prueba.</p>
              ) : (
                <div className="space-y-2 text-sm">
                  <p>
                    <strong>Método oficial:</strong> {NOMBRE_METODO[prueba.metodoOficial]}
                  </p>
                  <p className="tabular-nums">
                    <strong>χ² sin corrección:</strong> {num(prueba.sinCorreccion.estadistico, 3)} (gl = {prueba.sinCorreccion.gl})
                  </p>
                  <p className="tabular-nums">
                    <strong>p-valor oficial:</strong> {pTexto(prueba.pValorOficial)} · <strong>V de Cramér:</strong> {num(prueba.vCramer, 3)}
                  </p>
                  <p className="text-slate-700">
                    {prueba.rechazaH0
                      ? 'Se rechaza H₀ (p < 0,05): existe asociación estadísticamente significativa.'
                      : 'No se rechaza H₀ (p ≥ 0,05): no hay evidencia suficiente de asociación.'}
                  </p>
                  {!prueba.aproximacionAdecuada && (
                    <Nota tono="resalte">Más del 20 % de celdas tienen frecuencia esperada menor a 5; use una variable agrupada si está disponible.</Nota>
                  )}
                </div>
              )}
            </Panel>
          </div>

          {vz && estratos && (
            <Panel
              titulo={`Análisis estratificado por ${vz.nombre}`}
              interpretacion={`χ² acumulado = ${num(estratos.chi2, 2)} (gl = ${estratos.gl}), p = ${pTexto(estratos.pValor)}. Capas significativas: ${estratos.significativas} de ${estratos.calculadas}.`}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-sm tabular-nums">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600">
                      <th className="py-2 pr-3 text-left font-medium">Capa ({vz.nombre})</th>
                      <th className="py-2 px-2 text-right font-medium">n</th>
                      <th className="py-2 px-2 text-left font-medium">Método</th>
                      <th className="py-2 px-2 text-right font-medium">p-valor</th>
                      <th className="py-2 pl-2 text-right font-medium">V de Cramér</th>
                    </tr>
                  </thead>
                  <tbody>
                    {capas.map((c, idx) => {
                      const p = estratos.capas[idx];
                      return (
                        <tr key={c.capa} className="border-b border-slate-100 last:border-0">
                          <td className="py-2 pr-3 text-slate-900">{c.capa}</td>
                          <td className="py-2 px-2 text-right">{c.tabla.total}</td>
                          <td className="py-2 px-2">{p ? NOMBRE_METODO[p.metodoOficial] : 'Insuficiente'}</td>
                          <td className="py-2 px-2 text-right font-medium">{p ? pTexto(p.pValorOficial) : '—'}</td>
                          <td className="py-2 pl-2 text-right">{p ? num(p.vCramer, 3) : '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </div>
      )}
    </Seccion>
  );
}
