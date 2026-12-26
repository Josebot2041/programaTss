/**
 * Cliente de la API del backend (/api/*, ver server/).
 * Si la API no responde o falla (5xx), la aplicación usa el Excel local como respaldo y lo indica
 * en el Header (ver App.tsx). Un 401 nunca lleva al Excel: vuelve al login.
 * La sesión viaja en una cookie httpOnly que el navegador envía solo (mismo origen).
 */

import type { Empleador, ItemEmpleador, Titulado } from '../types';
import type { Rol } from '../data/catalogos';
import type { BorradorEmpleador, BorradorTitulado, Errores } from './validacion';
import type { Usuario } from './validacionUsuario';

/** Tiempo máximo de espera antes de considerar que la API no responde. */
const ESPERA_MS = 5000;

export interface DatosApi {
  titulados: Titulado[];
  empleadores: Empleador[];
  items: ItemEmpleador[];
}

export type ResultadoGuardado<T> = { ok: true; registro: T } | { ok: false; errores: Errores; mensaje?: string };

/** Error de una respuesta HTTP no exitosa; `estado` 0 significa que no hubo conexión. */
export class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    mensaje: string,
    readonly errores: Errores = {}
  ) {
    super(mensaje);
  }
}

/** true si el error es de conexión o del servidor (5xx): solo entonces se usa el Excel de respaldo. */
export function esFallaDelServidor(err: unknown): boolean {
  return err instanceof ErrorApi && (err.estado === 0 || err.estado >= 500);
}

// La aplicación se suscribe para volver al login cuando la sesión vence o se cierra en otro lado.
let alPerderSesion: (() => void) | undefined;
export function avisarAlPerderSesion(fn: (() => void) | undefined) {
  alPerderSesion = fn;
}

/** Petición JSON a /api/<ruta>. Lanza ErrorApi si no hay conexión o la respuesta no es 2xx. */
async function pedir<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`/api/${ruta}`, {
      method: metodo,
      headers: cuerpo === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      credentials: 'same-origin',
      // Siempre datos frescos de la base, nunca una copia guardada por el navegador
      cache: 'no-store',
      signal: AbortSignal.timeout(ESPERA_MS)
    });
  } catch {
    throw new ErrorApi(0, 'No se pudo conectar con el servidor.');
  }
  const datos = (await respuesta.json().catch(() => undefined)) as { error?: string; errores?: Errores } | undefined;
  if (respuesta.ok) {
    // Un 2xx que no es JSON (p. ej. index.html de un servidor estático) significa que no hay API detrás
    if (datos === undefined) throw new ErrorApi(0, 'El servidor no respondió como la API.');
    return datos as T;
  }
  // 401 en una ruta protegida: la sesión venció o fue cerrada desde otro lado.
  // No se dispara en rutas de autenticación ni en las de carga inicial de datos
  // (titulados/empleadores/items), porque esas rutas también devuelven 401 cuando
  // el usuario simplemente no tiene sesión (pantalla pública), y no queremos mostrar
  // "Su sesión terminó" a alguien que nunca inició sesión.
  const RUTAS_CARGA_INICIAL = new Set(['titulados', 'empleadores', 'items-empleadores']);
  const esRutaAuth = ruta === 'auth/login' || ruta === 'auth/yo';
  if (respuesta.status === 401 && !esRutaAuth && !RUTAS_CARGA_INICIAL.has(ruta)) alPerderSesion?.();
  throw new ErrorApi(respuesta.status, datos?.error ?? `El servidor respondió HTTP ${respuesta.status}.`, datos?.errores);
}

/** Carga titulados, empleadores y afirmaciones desde la base de datos. */
export async function cargarDesdeApi(): Promise<DatosApi> {
  const [titulados, empleadores, items] = await Promise.all([
    pedir<Titulado[]>('GET', 'titulados'),
    pedir<Empleador[]>('GET', 'empleadores'),
    pedir<ItemEmpleador[]>('GET', 'items-empleadores')
  ]);
  return { titulados, empleadores, items };
}

async function enviar<T>(ruta: string, borrador: unknown): Promise<ResultadoGuardado<T>> {
  try {
    return { ok: true, registro: await pedir<T>('POST', ruta, borrador) };
  } catch (err) {
    const e = err as ErrorApi;
    if (e.estado === 0) return { ok: false, errores: {}, mensaje: 'No se pudo conectar con el servidor; la encuesta no se guardó.' };
    if (e.estado === 400) return { ok: false, errores: e.errores };
    if (e.estado === 409) return { ok: false, errores: e.errores, mensaje: e.errores.correo };
    if (e.estado === 429) return { ok: false, errores: {}, mensaje: e.message };
    if (e.estado === 401) return { ok: false, errores: {}, mensaje: 'Su sesión terminó; inicie sesión de nuevo. La encuesta no se guardó.' };
    return { ok: false, errores: {}, mensaje: `El servidor no pudo guardar la encuesta (HTTP ${e.estado}).` };
  }
}

