import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const hasViteInstalled = fs.existsSync(path.resolve(import.meta.dirname, 'node_modules/vite'));
const isProduction = process.env.NODE_ENV === 'production' || !hasViteInstalled;

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

interface InterpretacionIA {
  keywords: string;
  localidad: string;
  barrio: string;
  categoria: string;
  orden: 'menor_precio' | 'mayor_descuento' | 'por_vencer' | 'relevancia';
  soloMejorPrecio: boolean;
  maxPrecio: number | null;
  explicacion: string;
}

const cacheBusqueda = new Map<string, { data: InterpretacionIA; expiresAt: number }>();
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQ = 20;
const MAX_RATE_ENTRIES = 1000;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const current = rateBuckets.get(ip);
  if (!current || current.resetAt <= now) {
    if (rateBuckets.size >= MAX_RATE_ENTRIES) {
      for (const [k, v] of rateBuckets) {
        if (v.resetAt <= now) rateBuckets.delete(k);
        if (rateBuckets.size < MAX_RATE_ENTRIES) break;
      }
      if (rateBuckets.size >= MAX_RATE_ENTRIES) {
        const oldest = rateBuckets.keys().next().value;
        if (oldest) rateBuckets.delete(oldest);
      }
    }
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (current.count >= RATE_LIMIT_MAX_REQ) return false;
  current.count += 1;
  return true;
}

function setCache(key: string, data: InterpretacionIA) {
  if (cacheBusqueda.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cacheBusqueda.keys().next().value;
    if (oldestKey) cacheBusqueda.delete(oldestKey);
  }
  cacheBusqueda.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});
app.use(express.json({ limit: '16kb' }));

app.post('/api/buscar-ia', async (req, res) => {
  try {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error:
          'Demasiadas consultas seguidas. Esperá un minuto o seguí usando el buscador instantáneo.',
      });
      return;
    }
    const body = req.body as {
      consulta?: unknown;
      localidades?: unknown;
      categorias?: unknown;
    };

    const consulta = typeof body.consulta === 'string' ? body.consulta.trim().slice(0, 180) : '';
    if (consulta.length < 2) {
      res.status(400).json({ error: 'Escribí al menos 2 caracteres para buscar con IA.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY || !ai) {
      res.status(503).json({
        error:
          'La búsqueda con IA no está configurada todavía. Verificá GEMINI_API_KEY en Settings > Secrets.',
      });
      return;
    }

    const localidades = Array.isArray(body.localidades)
      ? body.localidades
          .filter((v): v is string => typeof v === 'string')
          .map((v) => v.trim().slice(0, 50))
          .filter(Boolean)
          .slice(0, 20)
      : [
          'Volcán',
          'Tumbaya',
          'Purmamarca',
          'Maimará',
          'Tilcara',
          'Huacalera',
          'Uquía',
          'Humahuaca',
        ];
    const categorias = Array.isArray(body.categorias)
      ? body.categorias
          .filter((v): v is string => typeof v === 'string')
          .map((v) => v.trim().slice(0, 50))
          .filter(Boolean)
          .slice(0, 20)
      : [
          'Almacén',
          'Verdulería',
          'Carnicería',
          'Panadería',
          'Gastronomía',
          'Limpieza',
          'Garrafa y Energía',
          'Ferretería',
        ];

    const cacheKey = consulta.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const cached = cacheBusqueda.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ interpretacion: cached.data, desdeCache: true });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      generation_config: {
        thinking_level: 'minimal',
      },
      system_instruction: [
        'Sos un intérprete de búsquedas para Quebrada Ofertas, una vidriera de precios de alimentos y productos básicos en la Quebrada de Humahuaca (Jujuy, Argentina).',
        'Tu tarea es convertir la consulta en lenguaje natural de un vecino en filtros exactos JSON.',
        `Localidades válidas: ${localidades.join(', ')}. Si no menciona ninguna o dice "toda la quebrada", devolvé "".`,
        `Categorías válidas: ${categorias.join(', ')}. Si no aplica una sola categoría clara, devolvé "".`,
        'Para keywords: devolvé solo las palabras clave de producto o marca corregidas (ej: "yerva" -> "yerba", "asucar" -> "azucar", "garafa" -> "garrafa"). Si pregunta solo por ofertas generales de una categoría o localidad, devolvé "".',
        'Para barrio: solo completá si menciona un barrio explícito, si no "".',
        'Para orden: usá "menor_precio" si pide barato/económico/menor precio, "mayor_descuento" si pide ofertas/descuentos/ahorro, "por_vencer" si pide urgente/por vencer/hoy, o "relevancia" si nombra un producto específico sin pedir orden.',
        'Para soloMejorPrecio: true únicamente si pide "mejor precio" o "el más barato comparable".',
        'Para maxPrecio: número entero en ARS solo si indica un tope de precio (ej: "menos de 4000", "hasta $3.500"), de lo contrario null.',
        'Para explicacion: una frase muy breve en español rioplatense/argentino (máx. 14 palabras) resumiendo qué filtros aplicaste.',
      ].join(' '),
      input: `Consulta del vecino: "${consulta}"`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            keywords: { type: 'string' },
            localidad: { type: 'string' },
            barrio: { type: 'string' },
            categoria: { type: 'string' },
            orden: {
              type: 'string',
              enum: ['menor_precio', 'mayor_descuento', 'por_vencer', 'relevancia'],
            },
            soloMejorPrecio: { type: 'boolean' },
            maxPrecio: { type: ['number', 'null'] },
            explicacion: { type: 'string' },
          },
          required: [
            'keywords',
            'localidad',
            'barrio',
            'categoria',
            'orden',
            'soloMejorPrecio',
            'maxPrecio',
            'explicacion',
          ],
        },
      },
    });

    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      res.status(502).json({ error: 'No se pudo interpretar la consulta en este momento.' });
      return;
    }

    const parsed = JSON.parse(rawJson) as Partial<InterpretacionIA>;
    const validLoc =
      typeof parsed.localidad === 'string' && localidades.includes(parsed.localidad)
        ? parsed.localidad
        : '';
    const validCat =
      typeof parsed.categoria === 'string' && categorias.includes(parsed.categoria)
        ? parsed.categoria
        : '';
    const validOrden: InterpretacionIA['orden'] =
      parsed.orden === 'mayor_descuento' ||
      parsed.orden === 'por_vencer' ||
      parsed.orden === 'relevancia'
        ? parsed.orden
        : 'menor_precio';

    const interpretacion: InterpretacionIA = {
      keywords: typeof parsed.keywords === 'string' ? parsed.keywords.trim().slice(0, 80) : '',
      localidad: validLoc,
      barrio: typeof parsed.barrio === 'string' ? parsed.barrio.trim().slice(0, 60) : '',
      categoria: validCat,
      orden: validOrden,
      soloMejorPrecio: Boolean(parsed.soloMejorPrecio),
      maxPrecio:
        typeof parsed.maxPrecio === 'number' && Number.isFinite(parsed.maxPrecio) && parsed.maxPrecio > 0
          ? Math.round(parsed.maxPrecio)
          : null,
      explicacion:
        typeof parsed.explicacion === 'string' && parsed.explicacion.trim()
          ? parsed.explicacion.trim().slice(0, 140)
          : 'Filtros aplicados según tu consulta.',
    };

    setCache(cacheKey, interpretacion);
    res.json({ interpretacion, desdeCache: false });
  } catch (error) {
    console.error('Error en /api/buscar-ia:', error);
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({
        error:
          'Se alcanzó el límite temporal de consultas con IA. Podés seguir usando el buscador local instantáneo.',
      });
      return;
    }
    if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
      res.status(403).json({
        error:
          'La clave API de Gemini no es válida o no tiene permisos. Revisala en Settings > Secrets.',
      });
      return;
    }
    res.status(500).json({
      error: 'No pudimos conectar con el servicio de IA. Probá nuevamente o usá la búsqueda normal.',
    });
  }
});

