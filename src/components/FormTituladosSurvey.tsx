import React, { useMemo, useState } from 'react';
import { Titulado } from '../types';
import {
  ACTIVIDADES,
  ANTIGUEDADES,
  AREAS_POSGRADO,
  ASIGNATURAS_NO_UTILES,
  ASIGNATURAS_VENTAJA,
  ASPECTOS_MEJORAR,
  ASPECTOS_UTILES,
  CARGOS_TITULADO,
  DEPARTAMENTOS,
  EDADES,
  ENTREGABLES_NEGOCIO,
  etiquetaAsignatura,
  FINANCIAMIENTOS,
  FINANCIAMIENTOS_NEGOCIO,
  GENEROS,
  IMPORTANCIAS_FORMACION,
  INSTITUCIONES_PREFERIDAS,
  LIKERT_TITULADOS,
  LUGARES_POSGRADO,
  MEDIOS_OBTENCION,
  NIVELES_POSGRADO,
  NUMERO_EMPLEOS,
  ORIGENES_EMPRENDIMIENTO,
  RAZONES_NO_TRABAJA,
  REMUNERACIONES,
  RUBROS_TITULADO,
  SATISFACCIONES_NEGOCIO,
  SECTORES,
  SI_NO,
  SITUACIONES_LABORALES,
  TIEMPOS_PRIMER_EMPLEO,
  type Likert
} from '../data/catalogos';
import type { DatosEnvio, ResultadoGuardado } from '../utils/api';
import { validarEnvioPublico } from '../utils/envioPublico';
import { BORRADOR_TITULADO_VACIO, siguienteId, validarTitulado, type BorradorTitulado, type Errores } from '../utils/validacion';
import { Nota } from './ui/Estructura';
import { BannerEncuesta, BarraProgresoPasos, PiePasos, useBorradorLocal, type PasoEncuesta } from './ui/EncuestaWizard';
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

const PASOS: PasoEncuesta[] = [
  { id: 'generales', titulo: 'Datos generales y posgrado' },
  { id: 'laboral', titulo: 'Vida profesional y situación laboral' },
  { id: 'valoracion', titulo: 'Valoración de la carrera' },
  { id: 'red', titulo: 'Red de contactos y envío' }
];

const CAMPOS_POR_PASO: Record<string, Array<keyof BorradorTitulado>> = {
  generales: [
    'edad',
    'genero',
    'anio_titulacion',
    'formacion_complementaria',
    'nivel_realizado',
    'lugar_realizado',
    'financiamiento',
    'programa',
    'interes_posgrado',
    'area_interes',
    'institucion_preferida',
    'opinion_posgrado_fcyt'
  ],
  laboral: [
    'anios_vida_profesional',
    'anios_desempleado',
    'situacion_laboral',
    'empresa',
    'sector',
    'rubro',
    'departamento',
    'actividades',
    'cargo',
    'pertinencia_labores',
    'antiguedad_trabajo',
    'medio_obtencion',
    'remuneracion',
    'origen_emprendimiento',
    'entregable_negocio',
    'financiamiento_negocio',
    'satisfaccion_negocio',
    'importancia_formacion_negocio',
    'razon_no_trabaja',
    'trabajo_previo_sistemas',
    'primer_empleo',
    'tiempo_primer_empleo',
    'numero_empleos'
  ],
  valoracion: [
    'satisfaccion_global',
    'concordancia_formacion',
    'aspectos_utiles',
    'aspectos_mejorar',
    'asignaturas_ventaja',
    'asignaturas_no_utiles'
  ],
  red: ['red_contactos', 'telefono', 'linkedin']
};

