/**
 * Recepción de encuestas desde los formularios públicos (plan de mejoras, A12 y A13).
 * Comprueba el consentimiento, el campo trampa y el correo opcional; guarda el registro como
 * 'pendiente' (fuera de la base oficial del informe) con la fecha del consentimiento y la huella
 * del correo. Un correo repetido viola el índice único y se responde 409.
 */

import { validarEnvioPublico } from '../../src/utils/envioPublico';
import type { Errores } from '../../src/utils/validacion';
import { huellaContacto } from '../huella';
import type { DatosInsercion } from '../repositorio';
import type { Respuesta } from './tipos';

export const MENSAJE_DUPLICADO = 'Ya se registró una respuesta con este correo. Gracias por participar.';

/** Revisa la parte pública del envío; devuelve la respuesta de error o los datos de inserción. */
export function prepararEnvio(body: unknown, erroresEncuesta: Errores): { error?: Respuesta; datos?: DatosInsercion } {
  const envio = validarEnvioPublico(body);
  if (envio.esAutomatico) return { error: { status: 400, body: { errores: { cuerpo: 'Envío rechazado' } } } };
  const errores = { ...erroresEncuesta, ...envio.errores };
  if (Object.keys(errores).length > 0) return { error: { status: 400, body: { errores } } };
  return {
    datos: {
      origen: 'formulario',
      estado: 'pendiente',
      consentimiento: new Date(),
      huella: envio.correo ? huellaContacto(envio.correo) : undefined
    }
  };
}

/** Código de PostgreSQL para "violación de restricción única". */
export const esDuplicado = (err: unknown) => (err as { code?: string }).code === '23505';
