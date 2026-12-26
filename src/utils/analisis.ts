/**
 * Análisis de cada historia de usuario sobre los registros cargados.
 * Usa las funciones puras de `estadistica.ts` y las categorías de `catalogos.ts`.
 */

import {
  ACTIVIDADES,
  ANTIGUEDADES,
  AREAS_POSGRADO,
  ASIGNATURAS_NO_UTILES,
  ASIGNATURAS_VENTAJA,
  ASPECTOS_MEJORAR,
  ASPECTOS_UTILES,
  CARGOS_EMPLEADOR,
  CARGOS_TITULADO,
  DEPARTAMENTOS,
  EDADES,
  FINANCIAMIENTOS,
  FINANCIAMIENTOS_NEGOCIO,
  GENEROS,
  IMPORTANCIAS_FORMACION,
  INSTITUCIONES_PREFERIDAS,
  LIKERT_TITULADOS,
  LUGARES_POSGRADO,
  MEDIOS_CONVOCATORIA,
  MEDIOS_OBTENCION,
  NIVELES_DEMANDADOS,
  NIVELES_POSGRADO,
  NUMERO_EMPLEOS,
  ORIGENES_EMPRENDIMIENTO,
  POSIBILIDADES_CONTRATACION,
  RAZONES_NO_TRABAJA,
  REMUNERACIONES,
  REMUNERACIONES_ALTAS,
  RUBROS_EMPLEADOR,
  RUBROS_TITULADO,
  SATISFACCIONES_NEGOCIO,
  SECTORES,
  SEGMENTOS,
  SI_NO,
  SITUACIONES_LABORALES,
  TAMANOS_EMPRESA,
  TIEMPOS_PRIMER_EMPLEO,
  TIPOS_ORGANIZACION,
  type NivelPosgrado,
  type Financiamiento,
  type Remuneracion
} from '../data/catalogos';
import { DIMENSIONES_EMPLEADORES } from '../data/strategicPlan';
import type { Empleador, Titulado } from '../types';
import {
  compararIndices,
  concentracionPrincipales,
  descriptivos,
  estadisticosLikert,
  evaluarConcentracion,
  frecuencias,
  frecuenciasMultiples,
  indiceAcuerdo,
  tablaCruzada,
  type Concentracion,
  type Descriptivos,
  type EstadisticosLikert,
  type IndiceAcuerdo,
  type NivelAlerta,
  type SemaforoBrecha,
  type TablaCruzada,
  type TablaFrecuencias
} from './estadistica';
import { clasificarRespuestas, TEMAS_HABILIDADES, TEMAS_TECNOLOGIA } from './textoAbierto';

// ---------------------------------------------------------------------------
// HU1: años de vida profesional y segmentación
// ---------------------------------------------------------------------------

export interface AnalisisVidaProfesional {
  general: Descriptivos | null;
  junior: Descriptivos | null;
  consolidado: Descriptivos | null;
  /** Titulados sin dato de años de vida profesional. */
  sinDato: number;
}

export function analizarVidaProfesional(titulados: Titulado[]): AnalisisVidaProfesional {
  const anios = (lista: Titulado[]) =>
    lista.map((t) => t.anios_vida_profesional).filter((v): v is number => v !== undefined);
  return {
    general: descriptivos(anios(titulados)),
    junior: descriptivos(anios(titulados.filter((t) => t.segmento === 'Junior (< 5 años)'))),
    consolidado: descriptivos(anios(titulados.filter((t) => t.segmento === 'Consolidado (≥ 5 años)'))),
    sinDato: titulados.filter((t) => t.anios_vida_profesional === undefined).length
  };
}

/** Proporción de un subconjunto: n de total. */
export interface Proporcion {
  n: number;
  total: number;
  porcentaje: number;
}

const proporcion = (n: number, total: number): Proporcion => ({ n, total, porcentaje: total > 0 ? (100 * n) / total : 0 });

export interface AnalisisDesempleo {
  /** Tiempo cesante de todos los titulados con dato válido, incluidos los ceros. */
  tiempoCesante: Descriptivos | null;
  /** Σ años desempleado / Σ años de vida profesional × 100 (filas con ambos datos y vida > 0). */
  tasaSobreTrayectoria: number | null;
  /** Nunca estuvo desempleado (0 años), sobre quienes respondieron. */
  nuncaDesempleado: Proporcion;
  /** Acumula menos de un año sin empleo, sobre quienes respondieron. */
  menosDeUnAnio: Proporcion;
}

export function analizarDesempleo(titulados: Titulado[]): AnalisisDesempleo {
  const anios = titulados.map((t) => t.anios_desempleado).filter((v): v is number => v !== undefined);
  const conAmbos = titulados.filter(
    (t) => t.anios_desempleado !== undefined && t.anios_vida_profesional !== undefined && t.anios_vida_profesional > 0
  );
  const sumaDesempleo = conAmbos.reduce((s, t) => s + (t.anios_desempleado ?? 0), 0);
  const sumaVida = conAmbos.reduce((s, t) => s + (t.anios_vida_profesional ?? 0), 0);
  return {
    tiempoCesante: descriptivos(anios),
    tasaSobreTrayectoria: sumaVida > 0 ? (100 * sumaDesempleo) / sumaVida : null,
    nuncaDesempleado: proporcion(anios.filter((v) => v === 0).length, anios.length),
    menosDeUnAnio: proporcion(anios.filter((v) => v < 1).length, anios.length)
  };
}

