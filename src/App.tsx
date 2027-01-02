import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { Menu, X } from 'lucide-react';
import { ADMIN_EMAIL, auth, googleProvider, testFirestoreConnection } from './lib/firebase.ts';
import type {
  AvisoVecino,
  AvisoVecinoConScore,
  Comercio,
  ComercioAdminNota,
  ConfiguracionGlobal,
  EstadoComercial,
  ModeracionEstado,
  Oferta,
  OfertaPublica,
  PlanTipo,
  RutaApp,
  UnidadMedida,
} from './types/models.ts';
import {
  actualizarComercioAdmin,
  actualizarPerfilComercio,
  cambiarEstadoOferta,
  crearAvisoVecino,
  eliminarAvisoVecinoAdmin,
  eliminarComercioAdmin,
  eliminarOferta,
  guardarConfiguracionGlobal,
  guardarOfertaComerciante,
  listarAvisosVecinosPublicos,
  listarComerciosPublicos,
  listarNotasAdmin,
  listarOfertasDeOwner,
  listarOfertasPublicasFirestore,
  listarTodasOfertasAdmin,
  listarTodosAvisosAdmin,
  listarTodosComerciosAdmin,
  moderarAvisoVecinoAdmin,
  moderarOfertaAdmin,
  obtenerComercioPorOwner,
  obtenerConfiguracionGlobal,
  registrarComercioSolicitud,
  sembrarCatalogoInicialAdmin,
  votarAvisoVecino,
} from './lib/firestoreService.ts';
import {
  enriquecerAvisosPublicos,
  leerVotosLocales,
  registrarAvisoCreadoLocal,
  registrarVotoLocal,
  VIGENCIA_AVISO_HORAS,
  type TipoVotoAviso,
} from './lib/avisos.ts';
import { construirVistaOfertasPublicas } from './lib/busqueda.ts';
import { loadOfflineSnapshot, saveOfflineSnapshot } from './lib/offlineCache.ts';
import { AVISOS_SEED, COMERCIOS_SEED, CONFIG_DEFAULT, OFERTAS_SEED } from './data/seedData.ts';
import { GuardaAndina } from './components/ui/GuardaAndina.tsx';
import { PWAInstallButton } from './components/ui/PWAInstallButton.tsx';
import { OfflineIndicator } from './components/ui/OfflineIndicator.tsx';
import { ModalDetalleOferta } from './components/ofertas/ModalDetalleOferta.tsx';
import { ModalNuevoAviso } from './components/avisos/ModalNuevoAviso.tsx';
import { VidrieraView } from './views/VidrieraView.tsx';
import { MejoresPreciosView } from './views/MejoresPreciosView.tsx';
import { AvisosVecinosView } from './views/AvisosVecinosView.tsx';
import { ComercioDetalleView, ComerciosView } from './views/ComerciosView.tsx';
import { IngresarView } from './views/IngresarView.tsx';
import { PanelComercioView } from './views/PanelComercioView.tsx';
import { AdminView } from './views/AdminView.tsx';
import { LegalView } from './views/LegalView.tsx';

const AUTH_INTENT_KEY = 'quebrada_auth_intent';

function parseHash(): RutaApp {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (hash === 'ofertas') return { vista: 'vidriera' };
  if (hash === 'mejores-precios') return { vista: 'mejores-precios' };
  if (hash === 'comercios') return { vista: 'comercios' };
  if (hash.startsWith('comercio/')) {
    return { vista: 'comercio-detalle', slug: decodeURIComponent(hash.slice('comercio/'.length)) };
  }
  if (hash === 'ingresar') return { vista: 'ingresar' };
  if (hash === 'panel-comercio') return { vista: 'panel-comercio' };
  if (hash === 'admin') return { vista: 'admin' };
  if (hash === 'privacidad') return { vista: 'privacidad' };
  if (hash === 'terminos') return { vista: 'terminos' };
  return { vista: 'avisos' };
}

