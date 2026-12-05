import React, { useState, useEffect, useMemo } from 'react';
import { io } from 'socket.io-client';
import { Sparkles, Crown, Radio, ShoppingBag, Eye, Play, Coins } from 'lucide-react';
import { API_BASE, getSocketUrl, resolveMediaUrl } from '../config';
import ItemCard from './ItemCard';
import FindreamlandRouletteModal, {
  parseRouletteConfig,
  inferRouletteTheme,
  ROULETTE_THEMES,
  getRouletteSegments
} from './FindreamlandRouletteModal';

export function FindreamlandSection({
  items = [],
  currentMember = null,
  onViewDetails,
  onBuyNow,
  onAddToCart,
  onCheckoutSpin,
  activeRouletteItem = null,
  onOpenRouletteModal,
  onCloseRouletteModal,
  embedded = false
}) {
  const [roulettes, setRoulettes] = useState([]);
  const [fallbackItems, setFallbackItems] = useState([]);
  const [recentSpins, setRecentSpins] = useState([]);
  const [socketConnected, setSocketConnected] = useState(false);
  const [internalRouletteItem, setInternalRouletteItem] = useState(null);

  const selectedRoulette = activeRouletteItem !== undefined && onOpenRouletteModal
    ? activeRouletteItem
    : internalRouletteItem;

  const openRoulette = (item) => {
    if (onOpenRouletteModal) onOpenRouletteModal(item);
    else setInternalRouletteItem(item);
  };

  const closeRoulette = () => {
    if (onCloseRouletteModal) onCloseRouletteModal();
    else setInternalRouletteItem(null);
  };

  useEffect(() => {
    fetch(`${API_BASE}/api/store/roulettes`)
      .then(r => (r.ok ? r.json() : []))
      .then(data => {
        if (Array.isArray(data)) setRoulettes(data);
        else if (Array.isArray(data?.roulettes)) setRoulettes(data.roulettes);
      })
      .catch(() => {});

    fetch(`${API_BASE}/api/store/roulettes/recent-spins`)
      .then(r => (r.ok ? r.json() : []))
      .then(data => {
        if (Array.isArray(data)) setRecentSpins(data.slice(0, 15));
        else if (Array.isArray(data?.spins)) setRecentSpins(data.spins.slice(0, 15));
      })
      .catch(() => {});

    // Si el padre no pasó items de FinDreamland (p.ej. entrada directa por /findreamland), cargarlos
    fetch(`${API_BASE}/api/store/items?category=findreamland`)
      .then(r => (r.ok ? r.json() : []))
      .then(data => {
        if (Array.isArray(data)) setFallbackItems(data);
      })
      .catch(() => {});

    const socketUrl = getSocketUrl();
    const token = typeof window !== 'undefined' ? localStorage.getItem('yakuza_member_token') : null;
    const socket = io(socketUrl, {
      ...(token ? { auth: { token } } : {}),
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 8
    });

    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));
    socket.on('roulette_live_spin', (spinEvent) => {
      if (!spinEvent) return;
      setRecentSpins(prev => {
        const eventId = spinEvent.id || `${spinEvent.itemId}-${spinEvent.createdAt || Date.now()}`;
        if (prev.some(e => e.id && e.id === eventId)) return prev;
        return [{ ...spinEvent, id: eventId }, ...prev].slice(0, 15);
      });
    });

    return () => socket.disconnect();
  }, []);

  // Combinar items recibidos y fallbackItems sin duplicados
  const mergedFindreamlandItems = useMemo(() => {
    const map = new Map();
    const addIfFin = (it) => {
      if (!it || !it.id) return;
      const catSlug = (it.category?.slug || '').toLowerCase();
      const isFin = catSlug === 'findreamland' || (it.productType || '').toUpperCase() === 'ROULETTE';
      if (isFin) map.set(it.id, it);
    };
    items.forEach(addIfFin);
    fallbackItems.forEach(addIfFin);
    roulettes.forEach(r => {
      if (r && r.id) map.set(r.id, r);
    });
    return Array.from(map.values());
  }, [items, fallbackItems, roulettes]);

  const rouletteItems = useMemo(() => {
    const fromEndpoint = Array.isArray(roulettes) && roulettes.length > 0 ? roulettes : [];
    const byId = new Map();
    fromEndpoint.forEach(r => byId.set(r.id, r));
    mergedFindreamlandItems
      .filter(it => (it.productType || '').toUpperCase() === 'ROULETTE')
      .forEach(it => {
        if (!byId.has(it.id)) byId.set(it.id, it);
      });
    return Array.from(byId.values());
  }, [roulettes, mergedFindreamlandItems]);

  const nonRouletteItems = useMemo(() => {
    const rouletteIds = new Set(rouletteItems.map(r => r.id));
    return mergedFindreamlandItems.filter(it => !rouletteIds.has(it.id) && (it.productType || '').toUpperCase() !== 'ROULETTE');
  }, [mergedFindreamlandItems, rouletteItems]);

  const handleCheckoutFromRoulette = (item, spinResult) => {
    closeRoulette();
    if (onCheckoutSpin) {
      onCheckoutSpin(item, spinResult);
    } else if (onBuyNow) {
      onBuyNow({ ...item, _spinResult: spinResult });
    }
  };

  return (
    <section className={embedded ? 'space-y-10' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 space-y-10'}>
      {/* Header FinDreamland */}
      <div className="relative overflow-hidden rounded-3xl legibility-bordeaux p-6 sm:p-10 border border-gold-500/40 shadow-2xl text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-dark-950/90 border border-gold-400/50 text-gold-300 text-xs font-mono font-bold tracking-widest uppercase shadow-lg">
          <Sparkles className="w-4 h-4 text-gold-400" />
          ✦ FINDREAMLAND · RULETAS EN DIRECTO ✦
        </div>

        <h1 className="font-brand font-black text-3xl sm:text-5xl text-white tracking-wide">
          Casino Privado de la Princesa
        </h1>

        <p className="text-xs sm:text-sm text-ivory-200 max-w-2xl mx-auto leading-relaxed">
          Elige tu nivel de entrega, gira la ruleta en tiempo real ante el Reino, encadena multiplicadores <strong className="text-gold-300">DOUBLE IT ×2</strong> o consigue <strong className="text-gold-300">FREE SPINS</strong> instantáneos.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono border ${
            socketConnected
              ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
              : 'bg-dark-950/70 border-gray-700 text-gray-400'
          }`}>
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            {socketConnected ? 'Feed en Directo Conectado' : 'Sincronizando Directo...'}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono bg-dark-950/70 border border-gold-500/30 text-gold-300">
            <Crown className="w-3.5 h-3.5" />
            {rouletteItems.length} {rouletteItems.length === 1 ? 'Ruleta Activa' : 'Ruletas Activas'}
          </span>
        </div>
      </div>

      {/* Ruletas Showcase Grid */}
      {rouletteItems.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {rouletteItems.map((item) => {
            const cfg = parseRouletteConfig(item.purchaseConfig);
            const themeKey = inferRouletteTheme(item, cfg);
            const theme = ROULETTE_THEMES[themeKey] || ROULETTE_THEMES.soft;
            const segments = getRouletteSegments(item, cfg);
            const spinPrice = Number(cfg.spinPrice ?? item.basePrice ?? 5);

            let imageList = [];
            try {
              imageList = typeof item.images === 'string' ? JSON.parse(item.images) : (item.images || []);
            } catch {
              imageList = [];
            }
            const coverMedia = item.media?.find(m => m.isCover) || item.media?.[0];
            const mainImage = coverMedia ? resolveMediaUrl(coverMedia.url) : resolveMediaUrl(imageList[0]);

            return (
              <div
                key={item.id}
                className={`rounded-3xl overflow-hidden bg-gradient-to-b ${theme.cardGradient} border ${theme.borderGlow} flex flex-col justify-between transition-all duration-300 hover:-translate-y-1`}
              >
                <div>
                  {/* Cover */}
                  <div
                    onClick={() => openRoulette(item)}
                    className="relative h-52 bg-dark-950 overflow-hidden cursor-pointer border-b border-gold-500/20 group"
                  >
                    {mainImage ? (
                      <img
                        src={mainImage}
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-dark-900 to-black p-6">
                        <Crown className="w-12 h-12 text-gold-400 mb-2 animate-pulse" />
                        <span className="font-brand text-xl font-bold text-gold-300">{theme.title}</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-dark-950 via-dark-950/30 to-transparent" />

                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase border backdrop-blur-md ${theme.badgeClass}`}>
                        {theme.title}
                      </span>
                      <span className="px-2 py-1 rounded-full text-[10px] font-mono bg-dark-950/90 text-gold-300 border border-gold-500/35">
                        {item.code}
                      </span>
                    </div>

                    <div className="absolute bottom-3 right-3 px-3.5 py-1.5 rounded-xl bg-dark-950/95 border border-gold-400/60 shadow-lg">
                      <span className="font-mono font-black text-base text-gold-300">
                        {spinPrice.toFixed(0)}€
                      </span>
                      <span className="text-[10px] font-mono text-gray-400 ml-1">/ tirada</span>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-5 space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-brand font-extrabold text-2xl text-white">{item.name}</h3>
                        <p className="text-xs text-ivory-300 mt-1 line-clamp-2">{item.description}</p>
                      </div>
                      {onViewDetails && (
                        <button
                          type="button"
                          onClick={() => onViewDetails(item)}
                          className="p-2 rounded-lg bg-dark-950 border border-gold-500/30 text-gold-400 hover:text-white shrink-0"
                          title="Ver Ficha y Reseñas"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Preview of prizes */}
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-gold-400 block">
                        Premios en la Ruleta ({segments.length} casillas):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {segments.slice(0, 8).map((seg, sIdx) => (
                          <span
                            key={seg.id || sIdx}
                            className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border border-gold-500/25 bg-dark-950/85 text-ivory-100 flex items-center gap-1"
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: seg.color }}
                            />
                            {seg.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="p-5 pt-0 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => openRoulette(item)}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-bordeaux-700 via-bordeaux-600 to-gold-600 hover:from-bordeaux-600 hover:to-gold-500 text-white font-sans font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg border border-gold-400/50 transition-all hover:scale-[1.01]"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>🎰 Jugar Ruleta en Vivo</span>
                  </button>

                  {onBuyNow && (
                    <button
                      type="button"
                      onClick={() => onBuyNow(item)}
                      className="w-full py-2.5 px-4 rounded-xl bg-dark-950/90 hover:bg-dark-900 border border-gold-500/40 text-gold-300 hover:text-white font-sans font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Comprar Pack de Tiradas</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Live Spins Feed */}
      <div className="legibility-shield rounded-2xl p-5 sm:p-6 border border-gold-500/30 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gold-500/20 pb-3">
          <div className="flex items-center gap-2">
            <Radio className={`w-4 h-4 ${socketConnected ? 'text-emerald-400 animate-pulse' : 'text-gray-500'}`} />
            <h2 className="font-brand font-bold text-lg sm:text-xl text-white">
              Últimas Tiradas en Directo
            </h2>
          </div>
          <span className="text-[11px] font-mono text-gold-400">
            Transmisión en tiempo real · FinDreamland
          </span>
        </div>

        {recentSpins.length === 0 ? (
          <p className="text-xs font-mono text-gray-400 italic py-4 text-center">
            Aún no hay tiradas registradas recientemente. ¡Sé el primero en girar una ruleta en directo!
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentSpins.map((spin, idx) => (
              <div
                key={spin.id || idx}
                className="p-3 rounded-xl bg-dark-950/90 border border-gold-500/20 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">
                    {spin.alias || 'Devoto Anónimo'}
                    {spin.isDemo && (
                      <span className="ml-1.5 text-[9px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                        DEMO
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] font-mono text-gray-400 truncate">
                    {spin.rouletteName || spin.itemName || 'Ruleta'}
                    {spin.createdAt ? ` · ${new Date(spin.createdAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}` : ''}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-bordeaux-800/70 border border-gold-500/40 text-gold-300 font-mono text-xs font-bold shrink-0">
                  {spin.segmentLabel || spin.label || `${spin.amount || 0}€`}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Non-roulette items in FinDreamland (e.g. RTGAME DEPOSIT) */}
      {nonRouletteItems.length > 0 && (
        <div className="space-y-5">
          <div className="border-b border-gold-500/20 pb-3 flex items-center justify-between">
            <div>
              <span className="text-xs font-mono text-gold-400 uppercase tracking-widest block">✦ Dinámicas & Depósitos</span>
              <h2 className="font-brand font-extrabold text-2xl text-ivory-100">Más Experiencias FinDreamland</h2>
            </div>
            <Coins className="w-5 h-5 text-gold-400" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {nonRouletteItems.map(item => (
              <ItemCard
                key={item.id}
                item={item}
                onBuyNow={onBuyNow}
                onViewDetails={onViewDetails}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        </div>
      )}

      {/* Modal de Ruleta en Directo */}
      {selectedRoulette && (
        <FindreamlandRouletteModal
          item={selectedRoulette}
          currentMember={currentMember}
          onClose={closeRoulette}
          onCheckoutSpin={handleCheckoutFromRoulette}
        />
      )}
    </section>
  );
}

export default FindreamlandSection;
