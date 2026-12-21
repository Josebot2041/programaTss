import { validarTituladoRecibido } from '../../src/utils/validacion';
import { enTransaccion, pool } from '../db';
import { insertarTitulado, leerIds, tituladoDeFila } from '../repositorio';
import { esDuplicado, MENSAJE_DUPLICADO, prepararEnvio } from './envio';
import type { Peticion, Respuesta } from './tipos';

/**
 * GET /api/titulados — solo la base oficial (los envíos pendientes y archivados no entran en
 * los análisis hasta que un administrador los aprueba; plan de mejoras, A12).
 */
export async function listarTitulados(): Promise<Respuesta> {
  const { rows } = await pool.query(`SELECT * FROM v_titulados WHERE estado = 'oficial' ORDER BY id`);
  return { status: 200, body: rows.map(tituladoDeFila) };
}

/**
 * POST /api/titulados/enviar — mismas reglas que el formulario, más consentimiento, campo trampa
 * y correo opcional. Se guarda como 'pendiente'; el id lo asigna la base.
 */
export async function crearTitulado({ body }: Peticion): Promise<Respuesta> {
  const { errores, registro } = validarTituladoRecibido(body);
  const { error, datos } = prepararEnvio(body, errores);
  if (error) return error;
  if (!registro || !datos) return { status: 400, body: { errores } };
  try {
    const fila = await enTransaccion(async (cliente) => {
      const id = await insertarTitulado(cliente, await leerIds(cliente), registro, datos);
      const { rows } = await cliente.query('SELECT * FROM v_titulados WHERE id = $1', [id]);
      return rows[0];
    });
    return { status: 201, body: { ...tituladoDeFila(fila), estado: 'pendiente' } };
  } catch (err) {
    if (esDuplicado(err)) return { status: 409, body: { errores: { correo: MENSAJE_DUPLICADO } } };
    throw err;
  }
}
