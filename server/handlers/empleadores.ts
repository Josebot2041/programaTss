import { validarEmpleadorRecibido } from '../../src/utils/validacion';
import { enTransaccion, pool } from '../db';
import { empleadorDeFila, insertarEmpleador, itemDeFila, leerIds } from '../repositorio';
import { esDuplicado, MENSAJE_DUPLICADO, prepararEnvio } from './envio';
import type { Peticion, Respuesta } from './tipos';

/** GET /api/empleadores — solo la base oficial (ver listarTitulados). */
export async function listarEmpleadores(): Promise<Respuesta> {
  const { rows } = await pool.query(`SELECT * FROM v_empleadores WHERE estado = 'oficial' ORDER BY id`);
  return { status: 200, body: rows.map(empleadorDeFila) };
}

/**
 * POST /api/empleadores/enviar — mismas reglas que el formulario, más consentimiento, campo
 * trampa y correo opcional. Se guarda como 'pendiente'; el id lo asigna la base.
 */
export async function crearEmpleador({ body }: Peticion): Promise<Respuesta> {
  const { errores, registro } = validarEmpleadorRecibido(body);
  const { error, datos } = prepararEnvio(body, errores);
  if (error) return error;
  if (!registro || !datos) return { status: 400, body: { errores } };
  try {
    const fila = await enTransaccion(async (cliente) => {
      const id = await insertarEmpleador(cliente, await leerIds(cliente), registro, datos);
      const { rows } = await cliente.query('SELECT * FROM v_empleadores WHERE id = $1', [id]);
      return rows[0];
    });
    return { status: 201, body: { ...empleadorDeFila(fila), estado: 'pendiente' } };
  } catch (err) {
    if (esDuplicado(err)) return { status: 409, body: { errores: { correo: MENSAJE_DUPLICADO } } };
    throw err;
  }
}

/** GET /api/items-empleadores — textos de las 18 afirmaciones. */
export async function listarItemsEmpleadores(): Promise<Respuesta> {
  const { rows } = await pool.query('SELECT codigo, afirmacion FROM items_empleadores ORDER BY codigo');
  return { status: 200, body: rows.map(itemDeFila) };
}
