/**
 * Pruebas del plan de mejoras (evaluación del Grupo 8) sobre la API real y PostgreSQL:
 * consentimiento, campo trampa, control de duplicados por huella del correo, envíos 'pendiente'
 * fuera de la base oficial, revisión por el administrador, límite de envíos, base privada y
 * cabeceras de seguridad. Se omiten si no hay base de datos.
 */
import 'dotenv/config';
import { randomBytes, randomInt } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CODIGOS_ITEMS } from '../src/data/catalogos';

process.env.SESSION_SECRET ??= randomBytes(48).toString('base64url');
const LIMITE = 10;
process.env.LIMITE_ENVIOS_HORA = String(LIMITE);

async function baseDisponible(): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false;
  const { pool } = await import('./db');
  return pool.query(`SELECT to_regclass('usuarios') IS NOT NULL AND EXISTS (
      SELECT 1 FROM information_schema.columns WHERE table_name = 'titulados' AND column_name = 'estado') AS ok`).then(
    (r) => r.rows[0].ok as boolean,
    () => false
  );
}
const hayBase = await baseDisponible();

let base = '';
async function pedir(metodo: string, ruta: string, cuerpo?: unknown, cookie = '') {
  const res = await fetch(`${base}${ruta}`, {
    method: metodo,
    headers: { ...(cuerpo !== undefined && { 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }) },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
  });
  const texto = await res.text();
  let body: any;
  try {
    body = texto ? JSON.parse(texto) : undefined;
  } catch {
    body = texto;
  }
  return { status: res.status, body, headers: res.headers };
}

const titulado = (extra: Record<string, unknown> = {}) => ({
  edad: '23 - 26 años',
  genero: 'Mujer',
  anio_titulacion: 2021,
  anios_vida_profesional: '3',
  anios_desempleado: 0.5,
  formacion_complementaria: 'No',
  interes_posgrado: 'No',
  situacion_laboral: 'Emprendimiento propio',
  origen_emprendimiento: 'StartUp',
  entregable_negocio: 'Ambos',
  financiamiento_negocio: 'Sí, mediante inversores',
  satisfaccion_negocio: 'Algo satisfecho',
  importancia_formacion_negocio: 'Importante',
  satisfaccion_global: 3,
  concordancia_formacion: 3,
  opinion_posgrado_fcyt: 2,
  consentimiento: true,
  ...extra
});

