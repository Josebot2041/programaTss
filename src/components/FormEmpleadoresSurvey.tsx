import React, { useMemo, useState } from 'react';
import { Empleador } from '../types';
import { AFIRMACIONES_EMPLEADORES } from '../data/strategicPlan';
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
import { Nota } from './ui/Estructura';
import { BannerEncuesta, BarraProgresoPasos, MatrizLikert, PiePasos, useBorradorLocal, type PasoEncuesta } from './ui/EncuestaWizard';
import { CampoCasillas, CampoSelect, CampoTexto, GrupoFormulario } from './ui/Formulario';

interface FormEmpleadoresSurveyProps {
  /** Guarda la encuesta en la base (API) y devuelve el registro guardado o los errores. */
  onGuardarEmpleador: (borrador: BorradorEmpleador, envio: DatosEnvio) => Promise<ResultadoGuardado<Empleador>>;
  onNavigateToAnalytics: () => void;
  idsExistentes: string[];
  /** Hay un usuario con sesión: solo entonces se ofrece el enlace al panel (A13). */
  conSesion?: boolean;
}

const PASOS: PasoEncuesta[] = [
  { id: 'organizacion', titulo: 'Información de la organización' },
  { id: 'empleabilidad', titulo: 'Empleabilidad y requerimientos' },
  { id: 'perfil', titulo: 'Formación y perfil profesional' },
  { id: 'relacion', titulo: 'Relación con la Carrera y envío' }
];

const CAMPOS_POR_PASO: Record<string, Array<keyof BorradorEmpleador>> = {
  organizacion: ['organizacion', 'tipo', 'tamano', 'rubro'],
  empleabilidad: [
    'contrato_5_anios',
    'posibilidad_contratacion',
    'nivel_demandado',
    'medio_convocatoria',
    'cargos',
    'tendencias',
    'herramientas',
    'habilidades'
  ],
  perfil: ['items_likert'],
  relacion: ['items_likert']
};

const AFIRMACIONES_PERFIL = AFIRMACIONES_EMPLEADORES.filter((a) => a.numero <= 10);
const AFIRMACIONES_RELACION = AFIRMACIONES_EMPLEADORES.filter((a) => a.numero > 10);

