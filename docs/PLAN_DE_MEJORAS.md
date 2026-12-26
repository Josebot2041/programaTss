# Plan de mejoras: correcciones aplicadas en la herramienta

Evaluación cruzada del Grupo 8 al Grupo 14 (Instrumento de Ponderación ARCU-SUR, 80/100).
Este documento registra qué se corrigió en el código de la rama `mejoras-interfaz`, con qué prueba
se comprueba y dónde está la evidencia. Las acciones que son del informe (anexos, conciliación,
redacción) se atienden en el Excel y el Word de la Actividad 5.

## Estado por acción

| Acción | Indicador | Qué se hizo en la herramienta | Prueba | Evidencia |
|---|---|---|---|---|
| A03 | I2.6 | La base salió de `public/data`; la sirve `/api/admin/base` solo a administradores; las rutas con extensión inexistentes responden 404 en producción. | `server/envios.test.ts` (base no pública; 404 en producción) | — |
| A05 | I3.6 | La rama «Emprendimiento propio» pregunta origen, entregable, financiamiento, satisfacción e importancia de la formación. | `validacion.test.ts`, `plan-mejoras.spec.ts` A11 | E02 |
| A07 | I4.1 | «Simulación de escenarios» en el menú; sección Administración visible para el admin (DEF-09); nombre y rol en la barra superior; radar HU4 en «Plan de estudios». | `render.test.tsx`, `plan-mejoras.spec.ts` A07 | E07, E08 |
| A08 | I4.2 | Año de titulación (cohorte, 1990–2026) en formulario, API, base e importador. | `validacion.test.ts` | E04 |
| A09 | I4.5 | El índice de empleadores explica TA = 100, PA = 50, TD = 0 y que 50 es «parcialmente de acuerdo». La escala de 4 niveles simétricos queda para la próxima aplicación (cambiarla ahora mezclaría escalas en la misma base). | revisión visual | — |
| A10 | I4.6 | Una sola validación compartida por formulario y API; años con hasta 2 decimales (`1e1`, `0x10`, `1.234` se rechazan); la API acepta número o texto numérico; contraseña mínima de 8 caracteres. | `validacion.test.ts`, `envios.test.ts`, `plan-mejoras.spec.ts` A08 | E04 |
| A11 | I4.7 | Ramas por perfil: asalariado (sector, rubro, cargo, remuneración, antigüedad, medio, tiempo y número de empleos, pertinencia), emprendimiento (5 preguntas propias) y no trabaja (razón, ¿trabajó antes?, tiempo al primer empleo y número de empleos). | `validacion.test.ts`, `plan-mejoras.spec.ts` A11 | E02, E03 |
| A12 | I4.8 | Correo opcional guardado como huella HMAC-SHA256 con índice único (409 si se repite); campo trampa; límite de envíos por IP; envíos `pendiente` fuera de la base oficial; pantalla «Envíos por revisar» para aprobar, archivar o eliminar; los registros de formulario anteriores (185, 186, organización 79) pasan a `pendiente`; las pruebas usan una base congelada. | `envios.test.ts`, `plan-mejoras.spec.ts` A12 | E06, E10 |
| A13 | I4.9 | Aviso de privacidad y consentimiento obligatorio (se guarda la fecha); cuentas nuevas desactivadas hasta aprobación; sin enlace al panel para visitantes; `helmet` con CSP. | `auth.test.ts`, `envios.test.ts`, `plan-mejoras.spec.ts` A13 | E01, E05, E06 |
| A14 | I4.10 | Catálogo único de instituciones (con IBNORCA); rubro «Análisis de datos / inteligencia de negocios» y cargo «Control de calidad de software» agregados; las columnas nuevas no generan avisos falsos. `db:seed` carga 179/78 sin advertencias. | `npm run db:verificar` | — |
| A15 | I4.14 | Escenario B con los parámetros del informe 2 (50 réplicas, P(inscribirse sin beca) = 10 %): valor esperado 90,2 → 109,7. Supuestos editables y marcados; IC de cada escenario y de la diferencia en lugar de la t de Welch; análisis de sensibilidad ±5 % y ±10 %; réplicas necesarias n ≥ (1,96·s/E)². | `simulacion.test.ts`, `render.test.tsx`, `plan-mejoras.spec.ts` A15 | E08 |
| A16 | I5.1 | Regla única: χ² de Pearson si todas las E ≥ 5; Fisher en 2×2 con alguna E < 5; sin conclusión si una tabla mayor no cumple Cochran. Se muestran las tablas observada y esperada. | `estadistica.test.ts`, `analisis.test.ts` | E09 |
| A17 | I5.2 | Generador de escenarios mixto de período 2³² (a = 1 664 525, c = 1 013 904 223): cada ejecución usa menos del 10 % del período. El generador de la materia (8121, 28411, 100 000) se sigue validando en la pestaña «Generador». | `simulacion.test.ts` | E08 |

## Trazabilidad historia de usuario → módulo → prueba

| HU | Módulo | Pruebas automatizadas | Estado |
|---|---|---|---|
| HU1 Perfil y trayectoria | Encuesta a titulados, «Perfil de los titulados» | `validacion.test.ts`, `analisis.test.ts` (HU1), `plan-mejoras.spec.ts` | Cumplida (con cohorte) |
| HU2 Demanda de posgrado | Encuesta, «Perfil de los titulados», escenario A | `analisis.test.ts` (HU2), `simulacion.test.ts` | Cumplida |
| HU3 Relaciones entre variables | «Pruebas estadísticas» | `estadistica.test.ts`, `analisis.test.ts` (HU3, Tabla 4) | Cumplida (regla única) |
| HU4 Valoración de la formación | «Plan de estudios» (radar e índice) | `analisis.test.ts` (HU4), `render.test.tsx` | Cumplida |
| HU5 Exportación e importación | «Administración → Titulados/Empleadores», importador | `exportador.test.ts`, `importador.test.ts` | Cumplida |

## Pendiente fuera del código

- **Repositorio público:** el repositorio de GitHub es público, así que la base y su historial se
  pueden descargar desde ahí. El dueño del repositorio debe ponerlo en privado.
- **Producción:** ejecutar `npm run db:init` una vez contra la base de Render y definir `HUELLA_SECRET`.

## Cómo correr las pruebas

```bash
npm test                                              # 302 pruebas (unitarias + API con PostgreSQL)
E2E_CANAL=chrome npx playwright test tests/plan-mejoras.spec.ts   # 5 pruebas de extremo a extremo
npm run db:verificar                                  # base 179/78 idéntica al Excel
```