async function start() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    // Vite 8 injects /@vite/client even when hmr/ws are disabled and calls
    // transport.connect() unconditionally, causing a failing WebSocket error
    // behind the preview proxy. Keep all exported helpers intact (e.g.
    // updateStyle/removeStyle for CSS) and skip opening the socket.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const transformed = await vite.transformRequest('/@vite/client');
        if (!transformed?.code) {
          next();
          return;
        }
        const patched = transformed.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled in preview proxy */'
          )
          .replace(
            'setupForwardConsoleHandler(transport, forwardConsole);',
            '/* console forwarding disabled with HMR */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return;'
          );
        res.type('application/javascript').setHeader('Cache-Control', 'no-cache').send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(import.meta.dirname, 'dist');
    const staticAssetExt = /\.(js|mjs|css|png|jpg|jpeg|webp|svg|ico|json|webmanifest|map|txt|xml|woff|woff2)$/i;

    app.use(
      express.static(distPath, {
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/(index\.html|sw\.js|manifest\.webmanifest|registerSW\.js)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'no-cache');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      })
    );

    app.use('/api', (_req, res) => {
      res.status(404).json({ error: 'Endpoint no encontrado.' });
    });

    app.get('*', (req, res) => {
      // Evitar soft-404 en archivos estáticos inexistentes (robots, sitemap, js, css, etc.)
      if (staticAssetExt.test(req.path)) {
        res.status(404).type('text/plain').send('No encontrado');
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache').sendFile(indexFile);
      } else {
        res.status(404).send('App no compilada. Ejecutá npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Quebrada Ofertas server escuchando en http://0.0.0.0:${PORT}`);
  });
}

start();
