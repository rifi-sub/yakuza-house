import React, { useState, useMemo, useEffect } from 'react';
import { X, ShoppingCart, ShieldAlert, Lock, Clock, Star, Play, ShoppingBag, Sparkles, Crown, Video, Headphones, CreditCard, Link2, Check, ArrowLeft } from 'lucide-react';
import { resolveMediaUrl } from '../config';
import { getProductPublicUrl, copyTextToClipboard } from '../utils/productLinks';

function parseConfig(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try { return JSON.parse(raw); } catch { return {}; }
}

export default function ItemDetailModal({ item, variant = 'modal', onClose, onBuyNow, onAddToCart, onPlayRoulette }) {
  const isPage = variant === 'page';
  const productType = (item?.productType || 'PHYSICAL').toUpperCase();
  const cfg = useMemo(() => parseConfig(item?.purchaseConfig), [item?.purchaseConfig]);
  const requiresShipping = productType === 'PHYSICAL'
    ? cfg.requiresShipping !== false
    : (productType === 'SUBSCRIPTION' && Boolean(cfg.requiresShipping));

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [acceptedConditions, setAcceptedConditions] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setSelectedIndex(0);
    setAcceptedConditions(false);
    setCopiedLink(false);
  }, [item?.id]);

  // Badges adaptados al tipo de producto y envío
  const badgeInfo = useMemo(() => {
    if (productType === 'ROULETTE') {
      return {
        icon1: Sparkles,
        text1: 'Ruleta FinDreamland interactiva en directo',
        icon2: Clock,
        text2: 'Tiradas acumulables o pago directo del resultado'
      };
    }
    if (productType === 'CUSTOM_VIDEO' || productType === 'CUSTOM_AUDIO') {
      return {
        icon1: productType === 'CUSTOM_VIDEO' ? Video : Headphones,
        text1: 'Contenido digital personalizado bajo pedido',
        icon2: Clock,
        text2: 'Entrega privada por Telegram o Email tras confirmar pago'
      };
    }
    if (productType === 'LIBRARY_VIDEO' || productType === 'LIBRARY_AUDIO') {
      return {
        icon1: Sparkles,
        text1: 'Contenido grabado · Entrega digital sin esperas',
        icon2: Clock,
        text2: 'Acceso directo inmediato tras confirmar el pago'
      };
    }
    if (productType === 'SUBSCRIPTION' && !requiresShipping) {
      return {
        icon1: Crown,
        text1: `Suscripción VIP (${cfg.platform || 'Digital'}) · Sin envío físico`,
        icon2: Clock,
        text2: 'Activación directa en cuanto se verifique el pago'
      };
    }
    if (productType === 'BILL') {
      return {
        icon1: CreditCard,
        text1: 'Financiación directa flexible (sin envío físico)',
        icon2: Clock,
        text2: 'Registro inmediato del plazo elegido'
      };
    }
    if (productType === 'AUDIENCE' || productType === 'TRIBUTE') {
      return {
        icon1: Crown,
        text1: 'Dinámica / tributo privado directo con la Princesa',
        icon2: Clock,
        text2: 'Gestión directa sin envíos físicos'
      };
    }
    if (!requiresShipping) {
      return {
        icon1: Sparkles,
        text1: 'Dinámica / consumición directa (sin envío físico)',
        icon2: Clock,
        text2: 'Confirmación inmediata tras completar el pago'
      };
    }
    return {
      icon1: Lock,
      text1: 'Envío discreto y sellado al vacío opcional',
      icon2: Clock,
      text2: 'Preparación estimada: 24 - 48h'
    };
  }, [productType, requiresShipping, cfg.platform]);

  // Chips de vista previa de opciones configuradas
  const optionChips = useMemo(() => {
    const chips = [];
    if (productType === 'PHYSICAL' && Array.isArray(cfg.variants)) {
      cfg.variants.filter(v => v.available !== false).forEach(v => {
        chips.push(`${v.label} · ${Number(v.price).toFixed(0)}€`);
      });
    } else if (productType === 'CUSTOM_VIDEO' || productType === 'CUSTOM_AUDIO') {
      const ppm = Number(cfg.pricePerMinute ?? item?.basePrice ?? 15);
      const minM = Math.max(1, Number(cfg.minMinutes || 1));
      chips.push(`${ppm}€/min`);
      chips.push(`Mínimo ${minM} min`);
    } else if (productType === 'SUBSCRIPTION' || productType === 'BILL') {
      const months = Array.isArray(cfg.allowedMonths) && cfg.allowedMonths.length > 0
        ? cfg.allowedMonths.map(Number)
        : (productType === 'BILL' ? [1, 3, 6, 12] : [1]);
      const baseM = Number((productType === 'BILL' ? cfg.monthlyAmount : cfg.monthlyPrice) ?? item?.basePrice ?? 0);
      months.forEach(m => {
        const override = cfg.monthPrices?.[String(m)];
        const val = override > 0 ? Number(override) : baseM * m;
        chips.push(`${m} ${m === 1 ? 'mes' : 'meses'} · ${Number(val).toFixed(0)}€`);
      });
    } else if (productType === 'ROULETTE') {
      const sp = Number(cfg.spinPrice ?? item?.basePrice ?? 5);
      chips.push(`${sp}€ / tirada`);
      if (Array.isArray(cfg.segments) && cfg.segments.length > 0) {
        chips.push(`${cfg.segments.length} casillas`);
      }
      if (Array.isArray(cfg.spinPacks)) {
        cfg.spinPacks.forEach(p => chips.push(`${p.label}: ${p.price}€`));
      }
    }
    return chips;
  }, [productType, cfg, item?.basePrice]);

  if (!item) return null;

  // Recopilar elementos multimedia (fotos y vídeos)
  let mediaEntries = [];
  if (Array.isArray(item.media) && item.media.length > 0) {
    mediaEntries = item.media.map(m => ({
      url: resolveMediaUrl(m.url),
      type: (m.type || 'IMAGE').toUpperCase(),
      altText: m.altText || item.name
    }));
  } else {
    let imageList = [];
    try {
      imageList = typeof item.images === 'string' ? JSON.parse(item.images) : (item.images || []);
    } catch {
      imageList = [];
    }
    mediaEntries = imageList.map(url => ({
      url: resolveMediaUrl(url),
      type: url.match(/\.(mp4|webm|mov)$/i) ? 'VIDEO' : 'IMAGE',
      altText: item.name
    }));
  }

  if (mediaEntries.length === 0) {
    mediaEntries = [{
      url: 'https://images.unsplash.com/photo-1518895949257-7621c3c786d7?auto=format&fit=crop&w=1000&q=80',
      type: 'IMAGE',
      altText: item.name
    }];
  }

  const currentMedia = mediaEntries[selectedIndex] || mediaEntries[0];
  const isAvailable = item.status === 'AVAILABLE' || !item.status;
  const reviews = item.reviews || [];
  const activeReviews = reviews.filter(r => r.active !== false);

  const Icon1 = badgeInfo.icon1;
  const Icon2 = badgeInfo.icon2;

  const handleCopyLink = async () => {
    const url = getProductPublicUrl(item);
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } else {
      window.prompt('Copia este enlace del artículo:', url);
    }
  };

  const copyButton = (
    <button
      type="button"
      onClick={handleCopyLink}
      className={`inline-flex items-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-mono font-semibold transition-all ${
        copiedLink
          ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
          : 'bg-dark-950/80 border-gold-500/35 text-gold-300 hover:border-gold-400 hover:bg-gold-500/10'
      }`}
      title="Copiar enlace permanente de este artículo"
    >
      {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
      <span>{copiedLink ? 'Enlace copiado' : 'Copiar enlace'}</span>
    </button>
  );

  const cardBody = (
    <div className={isPage
      ? 'relative w-full legibility-shield border border-gold-500/30 rounded-2xl overflow-hidden text-gray-100 shadow-2xl'
      : 'relative w-full max-w-4xl glass-modal rounded-2xl overflow-hidden text-gray-100 shadow-2xl my-auto max-h-[92dvh] overflow-y-auto'}
    >
      {/* Close Button (modal only) */}
      {!isPage && (
        <button
          onClick={onClose}
          className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 p-2 rounded-full bg-dark-900/90 border border-gray-700 text-gray-400 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-0">
        {/* Left Column: Multimedia Gallery */}
        <div className="p-5 sm:p-6 bg-dark-900/60 border-b md:border-b-0 md:border-r border-gray-800/80 flex flex-col">
          <div className={`relative rounded-xl overflow-hidden bg-dark-800 border border-gray-800 mb-4 flex items-center justify-center min-h-[200px] ${isPage ? 'max-h-[520px]' : 'max-h-[380px]'}`}>
            {currentMedia.type === 'VIDEO' ? (
              <video
                src={currentMedia.url}
                controls
                autoPlay
                muted
                loop
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <img
                src={currentMedia.url}
                alt={currentMedia.altText || item.name}
                className={`w-full h-auto ${isPage ? 'max-h-[520px]' : 'max-h-[380px]'} object-contain`}
              />
            )}
            <div className="absolute top-3 left-3 bg-crimson-600/90 text-white font-mono text-xs font-bold px-3 py-1 rounded shadow">
              {item.code}
            </div>
          </div>

          {/* Thumbnail Carousel */}
          {mediaEntries.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
              {mediaEntries.map((media, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedIndex(idx)}
                  className={`relative w-16 h-16 rounded-lg overflow-hidden border-2 transition-all flex-shrink-0 bg-black ${
                    selectedIndex === idx ? 'border-crimson-500 scale-105' : 'border-gray-800 opacity-60 hover:opacity-100'
                  }`}
                >
                  {media.type === 'VIDEO' ? (
                    <>
                      <video src={media.url} muted className="w-full h-full object-cover" />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                        <Play className="w-4 h-4 text-white fill-white" />
                      </div>
                    </>
                  ) : (
                    <img src={media.url} alt="" className="w-full h-full object-cover" />
                  )}
                </button>
              ))}
            </div>
          )}

          <div className="mt-auto pt-4 border-t border-gray-800 text-xs text-gray-400 space-y-2 font-mono">
            <div className="flex items-center gap-2">
              <Icon1 className="w-4 h-4 text-gold-400 shrink-0" />
              <span>{badgeInfo.text1}</span>
            </div>
            <div className="flex items-center gap-2">
              <Icon2 className="w-4 h-4 text-crimson-400 shrink-0" />
              <span>{badgeInfo.text2}</span>
            </div>
          </div>
        </div>

        {/* Right Column: Details & Reviews */}
        <div className={isPage
          ? 'p-5 sm:p-8 flex flex-col justify-between'
          : 'p-5 sm:p-8 flex flex-col justify-between md:max-h-[88dvh] md:overflow-y-auto'}
        >
          <div>
            <div className={`flex items-start justify-between gap-4 mb-3 ${!isPage ? 'pr-8 md:pr-0' : ''}`}>
              <div>
                {item.category && (
                  <span className="text-xs font-mono text-gold-400 uppercase tracking-widest block mb-1">
                    {item.category.name}
                  </span>
                )}
                {isPage ? (
                  <h1 className="font-sans font-extrabold text-2xl sm:text-3xl text-white">{item.name}</h1>
                ) : (
                  <h2 className="font-sans font-extrabold text-xl sm:text-2xl text-white">{item.name}</h2>
                )}
              </div>
              <div className="text-right shrink-0">
                <span className="text-xs text-gray-400 font-mono block">
                  {productType === 'ROULETTE' ? 'Tirada desde' :
                   (productType === 'CUSTOM_VIDEO' || productType === 'CUSTOM_AUDIO') ? 'Tarifa/min' :
                   'Precio base'}
                </span>
                <span className="font-sans font-black text-2xl text-gold-400">{item.basePrice}€</span>
              </div>
            </div>

            {/* Status, Rating & Copy Link Header */}
            <div className="flex flex-wrap items-center gap-2 mb-4">
              {isAvailable ? (
                <span className="inline-flex items-center gap-1.5 bg-emerald-500/10 text-emerald-400 text-xs font-mono px-3 py-1 rounded-full border border-emerald-500/30">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Disponible para pedido inmediato
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 bg-amber-500/10 text-amber-400 text-xs font-mono px-3 py-1 rounded-full border border-amber-500/30">
                  {item.status === 'RESERVED' ? 'Reservado' : 'Agotado'}
                </span>
              )}

              {item.reviewCount > 0 && (
                <div className="flex items-center gap-1 text-xs font-mono bg-gold-500/10 px-3 py-1 rounded-full border border-gold-500/20 text-gold-400">
                  <Star className="w-3.5 h-3.5 fill-gold-400" />
                  <span className="font-bold">{item.averageRating.toFixed(1)}</span>
                  <span className="text-gray-400 text-[10px]">({item.reviewCount} valoraciones)</span>
                </div>
              )}

              {!isPage && copyButton}
            </div>

              {/* Preview Chips de opciones configuradas */}
              {optionChips.length > 0 && (
                <div className="mb-5">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-gold-400 block mb-2">
                    Opciones disponibles
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {optionChips.map((ch, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-dark-950 border border-gold-500/30 text-[11px] font-mono text-gold-200"
                      >
                        {ch}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Description */}
              <div className="mb-6">
                <h4 className="text-xs font-mono uppercase tracking-wider text-gray-400 mb-2">Descripción General</h4>
                <p className="text-sm text-gray-300 leading-relaxed bg-dark-900/50 p-4 rounded-xl border border-gray-800/80">
                  {item.description}
                </p>
              </div>

              {/* Specific Conditions Section */}
              <div className="mb-6">
                <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-gold-400 mb-2">
                  <ShieldAlert className="w-4 h-4" />
                  <span>Condiciones Específicas del Artículo</span>
                </div>
                <div className="bg-dark-900/80 p-4 rounded-xl border border-gold-500/20 text-xs text-gray-300 leading-relaxed max-h-40 overflow-y-auto prose prose-invert prose-sm">
                  {item.conditionsHtml ? (
                    <div dangerouslySetInnerHTML={{ __html: item.conditionsHtml }} />
                  ) : requiresShipping ? (
                    <p>
                      Este artículo se prepara siguiendo estándares estrictos de discreción y personalización. Todos los envíos se empaquetan en caja o sobre neutro sin distintivos exteriores.
                    </p>
                  ) : (
                    <p>
                      Este servicio/contenido se gestiona de forma directa y confidencial tras confirmar el pago, sin requerir envíos físicos ni intermediarios.
                    </p>
                  )}
                </div>
              </div>

              {/* Valoraciones y Reseñas de Clientes */}
              <div className="mb-6 pt-4 border-t border-gray-800">
                <h4 className="text-xs font-mono uppercase tracking-wider text-gold-400 mb-3 flex items-center justify-between">
                  <span>Valoraciones y Reseñas de Clientes</span>
                  <span className="text-[10px] text-gray-500 font-normal">Experiencias reales</span>
                </h4>

                {activeReviews.length === 0 ? (
                  <p className="text-xs text-gray-500 font-mono italic bg-dark-950/50 p-3 rounded-lg border border-gray-800">
                    Todavía no hay reseñas públicas agregadas para este artículo.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {activeReviews.map(rev => (
                      <div key={rev.id} className="p-3.5 rounded-xl bg-dark-950/70 border border-gray-800/80 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-sans font-bold text-xs text-white">{rev.author}</span>
                          <div className="flex items-center text-gold-400">
                            {[1, 2, 3, 4, 5].map(star => (
                              <Star
                                key={star}
                                className={`w-3 h-3 ${star <= rev.rating ? 'fill-gold-400 text-gold-400' : 'text-gray-700'}`}
                              />
                            ))}
                          </div>
                        </div>

                        <p className="text-xs text-gray-300 leading-relaxed font-light">{rev.text}</p>

                        {rev.media && rev.media.length > 0 && (
                          <div className="flex gap-2 overflow-x-auto pt-1">
                            {rev.media.map(m => (
                              <div key={m.id} className="w-16 h-16 rounded-lg overflow-hidden border border-gray-700 flex-shrink-0 bg-black">
                                {m.type === 'VIDEO' ? (
                                  <video src={resolveMediaUrl(m.url)} controls className="w-full h-full object-cover" />
                                ) : (
                                  <img src={resolveMediaUrl(m.url)} alt="" className="w-full h-full object-cover" />
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Mandatory acceptance checkbox */}
              <label className="flex items-start gap-3 p-3 rounded-lg bg-crimson-600/10 border border-crimson-500/20 cursor-pointer mb-6">
                <input
                  type="checkbox"
                  checked={acceptedConditions}
                  onChange={(e) => setAcceptedConditions(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-gray-700 bg-dark-900 text-crimson-600 focus:ring-crimson-500"
                />
                <span className="text-xs text-gray-300">
                  He leído y acepto expresamente las condiciones específicas de este artículo y la política de compra discreta.
                </span>
              </label>
            </div>

            {/* Bottom Actions */}
            <div className="pt-4 border-t border-gray-800 flex flex-wrap gap-2">
              <button
                onClick={onClose}
                className="py-3 px-4 rounded-xl border border-gray-800 text-xs font-sans font-semibold uppercase tracking-wider hover:bg-white/5 transition-colors"
              >
                Volver
              </button>

              {productType === 'ROULETTE' && onPlayRoulette && (
                <button
                  type="button"
                  onClick={() => {
                    if (!isPage) onClose();
                    onPlayRoulette(item);
                  }}
                  className="py-3 px-4 rounded-xl bg-gradient-to-r from-bordeaux-700 to-gold-600 hover:from-bordeaux-600 hover:to-gold-500 text-white font-sans font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg border border-gold-400/50"
                >
                  🎡 Jugar Ruleta en Vivo
                </button>
              )}

              {onAddToCart && productType !== 'ROULETTE' && (
                <button
                  onClick={() => {
                    if (!acceptedConditions) {
                      alert('Debes marcar la casilla para aceptar las condiciones antes de añadir a la cesta.');
                      return;
                    }
                    onAddToCart(item);
                  }}
                  disabled={!isAvailable}
                  className={`py-3 px-4 rounded-xl border font-sans font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                    isAvailable
                      ? 'border-gold-500/40 text-gold-400 hover:bg-gold-500/20 cursor-pointer'
                      : 'border-gray-800 text-gray-600 cursor-not-allowed'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                  Cesta
                </button>
              )}

              <button
                onClick={() => {
                  if (!acceptedConditions) {
                    alert('Debes marcar la casilla para aceptar las condiciones antes de comprar.');
                    return;
                  }
                  onBuyNow(item);
                }}
                disabled={!isAvailable}
                className={`flex-1 py-3 px-5 rounded-xl font-sans font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all ${
                  isAvailable
                    ? 'bg-gradient-to-r from-crimson-700 via-crimson-600 to-crimson-500 text-white shadow-crimson-600/30 hover:shadow-crimson-600/50 cursor-pointer active:scale-95'
                    : 'bg-gray-800 text-gray-500 cursor-not-allowed border border-gray-700'
                }`}
              >
                <ShoppingCart className="w-4 h-4" />
                Comprar ahora ({item.basePrice}€)
              </button>
            </div>

          </div>

        </div>

      </div>
  );

  if (isPage) {
    return (
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 py-2 px-3.5 rounded-xl bg-dark-950/80 border border-gold-500/30 text-gold-300 hover:border-gold-400 hover:text-white text-xs font-mono uppercase tracking-wider transition-all"
          >
            <ArrowLeft className="w-4 h-4 text-gold-400" />
            <span>Volver a la tienda</span>
          </button>
          {copyButton}
        </div>
        {cardBody}
      </section>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2 sm:p-6 overflow-y-auto bg-black/85 backdrop-blur-md">
      {cardBody}
    </div>
  );
}
