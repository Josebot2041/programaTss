import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Download } from 'lucide-react';
import { Titulado } from '../../types';
import { resumenCompleto, tablaFrecuenciasIntervalos } from '../../utils/estadistica';
import { exportarTablaXlsx } from '../../utils/exportador';
import { num, pct } from '../../utils/formato';
import { Panel, Seccion, Selector } from '../ui/Estructura';

type VariableCuantitativa = 'anios_vida_profesional' | 'anios_desempleado';

const CONFIG: Record<VariableCuantitativa, { etiqueta: string; ancho: number }> = {
  anios_vida_profesional: { etiqueta: 'Años de vida profesional', ancho: 5 },
  anios_desempleado: { etiqueta: 'Años desempleado', ancho: 1 }
};

export function MedidasCompletasPanel({ titulados }: { titulados: Titulado[] }) {
  const [abierto, setAbierto] = useState(false);
  const [variable, setVariable] = useState<VariableCuantitativa>('anios_vida_profesional');
  const cfg = CONFIG[variable];

  const valores = useMemo(
    () =>
      titulados
        .filter((t) => t.anios_vida_profesional !== undefined)
        .map((t) => t[variable])
        .filter((v): v is number => v !== undefined && Number.isFinite(v)),
    [titulados, variable]
  );

  const r = useMemo(() => resumenCompleto(valores), [valores]);
  const intervalos = useMemo(() => tablaFrecuenciasIntervalos(valores, cfg.ancho, 0), [valores, cfg.ancho]);

  if (!r) return null;

  const modasTexto = r.modas.length > 0 ? `${r.modas.map((m) => num(m, 1)).join(', ')} (${r.frecuenciaModa} veces)` : 'Sin moda (sin repeticiones)';
  const lecturaAsimetria =
    r.asimetria === null
      ? 'Se necesitan al menos 3 datos.'
      : Math.abs(r.asimetria) < 0.5
        ? 'Aproximadamente simétrica.'
        : r.asimetria > 0
          ? 'Asimétrica a la derecha: pocos valores altos elevan la media.'
          : 'Asimétrica a la izquierda.';

  const filasMedidas: Array<[string, string, string]> = [
    ['Media', num(r.media, 2), 'Promedio aritmético.'],
    ['Mediana (Q2)', num(r.mediana, 2), '50 % de los casos por debajo.'],
    ['Moda', modasTexto, 'Valor más frecuente.'],
    ['Rango', `${num(r.rango, 2)} (${num(r.min, 1)} a ${num(r.max, 1)})`, 'Amplitud total (Máx − Mín).'],
    ['Varianza (s²)', num(r.varianza, 2), 'Dispersión cuadrática muestral (n − 1).'],
    ['Desviación estándar (s)', num(r.desviacion, 2), 'Distancia típica respecto a la media.'],
    [
      'Coeficiente de variación (CV)',
      r.cv === null ? '—' : pct(r.cv),
      r.cv === null ? 'Media igual a 0.' : r.cv > 30 ? 'Mayor a 30 %: distribución heterogénea.' : 'Hasta 30 %: relativamente homogénea.'
    ],
    ['Q1 (percentil 25) / Q3 (percentil 75)', `${num(r.q1, 2)} / ${num(r.q3, 2)}`, `Rango intercuartílico (RIC) = ${num(r.ric, 2)}.`],
    ['Percentil 90 (P90)', num(r.p90, 2), 'El 90 % acumula este valor o menos.'],
    [
      'Vallas de Tukey y atípicos',
      `${num(r.vallaInferior, 2)} a ${num(r.vallaSuperior, 2)}`,
      r.atipicos.length > 0 ? `${r.atipicos.length} atípico(s): ${r.atipicos.map((x) => num(x, 1)).join(', ')}` : 'Sin valores atípicos.'
    ],
    ['Asimetría muestral', r.asimetria === null ? '—' : num(r.asimetria, 2), lecturaAsimetria]
  ];

  const exportar = () =>
    void exportarTablaXlsx(`medidas-completas-${variable}`, 'Medidas completas', [
      [cfg.etiqueta, `n = ${r.n}`],
      ['Medida', 'Valor', 'Lectura'],
      ...filasMedidas,
      [],
      ['Intervalo', 'Marca', 'fi', 'hi (%)', 'Fi', 'Hi (%)'],
      ...intervalos.map((iv) => [iv.etiqueta, iv.marca, iv.fi, Number((iv.hi * 100).toFixed(1)), iv.Fi, Number((iv.Hi * 100).toFixed(1))])
    ]);

  return (
    <Seccion
      titulo="Medidas estadísticas completas"
      descripcion="Variabilidad (varianza, CV), posición (cuartiles, P90, vallas de Tukey, atípicos), asimetría y tabla de frecuencias por intervalos."
    >
      <div className="mb-3">
        <button
          type="button"
          onClick={() => setAbierto((v) => !v)}
          aria-expanded={abierto}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
        >
          {abierto ? <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />}
          {abierto ? 'Ocultar detalle completo' : 'Ver medidas completas e intervalos'}
        </button>
      </div>
      {abierto && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <Selector<VariableCuantitativa>
              etiqueta="Variable"
              valor={variable}
              onCambiar={setVariable}
              opciones={[
                { valor: 'anios_vida_profesional', texto: 'Años de vida profesional' },
                { valor: 'anios_desempleado', texto: 'Años desempleado' }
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
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <Panel className="lg:col-span-3" titulo={`${cfg.etiqueta} (n = ${r.n})`} fuente="CUARTIL.INC / PERCENTIL.INC y asimetría muestral">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-600">
                  <th className="py-2 pr-3 font-medium">Medida</th>
                  <th className="py-2 px-2 font-medium text-right">Valor</th>
                  <th className="py-2 pl-3 font-medium">Lectura</th>
                </tr>
              </thead>
              <tbody>
                {filasMedidas.map(([medida, valor, lectura]) => (
                  <tr key={medida} className="border-b border-slate-100 last:border-0">
                    <td className="py-2 pr-3 text-slate-900 font-medium">{medida}</td>
                    <td className="py-2 px-2 text-right tabular-nums text-slate-800">{valor}</td>
                    <td className="py-2 pl-3 text-slate-600 text-xs">{lectura}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel className="lg:col-span-2" titulo="Frecuencias por intervalos" fuente={`Ancho de clase: ${cfg.ancho} ${cfg.ancho === 1 ? 'año' : 'años'}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="py-2 pr-2 text-left font-medium">Intervalo</th>
                  <th className="py-2 px-1.5 text-right font-medium">Marca</th>
                  <th className="py-2 px-1.5 text-right font-medium">fi</th>
                  <th className="py-2 px-1.5 text-right font-medium">hi</th>
                  <th className="py-2 px-1.5 text-right font-medium">Fi</th>
                  <th className="py-2 pl-1.5 text-right font-medium">Hi</th>
                </tr>
              </thead>
              <tbody>
                {intervalos.map((iv) => (
                  <tr key={iv.etiqueta} className="border-b border-slate-100 last:border-0">
                    <td className="py-1.5 pr-2 text-slate-800">{iv.etiqueta}</td>
                    <td className="py-1.5 px-1.5 text-right">{num(iv.marca, 1)}</td>
                    <td className="py-1.5 px-1.5 text-right font-medium">{iv.fi}</td>
                    <td className="py-1.5 px-1.5 text-right">{pct(iv.hi * 100)}</td>
                    <td className="py-1.5 px-1.5 text-right text-slate-500">{iv.Fi}</td>
                    <td className="py-1.5 pl-1.5 text-right text-slate-500">{pct(iv.Hi * 100)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
        </>
      )}
    </Seccion>
  );
}
