import { describe, expect, it } from 'vitest';
import { CODIGOS_ITEMS } from '../data/catalogos';
import {
  BORRADOR_EMPLEADOR_VACIO,
  BORRADOR_TITULADO_VACIO,
  siguienteId,
  validarEmpleador,
  validarEmpleadorRecibido,
  validarTitulado,
  validarTituladoRecibido,
  type BorradorTitulado
} from './validacion';

const completo: BorradorTitulado = {
  ...BORRADOR_TITULADO_VACIO,
  edad: '23 - 26 años',
  genero: 'Mujer',
  anio_titulacion: '2021',
  anios_vida_profesional: '3',
  anios_desempleado: '0.5',
  formacion_complementaria: 'No',
  interes_posgrado: 'No',
  situacion_laboral: 'No trabaja',
  razon_no_trabaja: 'Red de contactos limitada',
  trabajo_previo_sistemas: 'No',
  satisfaccion_global: 3,
  concordancia_formacion: 2,
  opinion_posgrado_fcyt: 3
};

describe('Validación del formulario de titulados', () => {
  it('un formulario vacío no se guarda y marca los obligatorios', () => {
    const r = validarTitulado(BORRADOR_TITULADO_VACIO, '149');
    expect(r.registro).toBeUndefined();
    expect(Object.keys(r.errores)).toEqual(expect.arrayContaining(['edad', 'genero', 'anios_vida_profesional', 'anios_desempleado', 'situacion_laboral']));
  });

  it('el desempleo no puede superar los años de vida profesional', () => {
    const r = validarTitulado({ ...completo, anios_vida_profesional: '2', anios_desempleado: '3' }, '149');
    expect(r.errores.anios_desempleado).toBe('No puede superar los años de vida profesional');
    expect(r.registro).toBeUndefined();
  });

  it('las preguntas condicionales son obligatorias solo cuando aplican', () => {
    expect(validarTitulado({ ...completo, situacion_laboral: 'Trabaja en una organización' }, '149').errores.sector).toBeDefined();
    expect(validarTitulado({ ...completo, formacion_complementaria: 'Sí' }, '149').errores.nivel_realizado).toBeDefined();
  });

  it('un formulario completo genera un registro sin valores inventados', () => {
    const r = validarTitulado(completo, '149');
    expect(r.errores).toEqual({});
    expect(r.registro).toMatchObject({ id: '149', anios_vida_profesional: 3, anios_desempleado: 0.5, segmento: 'Junior (< 5 años)' });
    expect(r.registro?.sector).toBeUndefined();
    expect(r.registro?.actividades).toEqual([]);
  });

  it('asigna el siguiente identificador libre', () => {
    expect(siguienteId(['1', '2', '148'])).toBe('149');
    expect(siguienteId([])).toBe('1');
  });
});

describe('Plan de mejoras: captura numérica, cohorte y ramificación (A08, A10, A11)', () => {
  it.each(['1e1', '0x10', '1.234', '-1', '61', 'seis', '6.'])('rechaza «%s» en años de vida profesional (DEF-04 a DEF-06)', (valor) => {
    const r = validarTitulado({ ...completo, anios_vida_profesional: valor, anios_desempleado: '0' }, '149');
    expect(r.errores.anios_vida_profesional).toBeDefined();
    expect(r.registro).toBeUndefined();
  });

  it.each([
    ['6', 6],
    ['6,5', 6.5],
    ['6.25', 6.25],
    [' 60 ', 60],
    ['0', 0]
  ])('acepta «%s» como %d años', (valor, esperado) => {
    expect(validarTitulado({ ...completo, anios_vida_profesional: valor as string, anios_desempleado: '0' }, '149').registro?.anios_vida_profesional).toBe(esperado);
  });

  it('exige el año de titulación entre 1990 y 2026', () => {
    expect(validarTitulado({ ...completo, anio_titulacion: '' }, '149').errores.anio_titulacion).toBe('Campo obligatorio');
    expect(validarTitulado({ ...completo, anio_titulacion: '1989' }, '149').errores.anio_titulacion).toMatch(/1990 y 2026/);
    expect(validarTitulado({ ...completo, anio_titulacion: '2027' }, '149').errores.anio_titulacion).toBeDefined();
    expect(validarTitulado({ ...completo, anio_titulacion: '2019.5' }, '149').errores.anio_titulacion).toBeDefined();
    expect(validarTitulado(completo, '149').registro?.anio_titulacion).toBe(2021);
  });

  it('la API acepta los años como número o como texto numérico', () => {
    const r = validarTituladoRecibido({ ...completo, anio_titulacion: 2021, anios_vida_profesional: 3, anios_desempleado: 0.5 });
    expect(r.errores).toEqual({});
    expect(r.registro).toMatchObject({ anio_titulacion: 2021, anios_vida_profesional: 3, anios_desempleado: 0.5 });
  });

  it('«Emprendimiento propio» pide origen, entregable, financiamiento, satisfacción e importancia, no las de asalariado', () => {
    const r = validarTitulado({ ...completo, situacion_laboral: 'Emprendimiento propio', razon_no_trabaja: '', trabajo_previo_sistemas: '' }, '149');
    expect(Object.keys(r.errores).sort()).toEqual(
      ['entregable_negocio', 'financiamiento_negocio', 'importancia_formacion_negocio', 'origen_emprendimiento', 'satisfaccion_negocio'].sort()
    );
    const ok = validarTitulado(
      {
        ...completo,
        situacion_laboral: 'Emprendimiento propio',
        origen_emprendimiento: 'Idea propia',
        entregable_negocio: 'Servicio',
        financiamiento_negocio: 'No, financiamiento propio',
        satisfaccion_negocio: 'Satisfecho',
        importancia_formacion_negocio: 'Muy importante',
        razon_no_trabaja: 'Otro'
      },
      '149'
    );
    expect(ok.errores).toEqual({});
    expect(ok.registro).toMatchObject({ origen_emprendimiento: 'Idea propia', entregable_negocio: 'Servicio', satisfaccion_negocio: 'Satisfecho' });
    expect(ok.registro?.sector).toBeUndefined();
    expect(ok.registro?.razon_no_trabaja).toBeUndefined(); // lo de otra rama no se guarda
  });

  it('«No trabaja» pide la razón y, si trabajó antes, el tiempo al primer empleo y el número de empleos', () => {
    const r = validarTitulado({ ...completo, razon_no_trabaja: '', trabajo_previo_sistemas: 'Sí' }, '149');
    expect(Object.keys(r.errores).sort()).toEqual(['numero_empleos', 'razon_no_trabaja', 'tiempo_primer_empleo']);
    const ok = validarTitulado({ ...completo, trabajo_previo_sistemas: 'Sí', tiempo_primer_empleo: 'Entre 1 - 4 meses', numero_empleos: '2' }, '149');
    expect(ok.registro).toMatchObject({ razon_no_trabaja: 'Red de contactos limitada', tiempo_primer_empleo: 'Entre 1 - 4 meses', numero_empleos: '2' });
  });

  it('«Trabaja en una organización» pide también antigüedad y medio de obtención', () => {
    const r = validarTitulado({ ...completo, situacion_laboral: 'Trabaja en una organización' }, '149');
    expect(r.errores).toMatchObject({ antiguedad_trabajo: 'Campo obligatorio', medio_obtencion: 'Campo obligatorio', sector: 'Campo obligatorio' });
    expect(r.errores.razon_no_trabaja).toBeUndefined();
  });
});