function hashForRuta(ruta: RutaApp): string {
  switch (ruta.vista) {
    case 'vidriera':
      return '#/ofertas';
    case 'mejores-precios':
      return '#/mejores-precios';
    case 'comercios':
      return '#/comercios';
    case 'comercio-detalle':
      return `#/comercio/${encodeURIComponent(ruta.slug)}`;
    case 'ingresar':
      return '#/ingresar';
    case 'panel-comercio':
      return '#/panel-comercio';
    case 'admin':
      return '#/admin';
    case 'privacidad':
      return '#/privacidad';
    case 'terminos':
      return '#/terminos';
    default:
      return '#/';
  }
}

export default function App() {
  const [ruta, setRuta] = useState<RutaApp>(() => parseHash());
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authListo, setAuthListo] = useState(false);

  const [config, setConfig] = useState<ConfiguracionGlobal>(CONFIG_DEFAULT);
  const [comerciosPublicos, setComerciosPublicos] = useState<Comercio[]>(() =>
    import.meta.env.DEV ? COMERCIOS_SEED : []
  );
  const [ofertasRaw, setOfertasRaw] = useState<Oferta[]>(() =>
    import.meta.env.DEV ? OFERTAS_SEED : []
  );
  const [avisosRaw, setAvisosRaw] = useState<AvisoVecino[]>(() =>
    import.meta.env.DEV ? AVISOS_SEED : []
  );
  const [usandoVistaPrevia, setUsandoVistaPrevia] = useState<boolean>(() => import.meta.env.DEV);
  const [ultimaSync, setUltimaSync] = useState<Date | null>(null);
  const [cargandoPublico, setCargandoPublico] = useState(true);

  const [ofertaSeleccionada, setOfertaSeleccionada] = useState<OfertaPublica | null>(null);

  // Estado de avisos vecinales
  const [votosLocales, setVotosLocales] = useState<Record<string, TipoVotoAviso>>(() =>
    leerVotosLocales()
  );
  const [votandoId, setVotandoId] = useState<string | null>(null);
  const [modalAvisoAbierto, setModalAvisoAbierto] = useState(false);
  const [localidadAvisoInicial, setLocalidadAvisoInicial] = useState<string | undefined>(undefined);
  const [avisoToast, setAvisoToast] = useState<string | null>(null);

  // Estado del comerciante autenticado
  const [miComercio, setMiComercio] = useState<Comercio | null>(null);
  const [misOfertas, setMisOfertas] = useState<Oferta[]>([]);

  // Estado admin
  const [todosComercios, setTodosComercios] = useState<Comercio[]>([]);
  const [notasAdmin, setNotasAdmin] = useState<Record<string, ComercioAdminNota>>({});
  const [todasOfertas, setTodasOfertas] = useState<Oferta[]>([]);
  const [todosAvisosAdmin, setTodosAvisosAdmin] = useState<AvisoVecino[]>([]);

  const esAdmin = Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);

  const navegar = useCallback((nuevaRuta: RutaApp) => {
    window.location.hash = hashForRuta(nuevaRuta);
    setRuta(nuevaRuta);
    setMenuMovilAbierto(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onHash = () => setRuta(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Hidratación inmediata desde caché offline y recarga en segundo plano desde Firestore
  const cargarDatosPublicos = useCallback(async () => {
    try {
      const [cfg, coms, ofs, avs] = await Promise.all([
        obtenerConfiguracionGlobal(),
        listarComerciosPublicos(),
        listarOfertasPublicasFirestore(),
        listarAvisosVecinosPublicos(),
      ]);
      setConfig(cfg);
      if (!import.meta.env.DEV || coms.length > 0 || ofs.length > 0) {
        setComerciosPublicos(coms);
        setOfertasRaw(ofs);
        setAvisosRaw(avs);
        setUsandoVistaPrevia(false);
        setUltimaSync(new Date());
        saveOfflineSnapshot(cfg, coms, ofs, avs);
      } else {
        setComerciosPublicos(COMERCIOS_SEED);
        setOfertasRaw(OFERTAS_SEED);
        setAvisosRaw(avs.length > 0 ? avs : AVISOS_SEED);
        setUsandoVistaPrevia(true);
      }
    } catch (err) {
      console.warn('No se pudo actualizar desde Firestore; usando caché offline o vista previa.', err);
      const cached = loadOfflineSnapshot();
      if (cached) {
        setConfig(cached.config);
        setComerciosPublicos(cached.comercios);
        setOfertasRaw(cached.ofertas);
        setAvisosRaw(cached.avisos ?? []);
        setUltimaSync(cached.savedAt);
        setUsandoVistaPrevia(false);
      }
    } finally {
      setCargandoPublico(false);
    }
  }, []);

  useEffect(() => {
    const cached = loadOfflineSnapshot();
    if (cached) {
      setConfig(cached.config);
      setComerciosPublicos(cached.comercios);
      setOfertasRaw(cached.ofertas);
      setAvisosRaw(cached.avisos ?? []);
      setUltimaSync(cached.savedAt);
      setUsandoVistaPrevia(false);
      setCargandoPublico(false);
    }
    testFirestoreConnection();
    cargarDatosPublicos();
  }, [cargarDatosPublicos]);

  const mostrarToast = useCallback((texto: string) => {
    setAvisoToast(texto);
    window.setTimeout(() => {
      setAvisoToast((actual) => (actual === texto ? null : actual));
    }, 4500);
  }, []);

  // Suscripción a Firebase Auth + resultado de signInWithRedirect (fallback móvil/PWA)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthListo(true);
    });
    getRedirectResult(auth)
      .then((cred) => {
        if (!cred?.user) return;
        const intent = sessionStorage.getItem(AUTH_INTENT_KEY);
        sessionStorage.removeItem(AUTH_INTENT_KEY);
        if (intent === 'aviso') {
          mostrarToast('Sesión iniciada. Ya podés publicar o confirmar avisos.');
          return;
        }
        if (cred.user.emailVerified && cred.user.email === ADMIN_EMAIL) {
          navegar({ vista: 'admin' });
        } else {
          navegar({ vista: 'panel-comercio' });
        }
      })
      .catch((err) => {
        sessionStorage.removeItem(AUTH_INTENT_KEY);
        console.warn('No se pudo completar el inicio de sesión por redirección.', err);
      });
    return unsub;
  }, [navegar, mostrarToast]);

  // Carga de datos privados del comerciante
  const cargarDatosComerciante = useCallback(async (uid: string) => {
    const [com, ofs] = await Promise.all([
      obtenerComercioPorOwner(uid),
      listarOfertasDeOwner(uid),
    ]);
    setMiComercio(com);
    setMisOfertas(ofs);
  }, []);

  useEffect(() => {
    if (!authListo || !user) {
      setMiComercio(null);
      setMisOfertas([]);
      return;
    }
    cargarDatosComerciante(user.uid).catch((e) => console.error(e));
  }, [authListo, user, cargarDatosComerciante]);

  // Carga de datos de administración
  const cargarDatosAdmin = useCallback(async () => {
    const [coms, notas, ofs, avs] = await Promise.all([
      listarTodosComerciosAdmin(),
      listarNotasAdmin(),
      listarTodasOfertasAdmin(),
      listarTodosAvisosAdmin(),
    ]);
    setTodosComercios(coms);
    setNotasAdmin(notas);
    setTodasOfertas(ofs);
    setTodosAvisosAdmin(avs);
  }, []);

  useEffect(() => {
    if (!authListo || !esAdmin) {
      setTodosComercios([]);
      setNotasAdmin({});
      setTodasOfertas([]);
      setTodosAvisosAdmin([]);
      return;
    }
    cargarDatosAdmin().catch((e) => console.error(e));
  }, [authListo, esAdmin, cargarDatosAdmin]);

  const ofertasPublicas = useMemo(
    () => construirVistaOfertasPublicas(ofertasRaw, comerciosPublicos),
    [ofertasRaw, comerciosPublicos]
  );

  const avisosPublicos = useMemo(
    () => enriquecerAvisosPublicos(avisosRaw),
    [avisosRaw]
  );

  const abrirNuevoAviso = useCallback((localidadSugerida?: string) => {
    setLocalidadAvisoInicial(localidadSugerida || undefined);
    setModalAvisoAbierto(true);
  }, []);

  const autenticarConGoogle = useCallback(
    async (intent: 'ingresar' | 'aviso') => {
      sessionStorage.setItem(AUTH_INTENT_KEY, intent);
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        sessionStorage.removeItem(AUTH_INTENT_KEY);
        if (intent === 'ingresar') {
          if (cred.user.emailVerified && cred.user.email === ADMIN_EMAIL) {
            navegar({ vista: 'admin' });
          } else {
            navegar({ vista: 'panel-comercio' });
          }
        } else {
          mostrarToast('Sesión iniciada. Ya podés publicar o confirmar avisos.');
        }
      } catch (err) {
        const code = (err as { code?: string })?.code ?? '';
        if (
          code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment' ||
          code === 'auth/web-storage-unsupported'
        ) {
          await signInWithRedirect(auth, googleProvider);
          return;
        }
        sessionStorage.removeItem(AUTH_INTENT_KEY);
        throw err;
      }
    },
    [navegar, mostrarToast]
  );

  const handleIngresarGoogle = useCallback(
    () => autenticarConGoogle('ingresar'),
    [autenticarConGoogle]
  );

  const handleIngresarParaAviso = useCallback(
    () => autenticarConGoogle('aviso'),
    [autenticarConGoogle]
  );

  const handleCrearAviso = useCallback(
    async (datos: {
      producto: string;
      marca: string;
      categoria: string;
      etiqueta_comparable: string | null;
      precio_reportado: number;
      unidad_medida: UnidadMedida;
      comercio_nombre: string;
      localidad: string;
      barrio: string;
      direccion_referencia: string;
    }) => {
      if (usandoVistaPrevia) {
        const ahora = new Date();
        const nuevo: AvisoVecino = {
          id: `av-local-${Date.now().toString(36)}`,
          ...datos,
          confirmaciones: 0,
          desactualizados: 0,
          moderacion_estado: 'aprobada',
          autor_uid: user?.uid ?? null,
          autor_verificado: Boolean(user?.emailVerified),
          creadoEn: ahora,
          venceEn: new Date(ahora.getTime() + VIGENCIA_AVISO_HORAS * 60 * 60 * 1000),
        };
        setAvisosRaw((prev) => [nuevo, ...prev]);
        registrarAvisoCreadoLocal();
        mostrarToast('¡Gracias! Tu aviso quedó publicado por 48 horas.');
        navegar({ vista: 'avisos' });
        return;
      }

      if (!user || !user.emailVerified) {
        throw new Error('Iniciá sesión con tu cuenta de Google verificada para publicar un aviso.');
      }

      await crearAvisoVecino(datos, user.uid, true);
      registrarAvisoCreadoLocal();
      await cargarDatosPublicos();
      if (esAdmin) {
        await cargarDatosAdmin();
      }
      mostrarToast('¡Gracias! Tu aviso quedó publicado por 48 horas.');
      navegar({ vista: 'avisos' });
    },
    [usandoVistaPrevia, user, esAdmin, cargarDatosPublicos, cargarDatosAdmin, mostrarToast, navegar]
  );

  const handleVotarAviso = useCallback(
    async (aviso: AvisoVecinoConScore, tipo: TipoVotoAviso) => {
      if (votosLocales[aviso.id] || votandoId) return;
      if (!usandoVistaPrevia && !aviso.id.startsWith('av-local-') && (!user || !user.emailVerified)) {
        mostrarToast('Iniciá sesión con Google para confirmar o reportar precios.');
        return;
      }
      setVotandoId(aviso.id);
      const campo = tipo === 'confirmar' ? 'confirmaciones' : 'desactualizados';

      // Actualización optimista inmediata
      setAvisosRaw((prev) =>
        prev.map((a) => (a.id === aviso.id ? { ...a, [campo]: a[campo] + 1 } : a))
      );
      registrarVotoLocal(aviso.id, tipo);
      setVotosLocales((prev) => ({ ...prev, [aviso.id]: tipo }));

      try {
        if (!usandoVistaPrevia && !aviso.id.startsWith('av-local-') && user) {
          await votarAvisoVecino(aviso.id, tipo, user.uid);
        }
        mostrarToast(
          tipo === 'confirmar'
            ? 'Confirmación registrada. ¡Gracias por validar el precio!'
            : 'Reporte registrado. Con 3 avisos de aumento se oculta solo.'
        );
      } catch (err) {
        console.error('Error al votar aviso:', err);
        const msg = err instanceof Error ? err.message : '';
        const esDuplicado = msg.includes('permission-denied') || msg.includes('already-exists');
        setAvisosRaw((prev) =>
          prev.map((a) => (a.id === aviso.id ? { ...a, [campo]: Math.max(0, a[campo] - 1) } : a))
        );
        if (!esDuplicado) {
          setVotosLocales((prev) => {
            const copia = { ...prev };
            delete copia[aviso.id];
            return copia;
          });
        }
        mostrarToast(
          esDuplicado
            ? 'Ya registraste tu voto para este aviso.'
            : 'No pudimos guardar tu voto en este momento.'
        );
      } finally {
        setVotandoId(null);
      }
    },
    [votosLocales, votandoId, usandoVistaPrevia, user, mostrarToast]
  );

  const comercioActualDetalle = useMemo(() => {
    if (ruta.vista !== 'comercio-detalle') return null;
    return comerciosPublicos.find((c) => c.slug === ruta.slug) ?? null;
  }, [ruta, comerciosPublicos]);

  const ofertasDelComercioDetalle = useMemo(() => {
    if (!comercioActualDetalle) return [];
    return ofertasPublicas.filter((o) => o.comercio_id === comercioActualDetalle.id);
  }, [comercioActualDetalle, ofertasPublicas]);

  const handleSalir = async () => {
    await signOut(auth);
    navegar({ vista: 'vidriera' });
  };

  const nombreEtiquetaSeleccionada = useMemo(() => {
    if (!ofertaSeleccionada?.etiqueta_comparable) return undefined;
    return config.etiquetas_comparables.find(
      (e) => e.slug === ofertaSeleccionada.etiqueta_comparable
    )?.nombre;
  }, [ofertaSeleccionada, config.etiquetas_comparables]);

  return (
    <div className="min-h-screen bg-adobe text-obsidiana flex flex-col">
      {/* Top Bar Contract: 3 zonas exactas separadas por gap-8 */}
      <header className="sticky top-0 z-40 bg-adobe/95 backdrop-blur border-b border-piedra">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zona 1: Wordmark de 1 sola línea */}
          <button
            type="button"
            onClick={() => navegar({ vista: 'avisos' })}
            className="font-display text-lg font-bold tracking-tight text-obsidiana whitespace-nowrap shrink-0 cursor-pointer"
          >
            Quebrada Ofertas
          </button>

          {/* Zona 2: enlaces de texto limpios (Avisos primero como bienvenida) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-tierra" aria-label="Navegación principal">
            <button
              type="button"
              onClick={() => navegar({ vista: 'avisos' })}
              className={`whitespace-nowrap shrink-0 hover:text-obsidiana transition-colors cursor-pointer ${
                ruta.vista === 'avisos' ? 'text-obsidiana underline underline-offset-8 decoration-terracota decoration-2' : ''
              }`}
            >
              Avisos
            </button>
            <button
              type="button"
              onClick={() => navegar({ vista: 'vidriera' })}
              className={`whitespace-nowrap shrink-0 hover:text-obsidiana transition-colors cursor-pointer ${
                ruta.vista === 'vidriera' ? 'text-obsidiana underline underline-offset-8 decoration-terracota decoration-2' : ''
              }`}
            >
              Ofertas
            </button>
            <button
              type="button"
              onClick={() => navegar({ vista: 'mejores-precios' })}
              className={`whitespace-nowrap shrink-0 hover:text-obsidiana transition-colors cursor-pointer ${
                ruta.vista === 'mejores-precios' ? 'text-obsidiana underline underline-offset-8 decoration-terracota decoration-2' : ''
              }`}
            >
              Canasta básica
            </button>
            <button
              type="button"
              onClick={() => navegar({ vista: 'comercios' })}
              className={`whitespace-nowrap shrink-0 hover:text-obsidiana transition-colors cursor-pointer ${
                ruta.vista === 'comercios' || ruta.vista === 'comercio-detalle'
                  ? 'text-obsidiana underline underline-offset-8 decoration-terracota decoration-2'
                  : ''
              }`}
            >
              Comercios
            </button>
            {user && (
              <button
                type="button"
                onClick={() => navegar({ vista: 'panel-comercio' })}
                className={`whitespace-nowrap shrink-0 hover:text-obsidiana transition-colors cursor-pointer ${
                  ruta.vista === 'panel-comercio' ? 'text-obsidiana underline underline-offset-8 decoration-terracota decoration-2' : ''
                }`}
              >
                Mi comercio
              </button>
            )}
            {esAdmin && (
              <button
                type="button"
                onClick={() => navegar({ vista: 'admin' })}
                className={`whitespace-nowrap shrink-0 hover:text-obsidiana transition-colors cursor-pointer ${
                  ruta.vista === 'admin' ? 'text-obsidiana underline underline-offset-8 decoration-terracota decoration-2' : ''
                }`}
              >
                Admin
              </button>
            )}
          </nav>

          {/* Zona 3: 1 acción principal + menú móvil */}
          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={handleSalir}
                className="px-4 py-2 text-xs font-medium bg-adobe-soft border border-piedra-dark text-obsidiana rounded-lg hover:bg-piedra transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Salir
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navegar({ vista: 'ingresar' })}
                className="px-4 py-2 text-xs font-medium bg-terracota text-white rounded-lg hover:bg-terracota-dark transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ingresar
              </button>
            )}

            <button
              type="button"
              onClick={() => setMenuMovilAbierto((v) => !v)}
              aria-label="Abrir menú"
              className="md:hidden p-2 text-obsidiana hover:bg-adobe-soft rounded-lg cursor-pointer"
            >
              {menuMovilAbierto ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Menú desplegable móvil */}
        {menuMovilAbierto && (
          <nav className="md:hidden border-t border-piedra bg-salinas px-4 py-3 flex flex-col gap-1 text-sm font-medium">
            <button type="button" onClick={() => navegar({ vista: 'avisos' })} className="text-left py-2.5 px-2 rounded-lg hover:bg-adobe">Avisos</button>
            <button type="button" onClick={() => navegar({ vista: 'vidriera' })} className="text-left py-2.5 px-2 rounded-lg hover:bg-adobe">Ofertas</button>
            <button type="button" onClick={() => navegar({ vista: 'mejores-precios' })} className="text-left py-2.5 px-2 rounded-lg hover:bg-adobe">Canasta básica</button>
            <button type="button" onClick={() => navegar({ vista: 'comercios' })} className="text-left py-2.5 px-2 rounded-lg hover:bg-adobe">Comercios</button>
            {user && (
              <button type="button" onClick={() => navegar({ vista: 'panel-comercio' })} className="text-left py-2.5 px-2 rounded-lg hover:bg-adobe">Mi comercio</button>
            )}
            {esAdmin && (
              <button type="button" onClick={() => navegar({ vista: 'admin' })} className="text-left py-2.5 px-2 rounded-lg hover:bg-adobe">Admin</button>
            )}
            <div className="pt-2 border-t border-piedra">
              <PWAInstallButton />
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {ruta.vista === 'vidriera' && (
          <VidrieraView
            config={config}
            ofertasPublicas={ofertasPublicas}
            cantidadAvisosVecinos={avisosPublicos.length}
            cargando={cargandoPublico}
            usandoVistaPrevia={usandoVistaPrevia}
            onVerDetalle={setOfertaSeleccionada}
            onIrComercio={(slug) => navegar({ vista: 'comercio-detalle', slug })}
            onIrMejoresPrecios={() => navegar({ vista: 'mejores-precios' })}
            onIrAvisos={() => navegar({ vista: 'avisos' })}
            onAbrirNuevoAviso={abrirNuevoAviso}
            onIrIngresar={() => navegar({ vista: 'ingresar' })}
          />
        )}

        {ruta.vista === 'mejores-precios' && (
          <MejoresPreciosView
            config={config}
            ofertasPublicas={ofertasPublicas}
            onVerDetalle={setOfertaSeleccionada}
            onIrComercio={(slug) => navegar({ vista: 'comercio-detalle', slug })}
          />
        )}

        {ruta.vista === 'avisos' && (
          <AvisosVecinosView
            config={config}
            avisos={avisosPublicos}
            votosLocales={votosLocales}
            votandoId={votandoId}
            usandoVistaPrevia={usandoVistaPrevia}
            onAbrirNuevoAviso={abrirNuevoAviso}
            onVotar={handleVotarAviso}
            onIrIngresar={() => navegar({ vista: 'ingresar' })}
          />
        )}

        {ruta.vista === 'comercios' && (
          <ComerciosView
            config={config}
            comercios={comerciosPublicos}
            ofertasPublicas={ofertasPublicas}
            onIrComercio={(slug) => navegar({ vista: 'comercio-detalle', slug })}
          />
        )}

        {ruta.vista === 'comercio-detalle' && (
          <ComercioDetalleView
            comercio={comercioActualDetalle}
            ofertas={ofertasDelComercioDetalle}
            onVolver={() => navegar({ vista: 'comercios' })}
            onVerDetalleOferta={setOfertaSeleccionada}
            onIrComercio={(slug) => navegar({ vista: 'comercio-detalle', slug })}
          />
        )}

        {ruta.vista === 'ingresar' && (
          <IngresarView
            onIngresarGoogle={handleIngresarGoogle}
            onIrPrivacidad={() => navegar({ vista: 'privacidad' })}
            onIrTerminos={() => navegar({ vista: 'terminos' })}
          />
        )}

        {(ruta.vista === 'privacidad' || ruta.vista === 'terminos') && (
          <LegalView tipo={ruta.vista} onVolver={() => navegar({ vista: 'avisos' })} />
        )}

        {ruta.vista === 'panel-comercio' && (
          user ? (
            <PanelComercioView
              config={config}
              comercio={miComercio}
              ofertas={misOfertas}
              onRegistrarComercio={async (datos) => {
                const creado = await registrarComercioSolicitud(user.uid, datos);
                setMiComercio(creado);
                await cargarDatosPublicos();
              }}
              onActualizarPerfil={async (datos) => {
                if (!miComercio) return;
                await actualizarPerfilComercio(miComercio, datos);
                await cargarDatosComerciante(user.uid);
                await cargarDatosPublicos();
              }}
              onGuardarOferta={async (payload) => {
                if (!miComercio) return;
                await guardarOfertaComerciante(miComercio, misOfertas, payload);
                await cargarDatosComerciante(user.uid);
                await cargarDatosPublicos();
              }}
              onToggleEstadoOferta={async (oferta) => {
                if (!miComercio) return;
                const siguiente = oferta.estado === 'activa' ? 'pausada' : 'activa';
                await cambiarEstadoOferta(oferta, siguiente, miComercio, misOfertas);
                await cargarDatosComerciante(user.uid);
                await cargarDatosPublicos();
              }}
              onEliminarOferta={async (ofertaId) => {
                await eliminarOferta(ofertaId);
                await cargarDatosComerciante(user.uid);
                await cargarDatosPublicos();
              }}
            />
          ) : (
            <IngresarView
              onIngresarGoogle={handleIngresarGoogle}
              onIrPrivacidad={() => navegar({ vista: 'privacidad' })}
              onIrTerminos={() => navegar({ vista: 'terminos' })}
            />
          )
        )}

        {ruta.vista === 'admin' && (
          esAdmin ? (
            <AdminView
              config={config}
              comercios={todosComercios}
              notasAdmin={notasAdmin}
              ofertas={todasOfertas}
              avisos={todosAvisosAdmin}
              onActualizarComercio={async (
                comercioId: string,
                cambios: {
                  plan: PlanTipo;
                  estado_comercial: EstadoComercial;
                  suscripcion_vence_en: Date | null;
                  cupo_ofertas_activas: number;
                  cupo_destacadas: number;
                  notas_admin: string;
                }
              ) => {
                await actualizarComercioAdmin(comercioId, cambios);
                await cargarDatosAdmin();
                await cargarDatosPublicos();
              }}
              onModerarOferta={async (ofertaId: string, estado: ModeracionEstado) => {
                await moderarOfertaAdmin(ofertaId, estado);
                await cargarDatosAdmin();
                await cargarDatosPublicos();
              }}
              onModerarAviso={async (avisoId: string, estado: ModeracionEstado) => {
                await moderarAvisoVecinoAdmin(avisoId, estado);
                await cargarDatosAdmin();
                await cargarDatosPublicos();
              }}
              onEliminarAviso={async (avisoId: string) => {
                await eliminarAvisoVecinoAdmin(avisoId);
                await cargarDatosAdmin();
                await cargarDatosPublicos();
              }}
              onEliminarComercio={async (comercioId: string) => {
                await eliminarComercioAdmin(comercioId);
                await cargarDatosAdmin();
                await cargarDatosPublicos();
              }}
              onGuardarConfig={async (nuevaConfig) => {
                await guardarConfiguracionGlobal(nuevaConfig);
                await cargarDatosPublicos();
              }}
              onSembrarCatalogo={async () => {
                if (!user) return;
                await sembrarCatalogoInicialAdmin(user.uid);
                await cargarDatosAdmin();
                await cargarDatosPublicos();
              }}
            />
          ) : (
            <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
              <h1 className="text-2xl font-bold text-obsidiana">Acceso restringido</h1>
              <p className="text-sm text-tierra">Esta sección está reservada para la administración de Quebrada Ofertas.</p>
              <button
                type="button"
                onClick={() => navegar({ vista: 'vidriera' })}
                className="px-4 py-2 text-sm font-medium bg-terracota text-white rounded-lg cursor-pointer"
              >
                Volver a la vidriera
              </button>
            </div>
          )
        )}
      </main>

      <footer className="mt-8 bg-adobe-soft border-t border-piedra">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-8 space-y-5">
          <GuardaAndina />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-tierra">
            <div className="space-y-1">
              <p className="font-display font-semibold text-sm text-obsidiana">Quebrada Ofertas</p>
              <p className="text-ceniza">
                Vidriera de precios presenciales · Volcán, Tumbaya, Purmamarca, Maimará, Tilcara, Huacalera, Uquía y Humahuaca.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => navegar({ vista: 'privacidad' })}
                className="text-tierra hover:text-obsidiana cursor-pointer whitespace-nowrap"
              >
                Privacidad
              </button>
              <button
                type="button"
                onClick={() => navegar({ vista: 'terminos' })}
                className="text-tierra hover:text-obsidiana cursor-pointer whitespace-nowrap"
              >
                Términos
              </button>
              <button
                type="button"
                onClick={() => navegar({ vista: 'ingresar' })}
                className="font-medium text-obsidiana hover:text-terracota cursor-pointer whitespace-nowrap"
              >
                Acceso comercios
              </button>
            </div>
          </div>
        </div>
      </footer>

      <ModalDetalleOferta
        oferta={ofertaSeleccionada}
        nombreEtiqueta={nombreEtiquetaSeleccionada}
        onCerrar={() => setOfertaSeleccionada(null)}
        onIrComercio={(slug) => navegar({ vista: 'comercio-detalle', slug })}
      />

      <ModalNuevoAviso
        abierto={modalAvisoAbierto}
        config={config}
        localidadInicial={localidadAvisoInicial}
        autenticado={Boolean(user?.emailVerified) || usandoVistaPrevia}
        onIngresarGoogle={handleIngresarParaAviso}
        onCerrar={() => setModalAvisoAbierto(false)}
        onGuardar={handleCrearAviso}
      />

      {avisoToast && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-obsidiana text-adobe text-xs font-medium rounded-lg shadow-lg max-w-[92vw] text-center"
        >
          {avisoToast}
        </div>
      )}

      <OfflineIndicator cachedAt={ultimaSync} />
    </div>
  );
}