export const FormEmpleadoresSurvey: React.FC<FormEmpleadoresSurveyProps> = ({
  onGuardarEmpleador,
  onNavigateToAnalytics,
  idsExistentes,
  conSesion = false
}) => {
  const [b, setB, limpiarBorrador] = useBorradorLocal<BorradorEmpleador>('encuesta:empleadores:v2', BORRADOR_EMPLEADOR_VACIO);
  const [paso, setPaso] = useState(0);
  const [envio, setEnvio] = useState<DatosEnvio>(ENVIO_VACIO);
  const [errores, setErrores] = useState<Errores>({});
  const [guardado, setGuardado] = useState<string>('');
  const [enviando, setEnviando] = useState<boolean>(false);
  const [errorEnvio, setErrorEnvio] = useState<string>('');

  const set = <K extends keyof BorradorEmpleador>(campo: K, valor: BorradorEmpleador[K]) => {
    setB((prev) => ({ ...prev, [campo]: valor }));
    setErrores((prev) => {
      if (!prev[campo as string]) return prev;
      const copia = { ...prev };
      delete copia[campo as string];
      return copia;
    });
  };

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

  const respondidas = Object.keys(b.items_likert).length;
  const { respondidasOblig, totalObligatorias } = useMemo(() => {
    const req: Array<keyof BorradorEmpleador> = [
      'organizacion',
      'tipo',
      'tamano',
      'rubro',
      'contrato_5_anios',
      'posibilidad_contratacion',
      'nivel_demandado'
    ];
    const llenas = req.filter((c) => String(b[c]).trim() !== '').length + respondidas;
    return { respondidasOblig: llenas, totalObligatorias: req.length + AFIRMACIONES_EMPLEADORES.length };
  }, [b, respondidas]);

  const irArriba = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  const siguiente = () => {
    const r = validarEmpleador(b, siguienteId(idsExistentes));
    const pasoId = PASOS[paso].id;
    const camposPaso = new Set<string>(CAMPOS_POR_PASO[pasoId]);
    const erroresPaso: Errores = {};
    for (const [k, v] of Object.entries(r.errores)) {
      if (camposPaso.has(k)) {
        if (k === 'items_likert' && pasoId === 'perfil') {
          const faltanPerfil = AFIRMACIONES_PERFIL.filter((af) => b.items_likert[af.id] === undefined).length;
          if (faltanPerfil > 0) {
            erroresPaso.items_likert = `Faltan ${faltanPerfil} de ${AFIRMACIONES_PERFIL.length} afirmaciones en esta sección (puede elegir «No sabe»).`;
          }
        } else {
          erroresPaso[k] = v;
        }
      }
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
    const r = validarEmpleador(b, siguienteId(idsExistentes));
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
    const resultado = await onGuardarEmpleador(b, envio);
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
        titulo="Encuesta a empleadores"
        parrafos={[
          'La Carrera de Ingeniería de Sistemas de la Facultad de Ciencias y Tecnología (UMSS), en el marco de su proceso de Autoevaluación Académica, desarrolla la etapa de recopilación de información primaria mediante la aplicación del presente cuestionario dirigido a empleadores de profesionales titulados de la Carrera.',
          'El objetivo de esta encuesta es conocer la percepción del sector empleador respecto al desempeño profesional, competencias, capacidades y formación académica de los Ingenieros de Sistemas titulados por la Universidad Mayor de San Simón, con la finalidad de identificar fortalezas y oportunidades de mejora en el proceso formativo de la Carrera.'
        ]}
        nota="La información proporcionada será utilizada exclusivamente con fines académicos e institucionales, garantizando la confidencialidad de las respuestas: los resultados se presentan solo de forma agregada y los datos de contacto no se publican."
      />

      {guardado && (
        <Nota>
          Gracias por su participación: se registró su encuesta (n.º {guardado}). Queda pendiente de revisión antes de sumarse al estudio.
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

      <BarraProgresoPasos
        pasos={PASOS}
        pasoActual={paso}
        onIrAPaso={(idx) => {
          setPaso(idx);
          irArriba();
        }}
        respondidas={respondidasOblig}
        totalObligatorias={totalObligatorias}
      />

      <form onSubmit={enviar} noValidate className="space-y-4">
        {pasoActualId === 'organizacion' && (
          <GrupoFormulario titulo="Información de la organización">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <CampoTexto
                  id="emp-organizacion"
                  etiqueta="1. Nombre de la empresa o institución"
                  obligatorio
                  valor={b.organizacion}
                  onCambiar={(v) => set('organizacion', v)}
                  error={errores.organizacion}
                />
              </div>
              {select('tipo', '2. Tipo de organización', TIPOS_ORGANIZACION)}
              {select('tamano', '3. Tamaño de la organización', TAMANOS_EMPRESA)}
              <div className="sm:col-span-2">
                {select('rubro', '4. Rubro o sector principal de la organización', RUBROS_EMPLEADOR)}
              </div>
            </div>
          </GrupoFormulario>
        )}

        {pasoActualId === 'empleabilidad' && (
          <>
            <GrupoFormulario titulo="Empleabilidad y contratación">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {select('contrato_5_anios', '5. ¿Contrató ingenieros de sistemas en los últimos 5 años?', SI_NO)}
                {select('posibilidad_contratacion', '6. Posibilidad de incorporar ingenieros de sistemas en próximos años', POSIBILIDADES_CONTRATACION)}
                {select('nivel_demandado', '7. Nivel de formación académica exigido', NIVELES_DEMANDADOS)}
                {select('medio_convocatoria', '8. Medio de convocatoria profesional', MEDIOS_CONVOCATORIA, false)}
              </div>
              <CampoCasillas
                etiqueta="9. Cargos que desempeñan los titulados en su organización"
                opciones={CARGOS_EMPLEADOR}
                seleccion={b.cargos}
                onCambiar={(v) => set('cargos', v)}
              />
            </GrupoFormulario>

            <GrupoFormulario titulo="Tecnologías, herramientas y competencias">
              <CampoTexto
                id="emp-tendencias"
                etiqueta="10. Nuevas áreas de conocimiento, tecnologías o tendencias emergentes importantes para la formación"
                multilinea
                valor={b.tendencias}
                onCambiar={(v) => set('tendencias', v)}
                error={errores.tendencias}
              />
              <CampoTexto
                id="emp-herramientas"
                etiqueta="11. Nuevas herramientas tecnológicas (software, plataformas o entornos) que debería manejar el titulado"
                multilinea
                valor={b.herramientas}
                onCambiar={(v) => set('herramientas', v)}
                error={errores.herramientas}
              />
              <CampoTexto
                id="emp-habilidades"
                etiqueta="12. Habilidades, competencias y destrezas fundamentales para el mercado laboral"
                multilinea
                valor={b.habilidades}
                onCambiar={(v) => set('habilidades', v)}
                error={errores.habilidades}
              />
            </GrupoFormulario>
          </>
        )}

        {pasoActualId === 'perfil' && (
          <GrupoFormulario titulo={`Formación y perfil profesional (${respondidas} de ${AFIRMACIONES_EMPLEADORES.length} afirmaciones respondidas)`}>
            {errores.items_likert && <p className="text-xs text-resalte">{errores.items_likert}</p>}
            <MatrizLikert
              titulo="Valoración de competencias, desempeño y confianza"
              descripcion="Seleccione su grado de acuerdo con cada afirmación sobre los titulados de Ingeniería de Sistemas (UMSS)."
              filas={AFIRMACIONES_PERFIL.map((af) => ({ id: af.id, etiqueta: `${af.numero}. ${af.texto}` }))}
              opciones={LIKERT_EMPLEADOR}
              valores={b.items_likert}
              onCambiar={(id, v) => set('items_likert', { ...b.items_likert, [id]: v })}
            />
          </GrupoFormulario>
        )}

        {pasoActualId === 'relacion' && (
          <>
            <GrupoFormulario titulo={`Relación de la Carrera con la organización (${respondidas} de ${AFIRMACIONES_EMPLEADORES.length} afirmaciones respondidas)`}>
              {errores.items_likert && <p className="text-xs text-resalte">{errores.items_likert}</p>}
              <MatrizLikert
                titulo="Vinculación, retroalimentación y mejora continua"
                descripcion="Indique su experiencia respecto a la vinculación entre la Carrera y su organización."
                filas={AFIRMACIONES_RELACION.map((af) => ({ id: af.id, etiqueta: `${af.numero}. ${af.texto}` }))}
                opciones={LIKERT_EMPLEADOR}
                valores={b.items_likert}
                onCambiar={(id, v) => set('items_likert', { ...b.items_likert, [id]: v })}
              />
            </GrupoFormulario>

            <BloquePrivacidad prefijo="emp" valor={envio} onCambiar={setEnvio} errores={errores} />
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