describe('Validación del formulario de empleadores', () => {
  it('exige los datos básicos y las 18 afirmaciones', () => {
    const r = validarEmpleador(BORRADOR_EMPLEADOR_VACIO, '52');
    expect(Object.keys(r.errores)).toEqual(expect.arrayContaining(['organizacion', 'tipo', 'tamano', 'items_likert']));
    const items = Object.fromEntries(CODIGOS_ITEMS.map((c) => [c, 'No sabe' as const]));
    const ok = validarEmpleador(
      {
        ...BORRADOR_EMPLEADOR_VACIO,
        organizacion: 'Empresa de prueba',
        tipo: 'Privado',
        tamano: 'Micro',
        rubro: 'Otros',
        contrato_5_anios: 'No',
        posibilidad_contratacion: 'No prevista actualmente',
        nivel_demandado: 'Licenciatura',
        items_likert: items
      },
      '52'
    );
    expect(ok.errores).toEqual({});
    expect(ok.registro?.organizacion).toBe('Empresa de prueba');
  });
});

describe('Validación en el servidor', () => {
  it('acepta el mismo borrador que el formulario', () => {
    const r = validarTituladoRecibido(completo);
    expect(r.errores).toEqual({});
    expect(r.registro).toMatchObject({ edad: '23 - 26 años', anios_vida_profesional: 3 });
  });

  it('rechaza opciones fuera de catálogo y tipos incorrectos', () => {
    const r = validarTituladoRecibido({ ...completo, edad: '99 años', satisfaccion_global: 7, asignaturas_ventaja: ['Inventada'] });
    expect(Object.keys(r.errores).sort()).toEqual(['asignaturas_ventaja', 'edad', 'satisfaccion_global']);
    expect(r.registro).toBeUndefined();
  });

  it('aplica las reglas del formulario después de revisar los tipos', () => {
    expect(validarTituladoRecibido({}).errores.edad).toBe('Campo obligatorio');
    expect(validarTituladoRecibido('texto').errores.cuerpo).toBeDefined();
  });

  it('valida las respuestas Likert de empleadores', () => {
    const items = Object.fromEntries(CODIGOS_ITEMS.map((c) => [c, 'No sabe']));
    const base = { organizacion: 'ACME', tipo: 'Privado', tamano: 'Micro', rubro: 'Salud', contrato_5_anios: 'Sí', posibilidad_contratacion: 'Alta probabilidad', nivel_demandado: 'Licenciatura' };
    expect(validarEmpleadorRecibido({ ...base, items_likert: items }).registro).toMatchObject({ organizacion: 'ACME' });
    expect(validarEmpleadorRecibido({ ...base, items_likert: { ...items, item_99: 'No sabe' } }).errores.items_likert).toBeDefined();
    expect(validarEmpleadorRecibido({ ...base, items_likert: { ...items, item_01: 'Quizás' } }).errores.items_likert).toBeDefined();
  });
});