describe.skipIf(!hayBase)('Plan de mejoras: envíos públicos y protección de los microdatos', () => {
  let servidor: Server;
  let pool: typeof import('./db').pool;
  let cookieAdmin = '';
  const adminCi = `96${String(randomInt(0, 10_000_000)).padStart(7, '0')}`;
  const password = 'Admin' + randomBytes(6).toString('hex') + '1';
  const creados: { titulados: number[]; empleadores: number[] } = { titulados: [], empleadores: [] };
  const correo = `prueba.${randomBytes(4).toString('hex')}@ejemplo.com`;
  let enviosHechos = 0;
  const enviar = async (ruta: string, cuerpo: unknown) => {
    enviosHechos++;
    return pedir('POST', ruta, cuerpo);
  };

  beforeAll(async () => {
    ({ pool } = await import('./db'));
    const { crearApp } = await import('./app');
    const { hashearPassword } = await import('./usuarios');
    servidor = crearApp().listen(0);
    await new Promise((resolve) => servidor.once('listening', resolve));
    base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
    await pool.query(`INSERT INTO usuarios (nombre_completo, ci, password_hash, rol) VALUES ('Admin Envios', $1, $2, 'admin')`, [
      adminCi,
      await hashearPassword(password)
    ]);
    const login = await pedir('POST', '/api/auth/login', { ci: adminCi, password });
    cookieAdmin = (login.headers.get('set-cookie') ?? '').split(';')[0];
  });

  afterAll(async () => {
    servidor?.close();
    if (!pool) return;
    await pool.query('DELETE FROM titulados WHERE id = ANY ($1::int[])', [creados.titulados]);
    await pool.query('DELETE FROM empleadores WHERE id = ANY ($1::int[])', [creados.empleadores]);
    const { rows } = await pool.query('SELECT id FROM usuarios WHERE ci = $1', [adminCi]);
    await pool.query(`DELETE FROM sesiones WHERE sess->>'usuarioId' = $1`, [String(rows[0]?.id)]);
    await pool.query('DELETE FROM usuarios WHERE ci = $1', [adminCi]);
    await pool.end();
  });

  it('rechaza un envío sin consentimiento (A13)', async () => {
    const r = await enviar('/api/titulados/enviar', titulado({ consentimiento: false }));
    expect(r.status).toBe(400);
    expect(r.body.errores.consentimiento).toMatch(/aviso de privacidad/);
  });

  it('rechaza un envío con el campo trampa lleno (A12)', async () => {
    const r = await enviar('/api/titulados/enviar', titulado({ sitio_web: 'http://spam.example' }));
    expect(r.status).toBe(400);
    expect(r.body.errores.cuerpo).toBe('Envío rechazado');
  });

  it('rechaza años en notación científica o hexadecimal (A08, A10)', async () => {
    for (const valor of ['1e1', '0x10', '1.234']) {
      const r = await enviar('/api/titulados/enviar', titulado({ anios_vida_profesional: valor }));
      expect(r.status).toBe(400);
      expect(r.body.errores.anios_vida_profesional).toBeDefined();
    }
  });

  it('guarda el envío como pendiente, con consentimiento y sin el correo; el mismo correo no responde dos veces', async () => {
    const r = await enviar('/api/titulados/enviar', titulado({ correo: correo.toUpperCase() }));
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ estado: 'pendiente', anio_titulacion: 2021, origen_emprendimiento: 'StartUp' });
    creados.titulados.push(Number(r.body.id));

    const { rows } = await pool.query('SELECT estado, consentimiento_at, huella_contacto FROM titulados WHERE id = $1', [r.body.id]);
    expect(rows[0].estado).toBe('pendiente');
    expect(rows[0].consentimiento_at).toBeInstanceOf(Date);
    expect(rows[0].huella_contacto).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(rows[0])).not.toContain(correo);

    const repetido = await enviar('/api/titulados/enviar', titulado({ correo: `  ${correo} ` }));
    expect(repetido.status).toBe(409);
    expect(repetido.body.errores.correo).toMatch(/Ya se registró/);
  });

  it('los envíos pendientes no entran en GET /api/titulados (base oficial) hasta que el admin los aprueba', async () => {
    const id = creados.titulados[0];
    const antes = await pedir('GET', '/api/titulados', undefined, cookieAdmin);
    expect(antes.body.some((t: { id: string }) => t.id === String(id))).toBe(false);

    const lista = await pedir('GET', '/api/admin/envios', undefined, cookieAdmin);
    expect(lista.status).toBe(200);
    expect(lista.body.titulados.some((t: { id: number }) => t.id === id)).toBe(true);

    expect((await pedir('PATCH', `/api/admin/envios/titulados/${id}`, { estado: 'oficial' }, cookieAdmin)).status).toBe(200);
    const despues = await pedir('GET', '/api/titulados', undefined, cookieAdmin);
    expect(despues.body.some((t: { id: string }) => t.id === String(id))).toBe(true);

    expect((await pedir('PATCH', `/api/admin/envios/titulados/${id}`, { estado: 'archivado' }, cookieAdmin)).status).toBe(200);
    expect((await pedir('PATCH', `/api/admin/envios/titulados/${id}`, { estado: 'borrado' }, cookieAdmin)).status).toBe(400);
  });

  it('la encuesta de empleadores también exige consentimiento y entra como pendiente', async () => {
    const items = Object.fromEntries(CODIGOS_ITEMS.map((c) => [c, 'No sabe']));
    const cuerpo = { organizacion: 'Empresa de prueba', tipo: 'Privado', tamano: 'Micro', rubro: 'Otros', contrato_5_anios: 'No', posibilidad_contratacion: 'No prevista actualmente', nivel_demandado: 'Licenciatura', items_likert: items };
    expect((await enviar('/api/empleadores/enviar', cuerpo)).status).toBe(400);
    const r = await enviar('/api/empleadores/enviar', { ...cuerpo, consentimiento: true });
    expect(r.status).toBe(201);
    expect(r.body.estado).toBe('pendiente');
    creados.empleadores.push(Number(r.body.id));
    expect((await pedir('DELETE', `/api/admin/envios/empleadores/${r.body.id}`, undefined, cookieAdmin)).status).toBe(200);
  });

  it(`limita los envíos a ${LIMITE} por hora desde la misma IP (A12)`, async () => {
    // Los envíos anteriores de esta prueba (válidos o no) ya cuentan; se completa hasta el límite.
    expect(enviosHechos).toBeLessThan(LIMITE);
    while (enviosHechos < LIMITE) expect((await enviar('/api/titulados/enviar', titulado({ consentimiento: false }))).status).toBe(400);
    const bloqueado = await enviar('/api/titulados/enviar', titulado());
    expect(bloqueado.status).toBe(429);
  });

  it('la base oficial no es pública: /data/... no existe y /api/admin/base exige ser admin (A03, A13)', async () => {
    expect((await pedir('GET', '/data/Base_Limpia_Titulados_Empleadores.xlsx')).status).not.toBe(200);
    expect((await pedir('GET', '/api/admin/base')).status).toBe(401);
    const r = await fetch(`${base}/api/admin/base`, { headers: { Cookie: cookieAdmin } });
    expect(r.status).toBe(200);
    expect(r.headers.get('content-disposition')).toMatch(/Base_Limpia_Titulados_Empleadores\.xlsx/);
  });

  it('en producción, /data/Base_Limpia….xlsx responde 404 (no la base ni la portada)', async () => {
    const anterior = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const { crearApp } = await import('./app');
    const prod = crearApp().listen(0);
    await new Promise((resolve) => prod.once('listening', resolve));
    const url = `http://127.0.0.1:${(prod.address() as AddressInfo).port}`;
    try {
      const datos = await fetch(`${url}/data/Base_Limpia_Titulados_Empleadores.xlsx`, { method: 'HEAD' });
      expect(datos.status).toBe(404);
      const portada = await fetch(`${url}/`);
      expect(portada.status).toBe(200);
      expect(portada.headers.get('content-type')).toMatch(/text\/html/);
    } finally {
      prod.close();
      process.env.NODE_ENV = anterior;
    }
  });

  it('agrega cabeceras de seguridad (helmet)', async () => {
    const r = await pedir('GET', '/api/health');
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(r.headers.get('content-security-policy')).toMatch(/frame-ancestors 'none'/);
    expect(r.headers.get('x-powered-by')).toBeNull();
  });
});