// ---------------------------------------------------------------------------
// Perfil general
// ---------------------------------------------------------------------------

export function analizarPerfil(titulados: Titulado[]) {
  return {
    edades: frecuencias(titulados.map((t) => t.edad), EDADES),
    generos: frecuencias(titulados.map((t) => t.genero), GENEROS)
  };
}

// ---------------------------------------------------------------------------
// HU2: demanda de posgrado
// ---------------------------------------------------------------------------

/** Umbral de la alerta de concentración de HU2 (porcentaje de las 2 áreas principales). */
export const UMBRAL_CONCENTRACION = 70;

export interface AnalisisDemandaPosgrado {
  /** interes_posgrado = "Sí" sobre quienes respondieron la pregunta (es la p del escenario A). */
  interesados: Proporcion;
  areas: TablaFrecuencias<(typeof AREAS_POSGRADO)[number]>;
  concentracionAreas: Concentracion;
  /** La alerta se aplica al área de interés (decisión del grupo). */
  alertaAreas: NivelAlerta;
  instituciones: TablaFrecuencias<(typeof INSTITUCIONES_PREFERIDAS)[number]>;
  /** Titulados que ya cursaron formación complementaria de posgrado. */
  cursaron: Proporcion;
  niveles: TablaFrecuencias<NivelPosgrado>;
  /** Solo informativo: concentración de los 2 niveles de posgrado más cursados. */
  concentracionNiveles: Concentracion;
  lugares: TablaFrecuencias<(typeof LUGARES_POSGRADO)[number]>;
  financiamientos: TablaFrecuencias<Financiamiento>;
  /** Con beca parcial o total, sobre quienes informaron el financiamiento. */
  conBeca: Proporcion;
}

export function analizarDemandaPosgrado(titulados: Titulado[]): AnalisisDemandaPosgrado {
  const areas = frecuencias(titulados.map((t) => t.area_interes), AREAS_POSGRADO);
  const niveles = frecuencias(titulados.map((t) => t.nivel_realizado), NIVELES_POSGRADO);
  const financiamientos = frecuencias(titulados.map((t) => t.financiamiento), FINANCIAMIENTOS);
  const concentracionAreas = concentracionPrincipales(areas, 2);
  const respondieron = titulados.filter((t) => t.interes_posgrado !== undefined);
  const propios = financiamientos.filas.find((f) => f.categoria === 'Recursos propios')?.n ?? 0;
  return {
    interesados: proporcion(respondieron.filter((t) => t.interes_posgrado === 'Sí').length, respondieron.length),
    areas,
    concentracionAreas,
    alertaAreas: evaluarConcentracion(concentracionAreas.porcentaje, UMBRAL_CONCENTRACION),
    instituciones: frecuencias(titulados.map((t) => t.institucion_preferida), INSTITUCIONES_PREFERIDAS),
    cursaron: proporcion(titulados.filter((t) => t.formacion_complementaria === 'Sí').length, titulados.length),
    niveles,
    concentracionNiveles: concentracionPrincipales(niveles, 2),
    lugares: frecuencias(titulados.map((t) => t.lugar_realizado), LUGARES_POSGRADO),
    financiamientos,
    conBeca: proporcion(financiamientos.total - propios, financiamientos.total)
  };
}

// ---------------------------------------------------------------------------
// HU3: tablas cruzadas del informe
// ---------------------------------------------------------------------------

/** Agrupación del informe para el nivel del programa realizado. */
export const GRUPOS_NIVEL_HU3 = ['Diplomado', 'Especialidad / Maestría / Doctorado'] as const;
/** Agrupación del informe para la fuente de financiamiento. */
export const GRUPOS_FINANCIAMIENTO_HU3 = ['Recursos propios', 'Beca (parcial o total)'] as const;

export function grupoNivelHU3(nivel: NivelPosgrado | undefined): (typeof GRUPOS_NIVEL_HU3)[number] | undefined {
  if (nivel === undefined) return undefined;
  return nivel === 'Diplomado' ? 'Diplomado' : 'Especialidad / Maestría / Doctorado';
}

export function grupoFinanciamientoHU3(
  financiamiento: Financiamiento | undefined
): (typeof GRUPOS_FINANCIAMIENTO_HU3)[number] | undefined {
  if (financiamiento === undefined) return undefined;
  return financiamiento === 'Recursos propios' ? 'Recursos propios' : 'Beca (parcial o total)';
}

/** HU3: nivel del programa realizado (agrupado) × fuente de financiamiento (agrupada). */
export function tablaNivelFinanciamiento(titulados: Titulado[]): TablaCruzada {
  return tablaCruzada(
    titulados,
    (t) => grupoNivelHU3(t.nivel_realizado),
    (t) => grupoFinanciamientoHU3(t.financiamiento),
    GRUPOS_NIVEL_HU3,
    GRUPOS_FINANCIAMIENTO_HU3,
    false
  );
}

export const GRUPOS_REMUNERACION = ['≤ Bs. 7 000', '> Bs. 7 000'] as const;

