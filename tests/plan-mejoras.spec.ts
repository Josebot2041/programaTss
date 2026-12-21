/**
 * Pruebas de extremo a extremo del plan de mejoras (evaluación cruzada del Grupo 8):
 *   npx playwright test tests/plan-mejoras.spec.ts
 * Guardan capturas en docs/evidencias-plan-mejoras/ como evidencia de cierre de cada acción.
 */
import 'dotenv/config';
import { randomBytes, randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';
import pg from 'pg';
import { expect, test, type Page } from '@playwright/test';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const PASSWORD = `E2e${randomBytes(6).toString('hex')}9`;
const CI_ADMIN = `93${String(randomInt(0, 10_000_000)).padStart(7, '0')}`;
const DIR = 'docs/evidencias-plan-mejoras';
let idEnvio = 0;

const elegir = (page: Page, id: string, valor: string) => page.locator(`#${id}`).selectOption(valor);
const captura = (page: Page, nombre: string) => page.screenshot({ path: `${DIR}/${nombre}.png`, fullPage: true });

test.beforeAll(async () => {
  await pool.query(`INSERT INTO usuarios (nombre_completo, ci, password_hash, rol) VALUES ('Admin Plan Mejoras', $1, $2, 'admin')`, [
    CI_ADMIN,
    await bcrypt.hash(PASSWORD, 12)
  ]);
});

test.afterAll(async () => {
  const { rows } = await pool.query('SELECT id FROM usuarios WHERE ci = $1', [CI_ADMIN]);
  await pool.query(`DELETE FROM sesiones WHERE sess->>'usuarioId' = $1`, [String(rows[0]?.id)]);
  await pool.query('DELETE FROM usuarios WHERE ci = $1', [CI_ADMIN]);
  if (idEnvio) await pool.query('DELETE FROM titulados WHERE id = $1', [idEnvio]);
  await pool.end();
});

test.describe.configure({ mode: 'serial' });

async function abrirEncuestaTitulados(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Soy Titulado/ }).click();
  await expect(page.getByRole('heading', { name: 'Encuesta a titulados' })).toBeVisible();
}

test('A13 · aviso de privacidad, correo opcional y consentimiento en la encuesta', async ({ page }) => {
  await abrirEncuestaTitulados(page);
  await expect(page.getByRole('heading', { name: 'Aviso de privacidad' })).toBeVisible();
  await expect(page.getByTestId('tit-consentimiento')).not.toBeChecked();
  await expect(page.locator('#tit-sitio_web')).not.toBeInViewport(); // campo trampa fuera de la vista
  await page.getByRole('heading', { name: 'Aviso de privacidad' }).scrollIntoViewIfNeeded();
  await captura(page, 'E01_aviso_privacidad_titulados');
});

test('A11 · ramificación: emprendimiento, no trabaja y asalariado', async ({ page }) => {
  await abrirEncuestaTitulados(page);
  await elegir(page, 'tit-situacion_laboral', 'Emprendimiento propio');
  for (const id of ['origen_emprendimiento', 'entregable_negocio', 'financiamiento_negocio', 'satisfaccion_negocio', 'importancia_formacion_negocio'])
    await expect(page.locator(`#tit-${id}`)).toBeVisible();
  await expect(page.locator('#tit-sector')).toHaveCount(0);
  await expect(page.locator('#tit-remuneracion')).toHaveCount(0);
  await page.locator('#tit-origen_emprendimiento').scrollIntoViewIfNeeded();
  await captura(page, 'E02_rama_emprendimiento');

  await elegir(page, 'tit-situacion_laboral', 'No trabaja');
  await expect(page.locator('#tit-razon_no_trabaja')).toBeVisible();
  await expect(page.locator('#tit-tiempo_primer_empleo')).toHaveCount(0);
  await elegir(page, 'tit-trabajo_previo_sistemas', 'Sí');
  await expect(page.locator('#tit-tiempo_primer_empleo')).toBeVisible();
  await expect(page.locator('#tit-numero_empleos')).toBeVisible();
  await captura(page, 'E03_rama_no_trabaja');

  await elegir(page, 'tit-situacion_laboral', 'Trabaja en una organización');
  for (const id of ['sector', 'cargo', 'remuneracion', 'antiguedad_trabajo', 'medio_obtencion']) await expect(page.locator(`#tit-${id}`)).toBeVisible();
  await expect(page.locator('#tit-origen_emprendimiento')).toHaveCount(0);
});

