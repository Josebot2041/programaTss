import React, { useState } from 'react';
import { Empleador } from '../types';
import { AFIRMACIONES_EMPLEADORES, DIMENSIONES_EMPLEADORES } from '../data/strategicPlan';
import {
  CARGOS_EMPLEADOR,
  LIKERT_EMPLEADOR,
  MEDIOS_CONVOCATORIA,
  NIVELES_DEMANDADOS,
  POSIBILIDADES_CONTRATACION,
  RUBROS_EMPLEADOR,
  SI_NO,
  TAMANOS_EMPRESA,
  TIPOS_ORGANIZACION
} from '../data/catalogos';
import type { DatosEnvio, ResultadoGuardado } from '../utils/api';
import { validarEnvioPublico } from '../utils/envioPublico';
import { BloquePrivacidad, ENVIO_VACIO } from './ui/Privacidad';
import { BORRADOR_EMPLEADOR_VACIO, siguienteId, validarEmpleador, type BorradorEmpleador, type Errores } from '../utils/validacion';
import { EncabezadoPagina, Nota } from './ui/Estructura';
import { CampoCasillas, CampoOpciones, CampoSelect, CampoTexto, GrupoFormulario } from './ui/Formulario';

interface FormEmpleadoresSurveyProps {
  /** Guarda la encuesta en la base (API) y devuelve el registro guardado o los errores. */
  onGuardarEmpleador: (borrador: BorradorEmpleador, envio: DatosEnvio) => Promise<ResultadoGuardado<Empleador>>;
  onNavigateToAnalytics: () => void;
  idsExistentes: string[];
  /** Hay un usuario con sesión: solo entonces se ofrece el enlace al panel (A13). */
  conSesion?: boolean;
}

const OPCIONES_LIKERT = LIKERT_EMPLEADOR.map((texto) => ({ valor: texto, texto }));