export function grupoRemuneracion(r: Remuneracion | undefined): (typeof GRUPOS_REMUNERACION)[number] | undefined {
  if (r === undefined) return undefined;
  return REMUNERACIONES_ALTAS.includes(r) ? '> Bs. 7 000' : '≤ Bs. 7 000';
}

/** Sector (privado / público) × remuneración (≤ / > Bs. 7 000). */
export function tablaSectorRemuneracion(titulados: Titulado[]): TablaCruzada {
  return tablaCruzada(titulados, (t) => t.sector, (t) => grupoRemuneracion(t.remuneracion), SECTORES, GRUPOS_REMUNERACION, false);
}

export const GRUPOS_EDAD = ['30 años o menos', 'Más de 30 años'] as const;

export function grupoEdad(edad: Titulado['edad']): (typeof GRUPOS_EDAD)[number] {
  return edad === '31 - 34 años' || edad === '35 años o más' ? 'Más de 30 años' : '30 años o menos';
}

/** Edad (≤ 30 / > 30 años) × formación complementaria realizada. */
export function tablaEdadFormacion(titulados: Titulado[]): TablaCruzada {
  return tablaCruzada(titulados, (t) => grupoEdad(t.edad), (t) => t.formacion_complementaria, GRUPOS_EDAD, ['Sí', 'No'] as const, false);
}

export const GRUPOS_INSTITUCION = ['UMSS (FCyT o EUPG)', 'Universidad internacional', 'Otra nacional u otra'] as const;

export function grupoInstitucion(i: Titulado['institucion_preferida']): (typeof GRUPOS_INSTITUCION)[number] | undefined {
  if (i === undefined) return undefined;
  if (i === 'Posgrado FCyT' || i === 'EUPG') return 'UMSS (FCyT o EUPG)';
  if (i === 'Univ. internacionales') return 'Universidad internacional';
  return 'Otra nacional u otra';
}

/** Área de interés × institución preferida (agrupada en UMSS / internacional / otra). */
export function tablaAreaInstitucion(titulados: Titulado[]): TablaCruzada {
  return tablaCruzada(titulados, (t) => t.area_interes, (t) => grupoInstitucion(t.institucion_preferida), AREAS_POSGRADO, GRUPOS_INSTITUCION, false);
}

const AREAS_PRUEBA = ['IA', 'Ingeniería de Software', 'Redes de Datos y Seguridad', 'Base de Datos o Robótica'] as const;

/** Para la prueba chi-cuadrado se agrupan Base de Datos y Robótica (pocas respuestas), como en el informe. */
export function tablaAreaInstitucionPrueba(titulados: Titulado[]): TablaCruzada {
  return tablaCruzada(
    titulados,
    (t) => (t.area_interes === 'Base de Datos' || t.area_interes === 'Robótica' ? 'Base de Datos o Robótica' : t.area_interes),
    (t) => grupoInstitucion(t.institucion_preferida),
    AREAS_PRUEBA,
    GRUPOS_INSTITUCION,
    false
  );
}

export interface DefinicionPrueba {
  id: string;
  /** Nombre corto para selectores. */
  nombre: string;
  relacion: string;
  variableFilas: string;
  variableColumnas: string;
  /** Población sobre la que se cruza (para la fuente). */
  poblacion: string;
  construir: (titulados: Titulado[]) => TablaCruzada;
}

/** Pruebas de independencia de la Tabla 4 del informe. */
export const PRUEBAS_INDEPENDENCIA: DefinicionPrueba[] = [
  {
    id: 'nivel-financiamiento',
    nombre: 'Nivel × financiamiento',
    relacion: 'Nivel del programa × fuente de financiamiento',
    variableFilas: 'Nivel del programa',
    variableColumnas: 'Financiamiento',
    poblacion: 'titulados que cursaron un posgrado',
    construir: tablaNivelFinanciamiento
  },
  {
    id: 'area-institucion',
    nombre: 'Área × institución',
    relacion: 'Área de interés × institución preferida',
    variableFilas: 'Área de interés',
    variableColumnas: 'Institución preferida',
    poblacion: 'titulados interesados en un posgrado',
    construir: tablaAreaInstitucionPrueba
  },
  {
    id: 'edad-formacion',
    nombre: 'Edad × formación',
    relacion: 'Edad × formación complementaria realizada',
    variableFilas: 'Edad',
    variableColumnas: 'Cursó un posgrado',
    poblacion: 'encuesta a titulados',
    construir: tablaEdadFormacion
  },
  {
    id: 'sector-remuneracion',
    nombre: 'Sector × remuneración',
    relacion: 'Sector × remuneración mensual',
    variableFilas: 'Sector',
    variableColumnas: 'Remuneración',
    poblacion: 'titulados que trabajan e informaron su remuneración',
    construir: tablaSectorRemuneracion
  }
];

// ---------------------------------------------------------------------------
// HU4: valoración de la formación por los titulados (escala 1–4)
// ---------------------------------------------------------------------------

export const ITEMS_VALORACION_TITULADOS = [
  { campo: 'satisfaccion_global', texto: 'Satisfacción global con la formación recibida' },
  { campo: 'concordancia_formacion', texto: 'Concordancia entre la formación y los requerimientos laborales' },
  { campo: 'pertinencia_labores', texto: 'Labores actuales pertinentes a la formación recibida (solo quienes trabajan)' },
  { campo: 'opinion_posgrado_fcyt', texto: 'Existen posgrados afines en la Dirección de Posgrado FCyT' }
] as const;

