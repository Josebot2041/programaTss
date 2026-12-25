import React, { useState } from 'react';
import { Titulado } from '../types';
import {
  ANTIGUEDADES,
  AREAS_POSGRADO,
  ENTREGABLES_NEGOCIO,
  FINANCIAMIENTOS_NEGOCIO,
  IMPORTANCIAS_FORMACION,
  MEDIOS_OBTENCION,
  NUMERO_EMPLEOS,
  ORIGENES_EMPRENDIMIENTO,
  RAZONES_NO_TRABAJA,
  SATISFACCIONES_NEGOCIO,
  ASIGNATURAS_NO_UTILES,
  ASIGNATURAS_VENTAJA,
  etiquetaAsignatura,
  CARGOS_TITULADO,
  EDADES,
  FINANCIAMIENTOS,
  GENEROS,
  INSTITUCIONES_PREFERIDAS,
  LIKERT_TITULADOS,
  LUGARES_POSGRADO,
  NIVELES_POSGRADO,
  REMUNERACIONES,
  RUBROS_TITULADO,
  SECTORES,
  SI_NO,
  SITUACIONES_LABORALES,
  TIEMPOS_PRIMER_EMPLEO,
  type Likert
} from '../data/catalogos';
import type { DatosEnvio, ResultadoGuardado } from '../utils/api';
import { validarEnvioPublico } from '../utils/envioPublico';
import { BORRADOR_TITULADO_VACIO, siguienteId, validarTitulado, type BorradorTitulado, type Errores } from '../utils/validacion';
import { EncabezadoPagina, Nota } from './ui/Estructura';
import { CampoCasillas, CampoOpciones, CampoSelect, CampoTexto, GrupoFormulario } from './ui/Formulario';
import { BloquePrivacidad, ENVIO_VACIO } from './ui/Privacidad';

interface FormTituladosSurveyProps {
  /** Guarda la encuesta en la base (API) y devuelve el registro guardado o los errores. */
  onGuardarTitulado: (borrador: BorradorTitulado, envio: DatosEnvio) => Promise<ResultadoGuardado<Titulado>>;
  onNavigateToAnalytics: () => void;
  idsExistentes: string[];
  /** Hay un usuario con sesión: solo entonces se ofrece el enlace al panel (A13). */
  conSesion?: boolean;
}

const OPCIONES_LIKERT = LIKERT_TITULADOS.map((texto, i) => ({ valor: (i + 1) as Likert, texto }));