test('A08/A10 · cohorte y años: rechaza 1e1, 0x10 y 1.234', async ({ page }) => {
  await abrirEncuestaTitulados(page);
  await page.locator('#tit-anio-titulacion').fill('1985');
  for (const valor of ['1e1', '0x10', '1.234']) {
    await page.locator('#tit-vida').fill(valor);
    await page.getByRole('button', { name: 'Guardar encuesta' }).click();
    await expect(page.locator('#tit-vida-error')).toContainText('hasta 2 decimales');
  }
  await expect(page.locator('#tit-anio-titulacion-error')).toContainText('entre 1990 y 2026');
  await page.locator('#tit-vida').scrollIntoViewIfNeeded();
  await captura(page, 'E04_validacion_anios_y_cohorte');
});

test('A12/A13 · sin consentimiento no se envía; con consentimiento queda pendiente y sin enlace al panel', async ({ page }) => {
  await abrirEncuestaTitulados(page);
  await elegir(page, 'tit-edad', '23 - 26 años');
  await elegir(page, 'tit-genero', 'Mujer');
  await page.locator('#tit-anio-titulacion').fill('2021');
  await page.locator('#tit-vida').fill('3');
  await page.locator('#tit-desempleo').fill('0,5');
  await elegir(page, 'tit-formacion_complementaria', 'No');
  await elegir(page, 'tit-interes_posgrado', 'No');
  await elegir(page, 'tit-situacion_laboral', 'Emprendimiento propio');
  await elegir(page, 'tit-origen_emprendimiento', 'Idea propia');
  await elegir(page, 'tit-entregable_negocio', 'Servicio');
  await elegir(page, 'tit-financiamiento_negocio', 'No, financiamiento propio');
  await elegir(page, 'tit-satisfaccion_negocio', 'Satisfecho');
  await elegir(page, 'tit-importancia_formacion_negocio', 'Muy importante');
  for (const grupo of ['Satisfacción global', 'Concordancia entre', 'Existen posgrados afines']) {
    await page.getByRole('group', { name: new RegExp(grupo) }).getByRole('radio').nth(2).click();
  }
  await page.getByRole('button', { name: 'Guardar encuesta' }).click();
  await expect(page.getByText('Debe aceptar el aviso de privacidad')).toBeVisible();
  await captura(page, 'E05_consentimiento_obligatorio');

  await page.getByTestId('tit-consentimiento').check();
  const respuesta = page.waitForResponse((r) => r.url().includes('/api/titulados/enviar'));
  await page.getByRole('button', { name: 'Guardar encuesta' }).click();
  const r = await respuesta;
  expect(r.status()).toBe(201);
  idEnvio = Number((await r.json()).id);
  await expect(page.getByText(/Gracias: se registró su encuesta .* Queda pendiente de revisión/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Ver el perfil/ })).toHaveCount(0);
  await captura(page, 'E06_envio_pendiente_sin_enlace');
  const { rows } = await pool.query('SELECT estado, consentimiento_at FROM titulados WHERE id = $1', [idEnvio]);
  expect(rows[0].estado).toBe('pendiente');
  expect(rows[0].consentimiento_at).not.toBeNull();
});

test('A07/A15/A12 · el admin ve Simulación y Administración, y aprueba el envío pendiente', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Acceso Administrativo/ }).click();
  await page.locator('#ci').fill(CI_ADMIN);
  await page.locator('#password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  const menu = page.getByRole('navigation', { name: 'Secciones' });
  await expect(menu.getByText('Administración')).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Simulación de escenarios' })).toBeVisible();
  await expect(page.getByText('Admin Plan Mejoras')).toBeVisible();

  await menu.getByRole('button', { name: 'Simulación de escenarios' }).click();
  await expect(page.getByRole('heading', { name: /Escenarios/ }).first()).toBeVisible();
  await captura(page, 'E07_simulacion_accesible');
  await page.getByRole('radio', { name: 'B. Becas' }).click();
  await expect(page.getByText('Análisis de sensibilidad')).toBeVisible();
  await expect(page.getByText('Valor esperado del modelo: 90.2 → 109.7')).toBeVisible(); // informe 2 reproducido
  await captura(page, 'E08_simulacion_escenario_B');

  await menu.getByRole('button', { name: 'Pruebas estadísticas' }).click();
  await expect(page.getByText(/Regla única/)).toBeVisible();
  await captura(page, 'E09_regla_unica_chi2');

  await menu.getByRole('button', { name: 'Envíos por revisar' }).click();
  const fila = page.getByTestId('tabla-envios-titulados').getByRole('row').filter({ hasText: String(idEnvio) });
  await expect(fila).toContainText('Pendiente');
  await captura(page, 'E10_envios_por_revisar');
  await fila.getByRole('button', { name: 'Archivar' }).click();
  await expect(page.getByText(`El envío ${idEnvio} quedó como archivado.`)).toBeVisible();
});