export type CampoValoracion = (typeof ITEMS_VALORACION_TITULADOS)[number]['campo'];

export interface ValoracionItem {
  campo: CampoValoracion;
  texto: string;
  estadisticos: EstadisticosLikert | null;
}

export function analizarValoracionTitulados(titulados: Titulado[]): ValoracionItem[] {
  return ITEMS_VALORACION_TITULADOS.map(({ campo, texto }) => ({
    campo,
    texto,
    estadisticos: estadisticosLikert(titulados.map((t) => t[campo]))
  }));
}

/** Aspectos de la formación y asignaturas (selección múltiple, % sobre todos los titulados). */
export function analizarAspectosFormacion(titulados: Titulado[]) {
  const base = titulados.length;
  return {
    utiles: frecuenciasMultiples(titulados.map((t) => t.aspectos_utiles), base, ASPECTOS_UTILES),
    mejorar: frecuenciasMultiples(titulados.map((t) => t.aspectos_mejorar), base, ASPECTOS_MEJORAR),
    asignaturasVentaja: frecuenciasMultiples(titulados.map((t) => t.asignaturas_ventaja), base, ASIGNATURAS_VENTAJA),
    asignaturasNoUtiles: frecuenciasMultiples(titulados.map((t) => t.asignaturas_no_utiles), base, ASIGNATURAS_NO_UTILES)
  };
}

// ---------------------------------------------------------------------------
// Mercado laboral: titulados
// ---------------------------------------------------------------------------

export function analizarMercadoTitulados(titulados: Titulado[]) {
  const situaciones = frecuencias(titulados.map((t) => t.situacion_laboral), SITUACIONES_LABORALES);
  const ocupados = titulados.filter((t) => t.situacion_laboral !== 'No trabaja');
  const enOrganizacion = titulados.filter((t) => t.situacion_laboral === 'Trabaja en una organización');
  const tiempos = frecuencias(titulados.map((t) => t.tiempo_primer_empleo), TIEMPOS_PRIMER_EMPLEO);
  const rapidos = tiempos.filas
    .filter((f) => ['Ya trabajaba antes de titularse', 'Menos de 1 mes', 'Entre 1 - 4 meses'].includes(f.categoria))
    .reduce((s, f) => s + f.n, 0);
  const conRemuneracion = titulados.filter((t) => t.remuneracion !== undefined);
  const emprendedores = titulados.filter((t) => t.situacion_laboral === 'Emprendimiento propio');
  const noTrabajan = titulados.filter((t) => t.situacion_laboral === 'No trabaja');
  return {
    situaciones,
    ocupacion: proporcion(ocupados.length, titulados.length),
    sectorEnOrganizacion: frecuencias(enOrganizacion.map((t) => t.sector), SECTORES),
    departamentos: frecuencias(titulados.map((t) => t.departamento), DEPARTAMENTOS),
    rubros: frecuencias(titulados.map((t) => t.rubro), RUBROS_TITULADO),
    cargos: frecuencias(titulados.map((t) => t.cargo), CARGOS_TITULADO),
    tiempos,
    /** Consiguió empleo en 4 meses o menos (incluye a quienes ya trabajaban). */
    insercionRapida: proporcion(rapidos, tiempos.total),
    yaTrabajaba: proporcion(tiempos.filas[0]?.n ?? 0, tiempos.total),
    /** Remuneración dentro de cada sector (porcentajes por sector). */
    remuneracionPorSector: SECTORES.map((sector) => ({
      sector,
      tabla: frecuencias(
        conRemuneracion.filter((t) => t.sector === sector).map((t) => t.remuneracion),
        REMUNERACIONES
      )
    })),
    remuneracionAlta: proporcion(
      conRemuneracion.filter((t) => t.remuneracion !== undefined && REMUNERACIONES_ALTAS.includes(t.remuneracion)).length,
      conRemuneracion.length
    ),
    razonesNoTrabaja: frecuencias(noTrabajan.map((t) => t.razon_no_trabaja), RAZONES_NO_TRABAJA),
    emprendimiento: {
      total: emprendedores.length,
      origen: frecuencias(emprendedores.map((t) => t.origen_emprendimiento), ORIGENES_EMPRENDIMIENTO),
      financiamiento: frecuencias(emprendedores.map((t) => t.financiamiento_negocio), FINANCIAMIENTOS_NEGOCIO),
      satisfaccion: frecuencias(emprendedores.map((t) => t.satisfaccion_negocio), SATISFACCIONES_NEGOCIO),
      importancia: frecuencias(emprendedores.map((t) => t.importancia_formacion_negocio), IMPORTANCIAS_FORMACION)
    }
  };
}

// ---------------------------------------------------------------------------
// Mercado laboral: empleadores
// ---------------------------------------------------------------------------