export const FormTituladosSurvey: React.FC<FormTituladosSurveyProps> = ({ onGuardarTitulado, onNavigateToAnalytics, idsExistentes, conSesion = false }) => {
  const [b, setB] = useState<BorradorTitulado>(BORRADOR_TITULADO_VACIO);
  const [envio, setEnvio] = useState<DatosEnvio>(ENVIO_VACIO);
  const [errores, setErrores] = useState<Errores>({});
  const [guardado, setGuardado] = useState<string>('');
  const [enviando, setEnviando] = useState<boolean>(false);
  const [errorEnvio, setErrorEnvio] = useState<string>('');

  const set = <K extends keyof BorradorTitulado>(campo: K, valor: BorradorTitulado[K]) => setB((prev) => ({ ...prev, [campo]: valor }));
  const select = <K extends keyof BorradorTitulado>(campo: K, etiqueta: string, opciones: readonly string[]) => (
    <CampoSelect
      id={`tit-${String(campo)}`}
      etiqueta={etiqueta}
      valor={b[campo] as string}
      opciones={opciones}
      onCambiar={(v) => set(campo, v as BorradorTitulado[K])}
      error={errores[campo as string]}
    />
  );
  const likert = (campo: 'satisfaccion_global' | 'concordancia_formacion' | 'pertinencia_labores' | 'opinion_posgrado_fcyt', etiqueta: string) => (
    <CampoOpciones etiqueta={etiqueta} valor={b[campo]} opciones={OPCIONES_LIKERT} onCambiar={(v) => set(campo, v)} error={errores[campo]} />
  );

  const enviar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const r = validarTitulado(b, siguienteId(idsExistentes));
    const privacidad = validarEnvioPublico(envio);
    const todos = { ...r.errores, ...privacidad.errores };
    setErrores(todos);
    setGuardado('');
    setErrorEnvio('');
    if (!r.registro || Object.keys(todos).length > 0) return;

    setEnviando(true);
    const resultado = await onGuardarTitulado(b, envio);
    setEnviando(false);
    if (resultado.ok) {
      setGuardado(resultado.registro.id);
      setB(BORRADOR_TITULADO_VACIO);
      setEnvio(ENVIO_VACIO);
    } else {
      setErrores(resultado.errores);
      setErrorEnvio(resultado.mensaje ?? '');
    }
  };

  const nErrores = Object.keys(errores).length;
  // Ramificación por perfil (plan de mejoras, A11)
  const asalariado = b.situacion_laboral === 'Trabaja en una organización';
  const emprende = b.situacion_laboral === 'Emprendimiento propio';
  const noTrabaja = b.situacion_laboral === 'No trabaja';
  const tuvoEmpleo = noTrabaja && b.trabajo_previo_sistemas === 'Sí';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <EncabezadoPagina titulo="Encuesta a titulados" descripcion="Los campos con * son obligatorios. Su respuesta es confidencial y queda pendiente de revisión antes de sumarse al estudio." />

      {guardado && (
        <Nota>
          Gracias: se registró su encuesta (n.º {guardado}). Queda pendiente de revisión antes de sumarse al estudio.
          {conSesion && (
            <>
              {' '}
              <button onClick={onNavigateToAnalytics} className="text-institucional hover:underline">
                Ver el perfil de los titulados
              </button>
            </>
          )}
        </Nota>
      )}
      {nErrores > 0 && <Nota tono="resalte">Revise {nErrores === 1 ? 'el campo marcado' : `los ${nErrores} campos marcados`}.</Nota>}
      {errorEnvio && <Nota tono="resalte">{errorEnvio}</Nota>}

      <form onSubmit={enviar} noValidate className="space-y-4">
        <GrupoFormulario titulo="Datos generales">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {select('edad', 'Edad', EDADES)}
            {select('genero', 'Género', GENEROS)}
            <CampoTexto
              id="tit-anio-titulacion"
              etiqueta="Año de titulación"
              obligatorio
              inputMode="numeric"
              ayuda="Año en que se tituló (1990 a 2026)"
              valor={b.anio_titulacion}
              onCambiar={(v) => set('anio_titulacion', v)}
              error={errores.anio_titulacion}
            />
            <CampoTexto
              id="tit-vida"
              etiqueta="Años de vida profesional"
              inputMode="decimal"
              ayuda="Hasta 2 decimales, por ejemplo 6 o 6,5"
              obligatorio
              valor={b.anios_vida_profesional}
              onCambiar={(v) => set('anios_vida_profesional', v)}
              error={errores.anios_vida_profesional}
            />
            <CampoTexto
              id="tit-desempleo"
              etiqueta="Años sin empleo acumulados"
              inputMode="decimal"
              obligatorio
              ayuda="0 si nunca estuvo sin empleo; no puede superar los años de vida profesional"
              valor={b.anios_desempleado}
              onCambiar={(v) => set('anios_desempleado', v)}
              error={errores.anios_desempleado}
            />
          </div>
        </GrupoFormulario>

        <GrupoFormulario titulo="Formación de posgrado">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {select('formacion_complementaria', '¿Cursó algún posgrado?', SI_NO)}
            {b.formacion_complementaria === 'Sí' && (
              <>
                {select('nivel_realizado', 'Nivel cursado', NIVELES_POSGRADO)}
                {select('lugar_realizado', 'Institución donde lo cursó', LUGARES_POSGRADO)}
                {select('financiamiento', 'Financiamiento', FINANCIAMIENTOS)}
              </>
            )}
            {select('interes_posgrado', '¿Le interesa cursar un posgrado?', SI_NO)}
            {b.interes_posgrado === 'Sí' && (
              <>
                {select('area_interes', 'Área de interés', AREAS_POSGRADO)}
                {select('institucion_preferida', 'Institución preferida', INSTITUCIONES_PREFERIDAS)}
              </>
            )}
          </div>
        </GrupoFormulario>

        <GrupoFormulario titulo="Situación laboral">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {select('situacion_laboral', 'Situación laboral actual', SITUACIONES_LABORALES)}
            {asalariado && (
              <>
                {select('sector', 'Sector', SECTORES)}
                {select('rubro', 'Rubro', RUBROS_TITULADO)}
                {select('cargo', 'Cargo', CARGOS_TITULADO)}
                {select('remuneracion', 'Remuneración mensual', REMUNERACIONES)}
                {select('antiguedad_trabajo', 'Antigüedad en el trabajo actual', ANTIGUEDADES)}
                {select('medio_obtencion', 'Cómo obtuvo el empleo', MEDIOS_OBTENCION)}
                {select('tiempo_primer_empleo', 'Tiempo para conseguir el primer empleo', TIEMPOS_PRIMER_EMPLEO)}
                {select('numero_empleos', 'Número de empleos desde la titulación', NUMERO_EMPLEOS)}
              </>
            )}
            {emprende && (
              <>
                {select('origen_emprendimiento', 'Origen del emprendimiento', ORIGENES_EMPRENDIMIENTO)}
                {select('entregable_negocio', 'Qué ofrece el emprendimiento', ENTREGABLES_NEGOCIO)}
                {select('financiamiento_negocio', '¿Recibió financiamiento externo?', FINANCIAMIENTOS_NEGOCIO)}
                {select('satisfaccion_negocio', 'Satisfacción con el emprendimiento', SATISFACCIONES_NEGOCIO)}
                {select('importancia_formacion_negocio', 'Importancia de la formación para emprender', IMPORTANCIAS_FORMACION)}
              </>
            )}
            {noTrabaja && (
              <>
                {select('razon_no_trabaja', 'Razón principal por la que no trabaja', RAZONES_NO_TRABAJA)}
                {select('trabajo_previo_sistemas', '¿Trabajó antes en el área de sistemas?', SI_NO)}
                {tuvoEmpleo && (
                  <>
                    {select('tiempo_primer_empleo', 'Tiempo para conseguir el primer empleo', TIEMPOS_PRIMER_EMPLEO)}
                    {select('numero_empleos', 'Número de empleos desde la titulación', NUMERO_EMPLEOS)}
                  </>
                )}
              </>
            )}
          </div>
        </GrupoFormulario>

        <GrupoFormulario titulo="Valoración de la formación">
          {likert('satisfaccion_global', 'Satisfacción global con la formación recibida')}
          {likert('concordancia_formacion', 'Concordancia entre la formación y los requerimientos laborales')}
          {asalariado && likert('pertinencia_labores', 'Sus labores actuales son pertinentes a su formación')}
          {likert('opinion_posgrado_fcyt', 'Existen posgrados afines en la Dirección de Posgrado FCyT')}
        </GrupoFormulario>

        <GrupoFormulario titulo="Asignaturas">
          <CampoCasillas
            etiqueta="Asignaturas que le dieron ventaja competitiva"
            opciones={ASIGNATURAS_VENTAJA}
            seleccion={b.asignaturas_ventaja}
            onCambiar={(v) => set('asignaturas_ventaja', v)}
            etiquetaOpcion={etiquetaAsignatura}
          />
          <CampoCasillas
            etiqueta="Asignaturas de poca utilidad en su trabajo"
            opciones={ASIGNATURAS_NO_UTILES}
            seleccion={b.asignaturas_no_utiles}
            onCambiar={(v) => set('asignaturas_no_utiles', v)}
            etiquetaOpcion={etiquetaAsignatura}
          />
        </GrupoFormulario>

        <BloquePrivacidad prefijo="tit" valor={envio} onCambiar={setEnvio} errores={errores} />

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => {
              setB(BORRADOR_TITULADO_VACIO);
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