/** Datos del envío público que no son respuestas: consentimiento, correo opcional y campo trampa. */
export interface DatosEnvio {
  consentimiento: boolean;
  correo?: string;
  sitio_web?: string;
}

export const guardarTitulado = (b: BorradorTitulado, envio: DatosEnvio) => enviar<Titulado>('titulados/enviar', { ...b, ...envio });
export const guardarEmpleador = (b: BorradorEmpleador, envio: DatosEnvio) => enviar<Empleador>('empleadores/enviar', { ...b, ...envio });

// ---------------------------------------------------------------------------
// Sesión
// ---------------------------------------------------------------------------

/** Usuario con sesión, null si no hay sesión. Lanza ErrorApi si el servidor no responde. */
export async function obtenerSesion(): Promise<Usuario | null> {
  try {
    return await pedir<Usuario>('GET', 'auth/yo');
  } catch (err) {
    if (err instanceof ErrorApi && err.estado === 401) return null;
    throw err;
  }
}

export const iniciarSesion = (ci: string, password: string) => pedir<Usuario>('POST', 'auth/login', { ci, password });

export const registrarse = (datos: { nombre_completo: string; ci: string; password: string; confirmacion: string }) =>
  pedir<Usuario>('POST', 'auth/registro', datos);

export const cerrarSesion = () => pedir<{ ok: true }>('POST', 'auth/logout');

// ---------------------------------------------------------------------------
// Administración
// ---------------------------------------------------------------------------

export interface ConteoOrigen {
  total: number;
  base_oficial: number;
  formulario: number;
}

export interface RegistrosDia {
  /** AAAA-MM-DD, hora de Bolivia. */
  fecha: string;
  titulados: number;
  empleadores: number;
  usuarios: number;
}

export interface ResumenAdmin {
  usuarios: { total: number; admins: number; activos: number };
  titulados: ConteoOrigen;
  empleadores: ConteoOrigen;
  ultimos_7_dias: { titulados: number; empleadores: number; usuarios: number; por_dia: RegistrosDia[] };
}

export interface PaginaUsuarios {
  usuarios: Usuario[];
  total: number;
  pagina: number;
  por_pagina: number;
}

export const obtenerResumen = () => pedir<ResumenAdmin>('GET', 'admin/resumen');

export function listarUsuarios(buscar: string, pagina: number, porPagina = 20) {
  const parametros = new URLSearchParams({ buscar, pagina: String(pagina), por_pagina: String(porPagina) });
  return pedir<PaginaUsuarios>('GET', `admin/usuarios?${parametros}`);
}

export const actualizarUsuario = (id: number, cambios: { activo?: boolean; rol?: Rol }) =>
  pedir<Usuario>('PATCH', `admin/usuarios/${id}`, cambios);

export const eliminarUsuario = (id: number) => pedir<{ ok: true; id: number }>('DELETE', `admin/usuarios/${id}`);

// ---------------------------------------------------------------------------
// Envíos de formularios por revisar (plan de mejoras, A12)
// ---------------------------------------------------------------------------

export type EstadoRegistro = 'oficial' | 'pendiente' | 'archivado';

export interface EnvioTitulado {
  id: number;
  estado: EstadoRegistro;
  origen: string;
  created_at: string;
  consentimiento_at: string | null;
  edad: string;
  genero: string;
  situacion_laboral: string;
  anio_titulacion: number | null;
}

export interface EnvioEmpleador {
  id: number;
  estado: EstadoRegistro;
  origen: string;
  created_at: string;
  consentimiento_at: string | null;
  tipo: string;
  tamano: string;
  rubro: string | null;
}

export const listarEnvios = () => pedir<{ titulados: EnvioTitulado[]; empleadores: EnvioEmpleador[] }>('GET', 'admin/envios');

export const cambiarEstadoEnvio = (tipo: 'titulados' | 'empleadores', id: number, estado: EstadoRegistro) =>
  pedir<{ id: number; estado: EstadoRegistro }>('PATCH', `admin/envios/${tipo}/${id}`, { estado });

export const eliminarEnvio = (tipo: 'titulados' | 'empleadores', id: number) => pedir<{ ok: true }>('DELETE', `admin/envios/${tipo}/${id}`);
