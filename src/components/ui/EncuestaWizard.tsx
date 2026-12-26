/**
 * Componentes compartidos para las encuestas públicas por pasos (estilo ARCU-SUR):
 * - Barra de progreso y navegación entre secciones
 * - Matriz Likert responsiva para bloques de afirmaciones
 * - Persistencia automática de borrador en localStorage
 */
import React, { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';

export interface PasoEncuesta {
  id: string;
  titulo: string;
  descripcion?: string;
}

/** Cabecera institucional oscura para la presentación de las encuestas públicas. */
export function BannerEncuesta({
  titulo,
  parrafos,
  nota
}: {
  titulo: string;
  parrafos: string[];
  nota?: string;
}) {
  return (
    <header className="rounded-lg bg-[#425372] text-white p-6 sm:p-7 space-y-3 shadow-xs">
      <h1 className="text-xl sm:text-2xl font-bold tracking-tight uppercase">{titulo}</h1>
      <div className="space-y-3 text-sm sm:text-[15px] leading-relaxed text-slate-100">
        {parrafos.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {nota && <p className="text-xs sm:text-sm text-slate-200/90 pt-1">{nota}</p>}
      </div>
    </header>
  );
}

/** Hook para persistir un borrador en localStorage sin fallar si el navegador lo bloquea. */
export function useBorradorLocal<T>(clave: string, inicial: T): [T, React.Dispatch<React.SetStateAction<T>>, () => void] {
  const [valor, setValor] = useState<T>(() => {
    try {
      const guardado = localStorage.getItem(clave);
      if (guardado) return { ...inicial, ...JSON.parse(guardado) };
    } catch {
      // Sin almacenamiento disponible: se inicia vacío.
    }
    return inicial;
  });

  useEffect(() => {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
    } catch {
      // No es crítico.
    }
  }, [clave, valor]);

  const limpiar = () => {
    try {
      localStorage.removeItem(clave);
    } catch {
      // No es crítico.
    }
    setValor(inicial);
  };

  return [valor, setValor, limpiar];
}

/** Barra de progreso y selector de pasos para encuestas multipaso. */
export function BarraProgresoPasos({
  pasos,
  pasoActual,
  onIrAPaso,
  respondidas,
  totalObligatorias
}: {
  pasos: PasoEncuesta[];
  pasoActual: number;
  onIrAPaso: (indice: number) => void;
  respondidas?: number;
  totalObligatorias?: number;
}) {
  const porcentaje = Math.round(((pasoActual + 1) / pasos.length) * 100);
  return (
    <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span className="font-medium text-slate-800">
          Sección {pasoActual + 1} de {pasos.length}: {pasos[pasoActual]?.titulo}
        </span>
        <div className="flex items-center gap-3">
          {totalObligatorias !== undefined && respondidas !== undefined && (
            <span className="tabular-nums">
              {respondidas} de {totalObligatorias} obligatorias
            </span>
          )}
          <span className="tabular-nums font-medium text-institucional">{porcentaje}%</span>
        </div>
      </div>

      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden" role="progressbar" aria-valuenow={porcentaje} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full bg-institucional transition-all duration-300" style={{ width: `${porcentaje}%` }} />
      </div>

      <div className="flex flex-wrap gap-1.5 pt-1">
        {pasos.map((p, idx) => {
          const activo = idx === pasoActual;
          const completado = idx < pasoActual;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onIrAPaso(idx)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs border transition ${
                activo
                  ? 'bg-institucional text-white border-institucional font-medium'
                  : completado
                    ? 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                    : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {completado && <Check className="w-3 h-3" aria-hidden="true" />}
              <span>
                {idx + 1}. {p.titulo}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Controles de navegación Anterior / Siguiente / Guardar al pie de la encuesta. */
export function PiePasos({
  pasoActual,
  totalPasos,
  enviando,
  onAnterior,
  onSiguiente,
  onLimpiar
}: {
  pasoActual: number;
  totalPasos: number;
  enviando: boolean;
  onAnterior: () => void;
  onSiguiente: () => void;
  onLimpiar: () => void;
}) {
  const esPrimero = pasoActual === 0;
  const esUltimo = pasoActual === totalPasos - 1;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
      <div className="flex items-center gap-2">
        {!esPrimero && (
          <button
            type="button"
            onClick={onAnterior}
            className="inline-flex items-center gap-1 px-4 py-2 text-sm text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            Anterior
          </button>
        )}
        <button type="button" onClick={onLimpiar} className="px-3 py-2 text-sm text-slate-500 hover:text-slate-800">
          Limpiar borrador
        </button>
      </div>

      <div className="flex items-center gap-2">
        {!esUltimo ? (
          <button
            type="button"
            onClick={onSiguiente}
            className="inline-flex items-center gap-1 px-4 py-2 text-sm text-white bg-institucional rounded hover:opacity-90"
          >
            Siguiente
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={enviando}
            className="px-5 py-2 text-sm font-medium text-white bg-institucional rounded hover:opacity-90 disabled:opacity-60"
          >
            {enviando ? 'Guardando…' : 'Enviar encuesta'}
          </button>
        )}
      </div>
    </div>
  );
}

/** Matriz Likert responsiva para evaluar un conjunto de afirmaciones con la misma escala. */
export function MatrizLikert<T extends string>({
  titulo,
  descripcion,
  filas,
  opciones,
  valores,
  onCambiar
}: {
  titulo: string;
  descripcion?: string;
  filas: Array<{ id: string; etiqueta: string }>;
  opciones: readonly T[];
  valores: Partial<Record<string, T>>;
  onCambiar: (id: string, valor: T) => void;
}) {
  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-slate-800">{titulo}</h3>
        {descripcion && <p className="text-xs text-slate-500 mt-0.5">{descripcion}</p>}
      </div>

      {/* Vista de tabla en pantallas medianas y grandes */}
      <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-md">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <th className="text-left font-medium py-2.5 px-3 w-1/2">Afirmación</th>
              {opciones.map((op) => (
                <th key={op} className="text-center font-medium py-2.5 px-2">
                  {op}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => {
              const sel = valores[fila.id];
              return (
                <tr key={fila.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 text-slate-700 text-xs leading-relaxed">
                    {fila.etiqueta} <span className="text-resalte">*</span>
                  </td>
                  {opciones.map((op) => (
                    <td key={op} className="py-2 px-2 text-center">
                      <input
                        type="radio"
                        name={`matriz-${fila.id}`}
                        aria-label={`${fila.etiqueta} — ${op}`}
                        checked={sel === op}
                        onChange={() => onCambiar(fila.id, op)}
                        className="w-4 h-4 accent-institucional cursor-pointer"
                      />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Vista apilada en móviles */}
      <div className="md:hidden space-y-4">
        {filas.map((fila) => {
          const sel = valores[fila.id] ?? '';
          return (
            <fieldset key={fila.id} className="border border-slate-200 rounded p-3 space-y-2">
              <legend className="text-xs text-slate-700 font-medium px-1">
                {fila.etiqueta} <span className="text-resalte">*</span>
              </legend>
              <div className="grid grid-cols-2 gap-1.5">
                {opciones.map((op) => (
                  <button
                    key={op}
                    type="button"
                    role="radio"
                    aria-checked={sel === op}
                    onClick={() => onCambiar(fila.id, op)}
                    className={`px-2 py-1.5 text-xs rounded border ${
                      sel === op ? 'bg-institucional text-white border-institucional' : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    {op}
                  </button>
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>
    </div>
  );
}
