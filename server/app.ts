/**
 * Aplicación Express de la API (/api/*). Solo adapta los manejadores de server/handlers,
 * que no dependen de Express (se pueden reutilizar como funciones serverless de Vercel).
 * Aquí se agregan lo propio de HTTP: sesión, control de acceso y límite de intentos.
 */

import express from 'express';
import helmet from 'helmet';
import path from 'path';
import { RUTAS, type Acceso, type Manejador } from './handlers';
import type { Metodo } from './handlers/tipos';
import { cerrarSesion, crearLimiteEnvios, crearLimiteLogin, crearMiddlewareSesion, enProduccion, iniciarSesion, requiereAdmin, requiereSesion } from './sesion';

/** Base oficial (microdatos): fuera de public/, solo se entrega a administradores (plan de mejoras, A03 y A13). */
export const RUTA_BASE_PRIVADA = path.join(process.cwd(), 'data', 'privado', 'Base_Limpia_Titulados_Empleadores.xlsx');

/** Primer valor de cada parámetro de la URL (?a=1&a=2 → a: '1'). */
function parametros(query: express.Request['query']): Record<string, string> {
  const resultado: Record<string, string> = {};
  for (const [clave, valor] of Object.entries(query)) {
    const primero = Array.isArray(valor) ? valor[0] : valor;
    if (typeof primero === 'string') resultado[clave] = primero;
  }
  return resultado;
}

/** Convierte un manejador independiente en un middleware de Express. */
function adaptar(manejador: Manejador): express.RequestHandler {
  return async (req, res) => {
    const { status, body, sesion } = await manejador({
      body: req.body,
      params: req.params as Record<string, string>,
      query: parametros(req.query),
      usuario: res.locals.usuario
    });
    if (sesion === 'cerrar') await cerrarSesion(req, res);
    else if (sesion) await iniciarSesion(req, sesion.usuarioId);
    res.status(status).json(body);
  };
}

const CONTROL_ACCESO: Record<Acceso, express.RequestHandler[]> = {
  publico: [],
  sesion: [requiereSesion],
  admin: [requiereSesion, requiereAdmin]
};

const METODOS: Record<Metodo, 'get' | 'post' | 'patch' | 'delete'> = { GET: 'get', POST: 'post', PATCH: 'patch', DELETE: 'delete' };

export function crearApp() {
  const app = express();
  app.disable('x-powered-by');
  // Cabeceras de seguridad (plan de mejoras, A13). La CSP permite los estilos en línea de Recharts.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"]
        }
      },
      crossOriginEmbedderPolicy: false
    })
  );
  // En producción la app corre detrás de un proxy HTTPS: req.ip y la cookie Secure dependen de esto.
  if (enProduccion()) app.set('trust proxy', 1);
  // Una encuesta ocupa pocos KB; se rechazan cuerpos más grandes.
  app.use(express.json({ limit: '100kb' }));
  // Los datos cambian con cada encuesta: ninguna respuesta GET se guarda en caché (navegador ni proxy).
  app.use('/api', (req, res, next) => {
    if (req.method === 'GET') res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', crearMiddlewareSesion());
  app.post('/api/auth/login', crearLimiteLogin());
  const limiteEnvios = crearLimiteEnvios();
  app.post('/api/titulados/enviar', limiteEnvios);
  app.post('/api/empleadores/enviar', limiteEnvios);
  // Descarga de la base oficial: solo administradores; nunca como archivo estático público.
  app.get('/api/admin/base', requiereSesion, requiereAdmin, (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.download(RUTA_BASE_PRIVADA, 'Base_Limpia_Titulados_Empleadores.xlsx');
  });

  for (const [ruta, { acceso, ...manejadores }] of Object.entries(RUTAS)) {
    for (const [metodo, manejador] of Object.entries(manejadores) as Array<[Metodo, Manejador]>) {
      app[METODOS[metodo]](ruta, ...CONTROL_ACCESO[acceso], adaptar(manejador));
    }
  }

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
  });

  if (enProduccion()) {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.use((req, res) => {
      // Una ruta con extensión (p. ej. /data/Base_Limpia….xlsx) que no existe en dist es un 404,
      // no la portada: así ningún archivo de datos se confunde con la aplicación (A03, A13).
      if (/\.[a-z0-9]+$/i.test(req.path)) {
        res.status(404).type('text/plain').send('No encontrado');
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
  // Errores no controlados (base caída, JSON mal formado…): sin detalles internos al cliente.
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const estado = (err as { status?: number }).status;
    if (estado === 400) {
      res.status(400).json({ errores: { cuerpo: 'JSON mal formado' } });
      return;
    }
    if (estado === 413) {
      res.status(413).json({ errores: { cuerpo: 'La petición es demasiado grande' } });
      return;
    }
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  });

  return app;
}
