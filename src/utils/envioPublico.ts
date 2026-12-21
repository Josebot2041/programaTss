/**
 * Reglas comunes de los formularios públicos (plan de mejoras, acciones A12 y A13).
 * Las usan el formulario en el navegador y la API, para que ambos validen igual.
 *
 * - Consentimiento informado: sin aceptar el aviso de privacidad no se guarda nada.
 * - Correo opcional: solo sirve para evitar respuestas duplicadas. La API guarda una huella
 *   (HMAC-SHA256) y descarta el correo; nunca se muestra ni se exporta.
 * - Campo trampa (honeypot) "sitio_web": está oculto para las personas; si llega con texto,
 *   el envío viene de un programa automático y se rechaza.
 */

import type { Errores } from './validacion';

export const CAMPO_TRAMPA = 'sitio_web';

/** Texto del aviso de privacidad que se muestra antes de enviar (modelo del Anexo del plan). */
export const AVISO_PRIVACIDAD = [
  'Esta encuesta es parte del estudio de seguimiento a titulados y empleadores de la Carrera de Ingeniería de Sistemas (UMSS), con fines académicos y de autoevaluación ARCU-SUR.',
  'Sus respuestas son confidenciales: se analizan solo en forma agregada (porcentajes y promedios) y no se publican datos que permitan identificarle a usted o a su organización.',
  'El correo es opcional y solo sirve para evitar respuestas repetidas: no se guarda, solo una huella cifrada que no permite recuperarlo.',
  'Solo el equipo administrador del estudio, con usuario y contraseña, puede ver las respuestas individuales. Puede dejar de responder en cualquier momento.'
] as const;

export const TEXTO_CONSENTIMIENTO = 'Leí el aviso de privacidad y acepto participar de forma voluntaria.';

const PATRON_CORREO = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;

export interface EnvioPublico {
  errores: Errores;
  /** Correo normalizado (minúsculas, sin espacios) o undefined si no se escribió. */
  correo?: string;
  /** El campo trampa vino con texto: el envío no es de una persona. */
  esAutomatico: boolean;
}

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Normaliza un correo; undefined si está vacío. */
export function normalizarCorreo(valor: unknown): string | undefined {
  if (typeof valor !== 'string') return undefined;
  const correo = valor.trim().toLowerCase();
  return correo === '' ? undefined : correo;
}

/** Revisa consentimiento, correo opcional y campo trampa de un envío público. */
export function validarEnvioPublico(entrada: unknown): EnvioPublico {
  const errores: Errores = {};
  if (!esObjeto(entrada)) return { errores: { cuerpo: 'Se esperaba un objeto JSON' }, esAutomatico: false };
  if (entrada.consentimiento !== true) {
    errores.consentimiento = 'Debe aceptar el aviso de privacidad para enviar la encuesta';
  }
  const crudo = entrada.correo;
  if (crudo !== undefined && typeof crudo !== 'string') errores.correo = 'Debe ser texto';
  const correo = normalizarCorreo(crudo);
  if (correo !== undefined && (correo.length > 254 || !PATRON_CORREO.test(correo))) {
    errores.correo = 'Escriba un correo válido o deje el campo vacío';
  }
  const trampa = entrada[CAMPO_TRAMPA];
  const esAutomatico = typeof trampa === 'string' ? trampa.trim() !== '' : trampa !== undefined && trampa !== null;
  return { errores, correo: errores.correo ? undefined : correo, esAutomatico };
}