export function analizarEmpleadores(empleadores: Empleador[]) {
  const posibilidad = frecuencias(empleadores.map((e) => e.posibilidad_contratacion), POSIBILIDADES_CONTRATACION);
  const noPrevista = posibilidad.filas.find((f) => f.categoria === 'No prevista actualmente')?.n ?? 0;
  return {
    tipos: frecuencias(empleadores.map((e) => e.tipo), TIPOS_ORGANIZACION),
    tamanos: frecuencias(empleadores.map((e) => e.tamano), TAMANOS_EMPRESA),
    rubros: frecuencias(empleadores.map((e) => e.rubro), RUBROS_EMPLEADOR),
    contrato5: proporcion(empleadores.filter((e) => e.contrato_5_anios === 'Sí').length, empleadores.filter((e) => e.contrato_5_anios).length),
    posibilidad,
    /** Alta probabilidad o según crecimiento / proyectos. */
    prevenContratar: proporcion(posibilidad.total - noPrevista, posibilidad.total),
    niveles: frecuencias(empleadores.map((e) => e.nivel_demandado), NIVELES_DEMANDADOS),
    medios: frecuencias(empleadores.map((e) => e.medio_convocatoria), MEDIOS_CONVOCATORIA),
    cargos: frecuenciasMultiples(empleadores.map((e) => e.cargos), empleadores.length, CARGOS_EMPLEADOR),
    tecnologias: clasificarRespuestas(empleadores.map((e) => e.tendencias), TEMAS_TECNOLOGIA),
    habilidades: clasificarRespuestas(empleadores.map((e) => e.habilidades), TEMAS_HABILIDADES)
  };
}

// ---------------------------------------------------------------------------
// Empleadores: índice de acuerdo (Ecuación 2) por afirmación y por dimensión
// ---------------------------------------------------------------------------

export const codigoItem = (numero: number) => `item_${String(numero).padStart(2, '0')}`;

export function indicePorItem(empleadores: Empleador[], codigo: string): IndiceAcuerdo {
  return indiceAcuerdo(empleadores.map((e) => e.items_likert[codigo]));
}

export interface IndiceDimension {
  dimension: string;
  afirmaciones: number[];
  porItem: Array<{ numero: number; codigo: string; resultado: IndiceAcuerdo }>;
  /** Promedio de los índices de las afirmaciones de la dimensión (método del informe). */
  indice: number | null;
}

export function indicesPorDimension(empleadores: Empleador[]): IndiceDimension[] {
  return DIMENSIONES_EMPLEADORES.map(({ dimension, afirmaciones }) => {
    const porItem = afirmaciones.map((numero) => {
      const codigo = codigoItem(numero);
      return { numero, codigo, resultado: indicePorItem(empleadores, codigo) };
    });
    const indices = porItem.map((p) => p.resultado.indice).filter((v): v is number => v !== null);
    return {
      dimension,
      afirmaciones,
      porItem,
      indice: indices.length > 0 ? indices.reduce((a, b) => a + b, 0) / indices.length : null
    };
  });
}

// ---------------------------------------------------------------------------
// Explorador libre de variables, frecuencias, cruces 2D/3D y brechas 0-100
// ---------------------------------------------------------------------------

export interface VariableAnalizable<T> {
  id: string;
  nombre: string;
  multiple: boolean;
  categorias: readonly string[];
  obtener?: (r: T) => string | undefined;
  obtenerMultiples?: (r: T) => string[];
}

const likertTexto = (v: 1 | 2 | 3 | 4 | undefined): string | undefined => (v ? LIKERT_TITULADOS[v - 1] : undefined);
const likertAcuerdo = (v: 1 | 2 | 3 | 4 | undefined): string | undefined =>
  v === undefined ? undefined : v >= 3 ? 'De acuerdo' : 'En desacuerdo';

const ACUERDO_2 = ['De acuerdo', 'En desacuerdo'] as const;
const REMUNERACION_2 = ['Hasta Bs. 5.000', 'Más de Bs. 5.000'] as const;
const REMUNERACION_3 = ['Hasta Bs. 5.000', 'Bs. 5.001 - Bs. 10.000', 'Más de Bs. 10.000'] as const;
const NIVEL_2 = ['Diplomado', 'Especialidad, Maestría o Doctorado'] as const;
const FINANCIAMIENTO_2 = ['Recursos propios', 'Beca parcial o total'] as const;

