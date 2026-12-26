/**
 * Huella del correo opcional de las encuestas (plan de mejoras, A12).
 * Se guarda HMAC-SHA256(secreto, correo normalizado): permite detectar que el mismo correo
 * responde dos veces (índice único en la base) sin guardar el correo. Sin el secreto del
 * servidor no se puede comprobar un correo contra la huella.
 */

import { createHmac } from 'node:crypto';

function secreto(): string {
  const valor = process.env.HUELLA_SECRET || process.env.SESSION_SECRET;
  if (!valor || valor.length < 32) throw new Error('Falta HUELLA_SECRET (o SESSION_SECRET) de al menos 32 caracteres');
  return valor;
}

export function huellaContacto(correoNormalizado: string): string {
  return createHmac('sha256', secreto()).update(correoNormalizado, 'utf8').digest('hex');
}