export const FormTituladosSurvey: React.FC<FormTituladosSurveyProps> = ({
  onGuardarTitulado,
  onNavigateToAnalytics,
  idsExistentes,
  conSesion = false
}) => {
  const [b, setB, limpiarBorrador] = useBorradorLocal<BorradorTitulado>('encuesta:titulados:v2', BORRADOR_TITULADO_VACIO);
  const [paso, setPaso] = useState(0);
  const [envio, setEnvio] = useState<DatosEnvio>(ENVIO_VACIO);
  const [errores, setErrores] = useState<Errores>({});
  const [guardado, setGuardado] = useState<string>('');
  const [enviando, setEnviando] = useState<boolean>(false);
  const [errorEnvio, setErrorEnvio] = useState<string>('');

  const set = <K extends keyof BorradorTitulado>(campo: K, valor: BorradorTitulado[K]) => {
    setB((prev) => ({ ...prev, [campo]: valor }));
    setErrores((prev) => {
      if (!prev[campo as string]) return prev;
      const copia = { ...prev };
      delete copia[campo as string];
      return copia;
    });
  };

  const select = <K extends keyof BorradorTitulado>(campo: K, etiqueta: string, opciones: readonly string[], obligatorio = true) => (
    <CampoSelect
      id={`tit-${String(campo)}`}
      etiqueta={etiqueta}
      valor={b[campo] as string}
      opciones={opciones}
      obligatorio={obligatorio}
      onCambiar={(v) => set(campo, v as BorradorTitulado[K])}
      error={errores[campo as string]}
    />
  );

  const likert = (campo: 'satisfaccion_global' | 'concordancia_formacion' | 'pertinencia_labores' | 'opinion_posgrado_fcyt', etiqueta: string) => (
    <CampoOpciones etiqueta={etiqueta} valor={b[campo]} opciones={OPCIONES_LIKERT} onCambiar={(v) => set(campo, v)} error={errores[campo]} />
  );

  const asalariado = b.situacion_laboral === 'Trabaja en una organización';
  const emprende = b.situacion_laboral === 'Emprendimiento propio';
  const noTrabaja = b.situacion_laboral === 'No trabaja';
  const tuvoEmpleo = noTrabaja && b.trabajo_previo_sistemas === 'Sí';

  // Conteo dinámico de obligatorias visibles para la barra de progreso.
  const { respondidas, totalObligatorias } = useMemo(() => {
    const req: Array<keyof BorradorTitulado> = [
      'edad',
      'genero',
      'anio_titulacion',
      'formacion_complementaria',
      'interes_posgrado',
      'opinion_posgrado_fcyt',
      'anios_vida_profesional',
      'anios_desempleado',
      'situacion_laboral',
      'satisfaccion_global',
      'concordancia_formacion'
    ];
    if (b.formacion_complementaria === 'Sí') req.push('nivel_realizado', 'lugar_realizado', 'financiamiento');
    if (b.interes_posgrado === 'Sí') req.push('area_interes', 'institucion_preferida');
    if (asalariado) {
      req.push('sector', 'rubro', 'cargo', 'remuneracion', 'antiguedad_trabajo', 'medio_obtencion', 'tiempo_primer_empleo', 'pertinencia_labores');
    }
    if (emprende) {
      req.push('origen_emprendimiento', 'entregable_negocio', 'financiamiento_negocio', 'satisfaccion_negocio', 'importancia_formacion_negocio');
    }
    if (noTrabaja) req.push('razon_no_trabaja', 'trabajo_previo_sistemas');
    if (tuvoEmpleo) req.push('tiempo_primer_empleo', 'numero_empleos');
    const llenas = req.filter((c) => b[c] !== '').length;
    return { respondidas: llenas, totalObligatorias: req.length };
  }, [b, asalariado, emprende, noTrabaja, tuvoEmpleo]);

  const irArriba = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  const siguiente = () => {
    const r = validarTitulado(b, siguienteId(idsExistentes));
    const camposPaso = new Set<string>(CAMPOS_POR_PASO[PASOS[paso].id]);
    const erroresPaso: Errores = {};
    for (const [k, v] of Object.entries(r.errores)) {
      if (camposPaso.has(k)) erroresPaso[k] = v;
    }
    if (Object.keys(erroresPaso).length > 0) {
      setErrores((prev) => ({ ...prev, ...erroresPaso }));
      return;
    }
    setPaso((p) => Math.min(PASOS.length - 1, p + 1));
    irArriba();
  };

  const anterior = () => {
    setPaso((p) => Math.max(0, p - 1));
    irArriba();
  };

  const limpiarTodo = () => {
    limpiarBorrador();
    setEnvio(ENVIO_VACIO);
    setErrores({});
    setGuardado('');
    setErrorEnvio('');
    setPaso(0);
  };

  const enviar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const r = validarTitulado(b, siguienteId(idsExistentes));
    const privacidad = validarEnvioPublico(envio);
    const todos = { ...r.errores, ...privacidad.errores };
    setErrores(todos);
    setGuardado('');
    setErrorEnvio('');
    if (!r.registro || Object.keys(todos).length > 0) {
      const idxError = PASOS.findIndex((p) => CAMPOS_POR_PASO[p.id].some((c) => todos[c as string]));
      if (idxError >= 0) setPaso(idxError);
      return;
    }

    setEnviando(true);
    const resultado = await onGuardarTitulado(b, envio);
    setEnviando(false);
    if (resultado.ok) {
      setGuardado(resultado.registro.id);
      limpiarBorrador();
      setEnvio(ENVIO_VACIO);
      setPaso(0);
      irArriba();
    } else {
      setErrores(resultado.errores);
      setErrorEnvio(resultado.mensaje ?? '');
    }
  };

  const nErrores = Object.keys(errores).length;
  const pasoActualId = PASOS[paso].id;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <BannerEncuesta
        titulo="Encuesta de opinión a titulados de Ingeniería en Sistemas"
        parrafos={[
          'Estimad@ Ingenier@: La Carrera de Ingeniería en Sistemas está en proceso de Autoevaluación para la elaboración de un PLAN DE DESARROLLO ESTRATÉGICO en el marco de una futura postulación de acreditación ante el ARCUSUR. Le agradecemos su colaboración.'
        ]}
        nota="Cuando envíe este formulario, no recopilará automáticamente sus detalles, como el nombre y la dirección de correo electrónico, a menos que lo proporcione usted mismo."
      />

      {guardado && (
        <Nota>
          Gracias por su participación: se registró su encuesta (n.º {guardado}). Queda pendiente de revisión antes de sumarse al estudio.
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

      <BarraProgresoPasos
        pasos={PASOS}
        pasoActual={paso}
        onIrAPaso={(idx) => {
          setPaso(idx);
          irArriba();
        }}
        respondidas={respondidas}
        totalObligatorias={totalObligatorias}
      />

      <form onSubmit={enviar} noValidate className="space-y-4">
        {pasoActualId === 'generales' && (
          <>
            <GrupoFormulario titulo="Datos generales">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {select('edad', 'Edad actual', EDADES)}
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
              </div>
            </GrupoFormulario>

            <GrupoFormulario titulo="Formación de posgrado y actualización">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {select(
                  'formacion_complementaria',
                  'Posterior a sus estudios de pregrado, ¿ha realizado o cursa algún programa de formación complementaria?',
                  SI_NO
                )}
                {b.formacion_complementaria === 'Sí' && (
                  <>
                    {select('nivel_realizado', 'Nivel del programa de mayor grado cursado', NIVELES_POSGRADO)}
                    {select('lugar_realizado', 'Institución donde lo cursó', LUGARES_POSGRADO)}
                    {select('financiamiento', 'Fuente de financiamiento', FINANCIAMIENTOS)}
                    <CampoTexto
                      id="tit-programa"
                      etiqueta="Nombre del programa (opcional)"
                      valor={b.programa}
                      onCambiar={(v) => set('programa', v)}
                      error={errores.programa}
                    />
                  </>
                )}
                {select('interes_posgrado', '¿Estaría interesado en realizar estudios de posgrado en Ingeniería de Sistemas?', SI_NO)}
                {b.interes_posgrado === 'Sí' && (
                  <>
                    {select('area_interes', 'Área de interés', AREAS_POSGRADO)}
                    {select('institucion_preferida', 'Organización educativa preferida', INSTITUCIONES_PREFERIDAS)}
                  </>
                )}
              </div>
              {likert(
                'opinion_posgrado_fcyt',
                '¿Considera que existen programas de posgrado ofertados en la Dirección de Posgrado de la FCyT afines a un Ingeniero de Sistemas?'
              )}
            </GrupoFormulario>
          </>
        )}

        {pasoActualId === 'laboral' && (
          <>
            <GrupoFormulario titulo="Vida profesional">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <CampoTexto
                  id="tit-vida"
                  etiqueta="Años de vida profesional hasta la fecha"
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
              {select('situacion_laboral', 'Situación laboral actual', SITUACIONES_LABORALES)}
            </GrupoFormulario>

            {asalariado && (
              <GrupoFormulario titulo="Empleo actual en organización">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <CampoTexto
                    id="tit-empresa"
                    etiqueta="Nombre de la empresa u organización (opcional)"
                    valor={b.empresa}
                    onCambiar={(v) => set('empresa', v)}
                    error={errores.empresa}
                  />
                  {select('sector', 'Sector', SECTORES)}
                  {select('rubro', 'Rubro de la organización', RUBROS_TITULADO)}
                  {select('departamento', 'Departamento donde trabaja', DEPARTAMENTOS, false)}
                  {select('cargo', 'Cargo que desempeña', CARGOS_TITULADO)}
                  {select('remuneracion', 'Remuneración promedio mensual', REMUNERACIONES)}
                  {select('antiguedad_trabajo', 'Antigüedad en el trabajo actual', ANTIGUEDADES)}
                  {select('medio_obtencion', 'Medio por el que obtuvo el empleo', MEDIOS_OBTENCION)}
                </div>
                <CampoCasillas
                  etiqueta="Áreas dentro de la organización donde desarrolla sus actividades"
                  opciones={ACTIVIDADES}
                  seleccion={b.actividades}
                  onCambiar={(v) => set('actividades', v)}
                />
                {likert('pertinencia_labores', 'En su actual puesto, las labores que desempeña son pertinentes a su formación como Ingeniero de Sistemas')}
              </GrupoFormulario>
            )}

            {emprende && (
              <GrupoFormulario titulo="Emprendimiento propio">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {select('origen_emprendimiento', 'Origen del emprendimiento', ORIGENES_EMPRENDIMIENTO)}
                  {select('entregable_negocio', 'Tipo de entregable del negocio', ENTREGABLES_NEGOCIO)}
                  {select('financiamiento_negocio', '¿Requirió financiamiento externo?', FINANCIAMIENTOS_NEGOCIO)}
                  {select('satisfaccion_negocio', 'Satisfacción con el rendimiento actual del negocio', SATISFACCIONES_NEGOCIO)}
                  {select('importancia_formacion_negocio', 'Importancia de la formación en Sistemas para emprender', IMPORTANCIAS_FORMACION)}
                </div>
              </GrupoFormulario>
            )}

            {noTrabaja && (
              <GrupoFormulario titulo="Situación sin empleo">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {select('razon_no_trabaja', 'Razón principal por la que actualmente no trabaja en el área', RAZONES_NO_TRABAJA)}
                  {select('trabajo_previo_sistemas', '¿Ha tenido algún trabajo antes en el área de sistemas?', SI_NO)}
                </div>
              </GrupoFormulario>
            )}

            {(asalariado || emprende || tuvoEmpleo) && (
              <GrupoFormulario titulo="Trayectoria laboral">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(asalariado || emprende) && select('primer_empleo', '¿El trabajo que ejerce actualmente es su primer empleo?', SI_NO, false)}
                  {select('tiempo_primer_empleo', 'Tiempo para conseguir el primer empleo tras titularse', TIEMPOS_PRIMER_EMPLEO, asalariado || tuvoEmpleo)}
                  {select('numero_empleos', 'Número de empleos desempeñados desde la titulación', NUMERO_EMPLEOS, tuvoEmpleo)}
                </div>
              </GrupoFormulario>
            )}
          </>
        )}

        {pasoActualId === 'valoracion' && (
          <>
            <GrupoFormulario titulo="Valoración global de la Carrera">
              {likert('satisfaccion_global', 'Grado de satisfacción global con la formación recibida en la Carrera de Ingeniería de Sistemas')}
              {likert('concordancia_formacion', 'Concordancia entre la formación profesional recibida y los requerimientos del mercado laboral')}
              <CampoCasillas
                etiqueta="Aspectos de la Carrera que le resultaron de bastante utilidad"
                opciones={ASPECTOS_UTILES}
                seleccion={b.aspectos_utiles}
                onCambiar={(v) => set('aspectos_utiles', v)}
              />
              <CampoCasillas
                etiqueta="Aspectos de la Carrera que considera que pueden mejorarse"
                opciones={ASPECTOS_MEJORAR}
                seleccion={b.aspectos_mejorar}
                onCambiar={(v) => set('aspectos_mejorar', v)}
              />
            </GrupoFormulario>

            <GrupoFormulario titulo="Asignaturas del plan de estudios">
              <CampoCasillas
                etiqueta={`Asignaturas que le brindaron una ventaja competitiva (${b.asignaturas_ventaja.length} seleccionadas)`}
                opciones={ASIGNATURAS_VENTAJA}
                seleccion={b.asignaturas_ventaja}
                onCambiar={(v) => set('asignaturas_ventaja', v)}
                etiquetaOpcion={etiquetaAsignatura}
              />
              <CampoCasillas
                etiqueta={`Asignaturas de poca utilidad en su vida profesional (${b.asignaturas_no_utiles.length} seleccionadas)`}
                opciones={ASIGNATURAS_NO_UTILES}
                seleccion={b.asignaturas_no_utiles}
                onCambiar={(v) => set('asignaturas_no_utiles', v)}
                etiquetaOpcion={etiquetaAsignatura}
              />
            </GrupoFormulario>
          </>
        )}

        {pasoActualId === 'red' && (
          <>
            <GrupoFormulario titulo="Red de contactos de la Carrera">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {select(
                  'red_contactos',
                  '¿Le interesaría formar parte de una red de contactos oficial de la Carrera para compartir experiencias y ofertas laborales?',
                  SI_NO,
                  false
                )}
              </div>
              {b.red_contactos === 'Sí' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <CampoTexto
                    id="tit-telefono"
                    etiqueta="Número telefónico / WhatsApp (opcional)"
                    valor={b.telefono}
                    onCambiar={(v) => set('telefono', v)}
                    error={errores.telefono}
                  />
                  <CampoTexto
                    id="tit-linkedin"
                    etiqueta="Enlace de LinkedIn (opcional)"
                    valor={b.linkedin}
                    onCambiar={(v) => set('linkedin', v)}
                    error={errores.linkedin}
                  />
                </div>
              )}
            </GrupoFormulario>

            <BloquePrivacidad prefijo="tit" valor={envio} onCambiar={setEnvio} errores={errores} />
          </>
        )}

        <PiePasos
          pasoActual={paso}
          totalPasos={PASOS.length}
          enviando={enviando}
          onAnterior={anterior}
          onSiguiente={siguiente}
          onLimpiar={limpiarTodo}
        />
      </form>
    </div>
  );
};