export const VARIABLES_TITULADOS: VariableAnalizable<Titulado>[] = [
  { id: 'edad', nombre: 'Edad', multiple: false, categorias: EDADES, obtener: (t) => t.edad },
  { id: 'genero', nombre: 'Género', multiple: false, categorias: GENEROS, obtener: (t) => t.genero },
  { id: 'segmento', nombre: 'Experiencia (Junior / Consolidado)', multiple: false, categorias: SEGMENTOS, obtener: (t) => t.segmento },
  { id: 'formacion_complementaria', nombre: 'Formación complementaria', multiple: false, categorias: SI_NO, obtener: (t) => t.formacion_complementaria },
  { id: 'nivel_realizado', nombre: 'Nivel del programa cursado', multiple: false, categorias: NIVELES_POSGRADO, obtener: (t) => t.nivel_realizado },
  {
    id: 'nivel_2',
    nombre: 'Nivel del programa (agrupado)',
    multiple: false,
    categorias: NIVEL_2,
    obtener: (t) => (t.nivel_realizado ? (t.nivel_realizado === 'Diplomado' ? 'Diplomado' : 'Especialidad, Maestría o Doctorado') : undefined)
  },
  { id: 'lugar_realizado', nombre: 'Institución donde cursó posgrado', multiple: false, categorias: LUGARES_POSGRADO, obtener: (t) => t.lugar_realizado },
  { id: 'financiamiento', nombre: 'Financiamiento del programa', multiple: false, categorias: FINANCIAMIENTOS, obtener: (t) => t.financiamiento },
  {
    id: 'financiamiento_2',
    nombre: 'Financiamiento (agrupado)',
    multiple: false,
    categorias: FINANCIAMIENTO_2,
    obtener: (t) => (t.financiamiento ? (t.financiamiento === 'Recursos propios' ? 'Recursos propios' : 'Beca parcial o total') : undefined)
  },
  { id: 'interes_posgrado', nombre: 'Interés en posgrado', multiple: false, categorias: SI_NO, obtener: (t) => t.interes_posgrado },
  { id: 'area_interes', nombre: 'Área de posgrado de interés', multiple: false, categorias: AREAS_POSGRADO, obtener: (t) => t.area_interes },
  { id: 'institucion_preferida', nombre: 'Institución preferida para posgrado', multiple: false, categorias: INSTITUCIONES_PREFERIDAS, obtener: (t) => t.institucion_preferida },
  { id: 'opinion_posgrado_fcyt', nombre: 'Posgrado FCyT afín a Sistemas', multiple: false, categorias: LIKERT_TITULADOS, obtener: (t) => likertTexto(t.opinion_posgrado_fcyt) },
  { id: 'situacion_laboral', nombre: 'Situación laboral', multiple: false, categorias: SITUACIONES_LABORALES, obtener: (t) => t.situacion_laboral },
  { id: 'sector', nombre: 'Sector laboral', multiple: false, categorias: SECTORES, obtener: (t) => t.sector },
  { id: 'rubro', nombre: 'Rubro de la organización', multiple: false, categorias: RUBROS_TITULADO, obtener: (t) => t.rubro },
  { id: 'departamento', nombre: 'Departamento', multiple: false, categorias: DEPARTAMENTOS, obtener: (t) => t.departamento },
  { id: 'cargo', nombre: 'Cargo', multiple: false, categorias: CARGOS_TITULADO, obtener: (t) => t.cargo },
  { id: 'antiguedad_trabajo', nombre: 'Antigüedad en el trabajo', multiple: false, categorias: ANTIGUEDADES, obtener: (t) => t.antiguedad_trabajo },
  { id: 'medio_obtencion', nombre: 'Medio de obtención del empleo', multiple: false, categorias: MEDIOS_OBTENCION, obtener: (t) => t.medio_obtencion },
  { id: 'remuneracion', nombre: 'Remuneración mensual', multiple: false, categorias: REMUNERACIONES, obtener: (t) => t.remuneracion },
  {
    id: 'remuneracion_2',
    nombre: 'Remuneración (2 rangos)',
    multiple: false,
    categorias: REMUNERACION_2,
    obtener: (t) =>
      t.remuneracion
        ? ['Menor a Bs. 2.500', 'Entre Bs. 2.500 - Bs. 3.500', 'Entre Bs. 3.501 - Bs. 5.000'].includes(t.remuneracion)
          ? 'Hasta Bs. 5.000'
          : 'Más de Bs. 5.000'
        : undefined
  },
  {
    id: 'remuneracion_3',
    nombre: 'Remuneración (3 rangos)',
    multiple: false,
    categorias: REMUNERACION_3,
    obtener: (t) => {
      if (!t.remuneracion) return undefined;
      if (['Menor a Bs. 2.500', 'Entre Bs. 2.500 - Bs. 3.500', 'Entre Bs. 3.501 - Bs. 5.000'].includes(t.remuneracion)) return 'Hasta Bs. 5.000';
      if (['Entre Bs. 5.001 - Bs. 7.000', 'Entre Bs. 7.001 - Bs. 10.000'].includes(t.remuneracion)) return 'Bs. 5.001 - Bs. 10.000';
      return 'Más de Bs. 10.000';
    }
  },
  { id: 'pertinencia_labores', nombre: 'Pertinencia del trabajo', multiple: false, categorias: LIKERT_TITULADOS, obtener: (t) => likertTexto(t.pertinencia_labores) },
  { id: 'pertinencia_2', nombre: 'Pertinencia (agrupada)', multiple: false, categorias: ACUERDO_2, obtener: (t) => likertAcuerdo(t.pertinencia_labores) },
  { id: 'tiempo_primer_empleo', nombre: 'Tiempo al primer empleo', multiple: false, categorias: TIEMPOS_PRIMER_EMPLEO, obtener: (t) => t.tiempo_primer_empleo },
  { id: 'numero_empleos', nombre: 'Número de empleos', multiple: false, categorias: NUMERO_EMPLEOS, obtener: (t) => t.numero_empleos },
  { id: 'satisfaccion_global', nombre: 'Satisfacción global', multiple: false, categorias: LIKERT_TITULADOS, obtener: (t) => likertTexto(t.satisfaccion_global) },
  { id: 'satisfaccion_2', nombre: 'Satisfacción global (agrupada)', multiple: false, categorias: ACUERDO_2, obtener: (t) => likertAcuerdo(t.satisfaccion_global) },
  { id: 'concordancia_formacion', nombre: 'Concordancia formación–mercado', multiple: false, categorias: LIKERT_TITULADOS, obtener: (t) => likertTexto(t.concordancia_formacion) },
  { id: 'concordancia_2', nombre: 'Concordancia (agrupada)', multiple: false, categorias: ACUERDO_2, obtener: (t) => likertAcuerdo(t.concordancia_formacion) },
  { id: 'red_contactos', nombre: 'Interés en red de contactos', multiple: false, categorias: SI_NO, obtener: (t) => t.red_contactos },
  { id: 'actividades', nombre: 'Áreas de trabajo (múltiple)', multiple: true, categorias: ACTIVIDADES, obtenerMultiples: (t) => t.actividades },
  { id: 'aspectos_utiles', nombre: 'Aspectos útiles de la carrera (múltiple)', multiple: true, categorias: ASPECTOS_UTILES, obtenerMultiples: (t) => t.aspectos_utiles },
  { id: 'aspectos_mejorar', nombre: 'Aspectos a mejorar (múltiple)', multiple: true, categorias: ASPECTOS_MEJORAR, obtenerMultiples: (t) => t.aspectos_mejorar },
  { id: 'asignaturas_ventaja', nombre: 'Asignaturas con ventaja (múltiple)', multiple: true, categorias: ASIGNATURAS_VENTAJA, obtenerMultiples: (t) => t.asignaturas_ventaja },
  { id: 'asignaturas_no_utiles', nombre: 'Asignaturas poco útiles (múltiple)', multiple: true, categorias: ASIGNATURAS_NO_UTILES, obtenerMultiples: (t) => t.asignaturas_no_utiles }
];