export const FormEmpleadoresSurvey: React.FC<FormEmpleadoresSurveyProps> = ({ onGuardarEmpleador, onNavigateToAnalytics, idsExistentes, conSesion = false }) => {
  const [b, setB] = useState<BorradorEmpleador>(BORRADOR_EMPLEADOR_VACIO);
  const [envio, setEnvio] = useState<DatosEnvio>(ENVIO_VACIO);
  const [errores, setErrores] = useState<Errores>({});
  const [guardado, setGuardado] = useState<string>('');
  const [enviando, setEnviando] = useState<boolean>(false);
  const [errorEnvio, setErrorEnvio] = useState<string>('');

  const set = <K extends keyof BorradorEmpleador>(campo: K, valor: BorradorEmpleador[K]) => setB((prev) => ({ ...prev, [campo]: valor }));
  const select = <K extends keyof BorradorEmpleador>(campo: K, etiqueta: string, opciones: readonly string[], obligatorio = true) => (
    <CampoSelect
      id={`emp-${String(campo)}`}
      etiqueta={etiqueta}
      valor={b[campo] as string}
      opciones={opciones}
      obligatorio={obligatorio}
      onCambiar={(v) => set(campo, v as BorradorEmpleador[K])}
      error={errores[campo as string]}
    />
  );

  const enviar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const r = validarEmpleador(b, siguienteId(idsExistentes));
    const privacidad = validarEnvioPublico(envio);
    const todos = { ...r.errores, ...privacidad.errores };
    setErrores(todos);
    setGuardado('');
    setErrorEnvio('');
    if (!r.registro || Object.keys(todos).length > 0) return;

    setEnviando(true);
    const resultado = await onGuardarEmpleador(b, envio);
    setEnviando(false);
    if (resultado.ok) {
      setGuardado(resultado.registro.id);
      setB(BORRADOR_EMPLEADOR_VACIO);
      setEnvio(ENVIO_VACIO);
    } else {
      setErrores(resultado.errores);
      setErrorEnvio(resultado.mensaje ?? '');
    }
  };

  const nErrores = Object.keys(errores).length;
  const respondidas = Object.keys(b.items_likert).length;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <EncabezadoPagina titulo="Encuesta a empleadores" descripcion="Los campos con * son obligatorios. Su respuesta es confidencial y queda pendiente de revisión antes de sumarse al estudio." />

      {guardado && (
        <Nota>
          Gracias: se registró su encuesta (n.º {guardado}). Queda pendiente de revisión antes de sumarse al estudio.
          {conSesion && (
            <>
              {' '}
              <button onClick={onNavigateToAnalytics} className="text-institucional hover:underline">
                Ver la valoración de los empleadores
              </button>
            </>
          )}
        </Nota>
      )}
      {nErrores > 0 && <Nota tono="resalte">Revise {nErrores === 1 ? 'el campo marcado' : `los ${nErrores} campos marcados`}.</Nota>}
      {errorEnvio && <Nota tono="resalte">{errorEnvio}</Nota>}

      <form onSubmit={enviar} noValidate className="space-y-4">
        <GrupoFormulario titulo="Organización">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <CampoTexto
                id="emp-organizacion"
                etiqueta="Nombre de la organización"
                obligatorio
                valor={b.organizacion}
                onCambiar={(v) => set('organizacion', v)}
                error={errores.organizacion}
              />
            </div>
            {select('tipo', 'Tipo', TIPOS_ORGANIZACION)}
            {select('tamano', 'Tamaño', TAMANOS_EMPRESA)}
            {select('rubro', 'Rubro', RUBROS_EMPLEADOR)}
            {select('contrato_5_anios', '¿Contrató ingenieros de sistemas en los últimos 5 años?', SI_NO)}
            {select('posibilidad_contratacion', 'Previsión de contratación', POSIBILIDADES_CONTRATACION)}
            {select('nivel_demandado', 'Nivel de formación exigido', NIVELES_DEMANDADOS)}
            {select('medio_convocatoria', 'Medio de convocatoria', MEDIOS_CONVOCATORIA, false)}
          </div>
          <CampoCasillas etiqueta="Cargos que ocupan los titulados" opciones={CARGOS_EMPLEADOR} seleccion={b.cargos} onCambiar={(v) => set('cargos', v)} />
        </GrupoFormulario>

        <GrupoFormulario titulo="Tecnologías y habilidades">
          <CampoTexto id="emp-tendencias" etiqueta="Tecnologías y tendencias que considera indispensables" multilinea valor={b.tendencias} onCambiar={(v) => set('tendencias', v)} />
          <CampoTexto id="emp-habilidades" etiqueta="Habilidades más valoradas" multilinea valor={b.habilidades} onCambiar={(v) => set('habilidades', v)} />
        </GrupoFormulario>

        <GrupoFormulario titulo={`Valoración de la Carrera (${respondidas} de ${AFIRMACIONES_EMPLEADORES.length} respondidas)`}>
          {errores.items_likert && <p className="text-xs text-resalte">{errores.items_likert}</p>}
          {DIMENSIONES_EMPLEADORES.map((dim) => (
            <div key={dim.dimension} className="space-y-4">
              <h3 className="text-sm font-medium text-slate-600">{dim.dimension}</h3>
              {AFIRMACIONES_EMPLEADORES.filter((af) => dim.afirmaciones.includes(af.numero)).map((af) => (
                <CampoOpciones
                  key={af.id}
                  etiqueta={`${af.numero}. ${af.texto}`}
                  valor={b.items_likert[af.id] ?? ''}
                  opciones={OPCIONES_LIKERT}
                  onCambiar={(v) => set('items_likert', { ...b.items_likert, [af.id]: v })}
                />
              ))}
            </div>
          ))}
        </GrupoFormulario>

        <BloquePrivacidad prefijo="emp" valor={envio} onCambiar={setEnvio} errores={errores} />

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => {
              setB(BORRADOR_EMPLEADOR_VACIO);
              setEnvio(ENVIO_VACIO);
              setErrores({});
            }}
            className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded hover:bg-slate-50"
          >
            Limpiar
          </button>
          <button type="submit" disabled={enviando} className="px-4 py-2 text-sm text-white bg-institucional rounded hover:opacity-90 disabled:opacity-60">
            {enviando ? 'Guardando…' : 'Guardar encuesta'}
          </button>
        </div>
      </form>
    </div>
  );
};