export const VARIABLES_EMPLEADORES: VariableAnalizable<Empleador>[] = [
  { id: 'tipo', nombre: 'Tipo de organización', multiple: false, categorias: TIPOS_ORGANIZACION, obtener: (e) => e.tipo },
  { id: 'tamano', nombre: 'Tamaño de la organización', multiple: false, categorias: TAMANOS_EMPRESA, obtener: (e) => e.tamano },
  { id: 'rubro', nombre: 'Rubro', multiple: false, categorias: RUBROS_EMPLEADOR, obtener: (e) => e.rubro },
  { id: 'contrato_5_anios', nombre: 'Contrató en últimos 5 años', multiple: false, categorias: SI_NO, obtener: (e) => e.contrato_5_anios },
  { id: 'posibilidad_contratacion', nombre: 'Posibilidad de contratación', multiple: false, categorias: POSIBILIDADES_CONTRATACION, obtener: (e) => e.posibilidad_contratacion },
  { id: 'nivel_demandado', nombre: 'Nivel de formación demandado', multiple: false, categorias: NIVELES_DEMANDADOS, obtener: (e) => e.nivel_demandado },
  { id: 'medio_convocatoria', nombre: 'Medio de convocatoria', multiple: false, categorias: MEDIOS_CONVOCATORIA, obtener: (e) => e.medio_convocatoria },
  { id: 'cargos', nombre: 'Cargos que desempeñan (múltiple)', multiple: true, categorias: CARGOS_EMPLEADOR, obtenerMultiples: (e) => e.cargos }
];

export interface ResultadoFrecuenciasVariable {
  tabla: TablaFrecuencias;
  multiple: boolean;
  respondieron: number;
  sinRespuesta: number;
  totalMarcas: number;
  promedioPorPersona: number;
}

/** Calcula tabla de frecuencias (simple o de selección múltiple) reutilizando `frecuencias` y `frecuenciasMultiples`. */
export function frecuenciasVariable<T>(registros: T[], v: VariableAnalizable<T>): ResultadoFrecuenciasVariable {
  if (v.multiple && v.obtenerMultiples) {
    const listas = registros.map(v.obtenerMultiples).filter((l) => l.length > 0);
    const tabla = frecuenciasMultiples(listas, listas.length, v.categorias);
    const totalMarcas = tabla.filas.reduce((acc, f) => acc + f.n, 0);
    return {
      tabla,
      multiple: true,
      respondieron: listas.length,
      sinRespuesta: registros.length - listas.length,
      totalMarcas,
      promedioPorPersona: listas.length > 0 ? totalMarcas / listas.length : 0
    };
  }
  const valores = v.obtener ? registros.map(v.obtener) : [];
  const tabla = frecuencias(valores, v.categorias);
  return {
    tabla,
    multiple: false,
    respondieron: tabla.total,
    sinRespuesta: registros.length - tabla.total,
    totalMarcas: tabla.total,
    promedioPorPersona: tabla.total > 0 ? 1 : 0
  };
}

/** Construye una tabla cruzada entre dos variables categóricas simples usando `tablaCruzada`. */
export function construirTablaVariables<T>(
  registros: T[],
  vf: VariableAnalizable<T>,
  vc: VariableAnalizable<T>
): TablaCruzada {
  return tablaCruzada(
    registros,
    (r) => vf.obtener?.(r),
    (r) => vc.obtener?.(r),
    vf.categorias,
    vc.categorias
  );
}

/** Construye tablas cruzadas estratificadas por cada categoría de la variable de control `vz`. */
export function construirTablasPorCapa<T>(
  registros: T[],
  vf: VariableAnalizable<T>,
  vc: VariableAnalizable<T>,
  vz: VariableAnalizable<T>
): Array<{ capa: string; tabla: TablaCruzada }> {
  return vz.categorias
    .map((capa) => ({
      capa,
      tabla: construirTablaVariables(
        registros.filter((r) => vz.obtener?.(r) === capa),
        vf,
        vc
      )
    }))
    .filter((c) => c.tabla.total > 0);
}

export interface DimensionComparada {
  id: string;
  nombre: string;
  etiquetaEmpleadores: string;
  etiquetaTitulados: string;
  indiceEmpleadores: number | null;
  nEmpleadores: number;
  indiceTitulados: number | null;
  nTitulados: number;
  brecha: number | null;
  semaforo: SemaforoBrecha | null;
}

const indiceLikertTitulados = (valores: Array<1 | 2 | 3 | 4 | undefined>): { indice: number | null; n: number } => {
  const validos = valores.filter((v): v is 1 | 2 | 3 | 4 => v !== undefined);
  const d = descriptivos(validos);
  return { indice: d ? ((d.media - 1) / 3) * 100 : null, n: d?.n ?? 0 };
};

const indiceMarcaTitulados = (
  titulados: Titulado[],
  obtener: (t: Titulado) => string[],
  opcion: string,
  inverso = false
): { indice: number | null; n: number } => {
  const respondieron = titulados.map(obtener).filter((l) => l.length > 0);
  if (respondieron.length === 0) return { indice: null, n: 0 };
  const tabla = frecuenciasMultiples(respondieron, respondieron.length);
  const pctOpcion = tabla.filas.find((f) => f.categoria === opcion)?.porcentaje ?? 0;
  return { indice: inverso ? 100 - pctOpcion : pctOpcion, n: respondieron.length };
};

/**
 * Compara la percepción de empleadores y titulados en un índice común de 0 a 100,
 * reutilizando `indicePorItem`, `descriptivos`, `frecuenciasMultiples` y `compararIndices`.
 */
export function compararEmpleadoresTitulados(titulados: Titulado[], empleadores: Empleador[]): DimensionComparada[] {
  const definiciones: Array<{
    id: string;
    nombre: string;
    itemEmp: number;
    etiquetaEmp: string;
    etiquetaTit: string;
    tit: () => { indice: number | null; n: number };
  }> = [
    {
      id: 'confianza',
      nombre: 'Confianza y satisfacción global',
      itemEmp: 1,
      etiquetaEmp: 'Confianza en la Carrera (ítem 1)',
      etiquetaTit: 'Satisfacción global con la formación',
      tit: () => indiceLikertTitulados(titulados.map((t) => t.satisfaccion_global))
    },
    {
      id: 'coherencia',
      nombre: 'Coherencia perfil–mercado',
      itemEmp: 5,
      etiquetaEmp: 'Perfil coherente con el desempeño (ítem 5)',
      etiquetaTit: 'Concordancia formación–requerimientos',
      tit: () => indiceLikertTitulados(titulados.map((t) => t.concordancia_formacion))
    },
    {
      id: 'desempeno',
      nombre: 'Desempeño y pertinencia',
      itemEmp: 6,
      etiquetaEmp: 'Formación para desempeño destacado (ítem 6)',
      etiquetaTit: 'Pertinencia de las labores actuales',
      tit: () => indiceLikertTitulados(titulados.map((t) => t.pertinencia_labores))
    },
    {
      id: 'transversales',
      nombre: 'Competencias transversales',
      itemEmp: 8,
      etiquetaEmp: 'Competencias laborales evidentes (ítem 8)',
      etiquetaTit: 'Habilidades analíticas útiles (%)',
      tit: () => indiceMarcaTitulados(titulados, (t) => t.aspectos_utiles, ASPECTOS_UTILES[0])
    },
    {
      id: 'practica',
      nombre: 'Formación práctica',
      itemEmp: 7,
      etiquetaEmp: 'Incorpora necesidades del sector (ítem 7)',
      etiquetaTit: 'Pasantías o prácticas útiles (%)',
      tit: () => indiceMarcaTitulados(titulados, (t) => t.aspectos_utiles, ASPECTOS_UTILES[4])
    },
    {
      id: 'vinculacion',
      nombre: 'Vinculación con empresas',
      itemEmp: 11,
      etiquetaEmp: 'Vínculos con organizaciones (ítem 11)',
      etiquetaTit: 'Relacionamiento con empresas (100 − % a mejorar)',
      tit: () => indiceMarcaTitulados(titulados, (t) => t.aspectos_mejorar, ASPECTOS_MEJORAR[1], true)
    }
  ];

  return definiciones.map((d) => {
    const emp = indicePorItem(empleadores, codigoItem(d.itemEmp));
    const tit = d.tit();
    const { brecha, semaforo } = compararIndices(emp.indice, tit.indice);
    return {
      id: d.id,
      nombre: d.nombre,
      etiquetaEmpleadores: d.etiquetaEmp,
      etiquetaTitulados: d.etiquetaTit,
      indiceEmpleadores: emp.indice,
      nEmpleadores: emp.nValidas,
      indiceTitulados: tit.indice,
      nTitulados: tit.n,
      brecha,
      semaforo
    };
  });
}
