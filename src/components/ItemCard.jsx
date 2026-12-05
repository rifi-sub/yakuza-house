import React, { useMemo } from 'react';
import { ShoppingCart, Eye, Star, Video, ShoppingBag, Play } from 'lucide-react';
import { resolveMediaUrl } from '../config';

function parseCfg(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try { return JSON.parse(raw); } catch { return {}; }
}

export default function ItemCard({ item, onBuyNow, onViewDetails, onAddToCart, onPlayRoulette }) {
  // Parsear imágenes si es JSON string
  let imageList = [];
  try {
    imageList = typeof item.images === 'string' ? JSON.parse(item.images) : (item.images || []);
  } catch {
    imageList = [];
  }

  const coverMedia = item.media?.find(m => m.isCover) || item.media?.[0];
  const mainImage = coverMedia ? resolveMediaUrl(coverMedia.url) : (resolveMediaUrl(imageList[0]) || 'https://images.unsplash.com/photo-1518895949257-7621c3c786d7?auto=format&fit=crop&w=600&q=80');

  const hasVideos = item.media?.some(m => m.type === 'VIDEO');
  const isAvailable = item.status === 'AVAILABLE' || !item.status;

  const productType = (item.productType || 'PHYSICAL').toUpperCase();
  const cfg = useMemo(() => parseCfg(item.purchaseConfig), [item.purchaseConfig]);

  const priceDisplay = useMemo(() => {
    if (productType === 'ROULETTE') {
      const sp = Number(cfg.spinPrice ?? item.basePrice ?? 5);
      return { tag: `${sp}€`, hint: `🎡 Ruleta · ${sp}€/tirada` };
    }
    if (productType === 'CUSTOM_VIDEO' || productType === 'CUSTOM_AUDIO') {
      const ppm = Number(cfg.pricePerMinute ?? item.basePrice ?? 15);
      const minM = Math.max(1, Number(cfg.minMinutes || 1));
      return { tag: `${ppm}€/min`, hint: `${ppm}€/min · mín. ${minM} min` };
    }
    if (productType === 'SUBSCRIPTION') {
      const monthly = Number(cfg.monthlyPrice ?? item.basePrice ?? 0);
      const mpValues = cfg.monthPrices ? Object.values(cfg.monthPrices).map(Number).filter(n => n > 0) : [];
      const minVal = mpValues.length > 0 ? Math.min(...mpValues) : monthly;
      return {
        tag: mpValues.length > 0 ? `Desde ${minVal}€` : `${monthly}€/mes`,
        hint: `${cfg.platform || 'VIP'} · ${monthly}€/mes`
      };
    }
    if (productType === 'BILL') {
      const monthly = Number(cfg.monthlyAmount ?? item.basePrice ?? 0);
      return { tag: `${monthly}€/mes`, hint: `Financiable 1-12 meses` };
    }
    if (productType === 'PHYSICAL' && Array.isArray(cfg.variants) && cfg.variants.length > 0) {
      const activeVars = cfg.variants.filter(v => v.available !== false);
      if (activeVars.length > 0) {
        const minV = Math.min(...activeVars.map(v => Number(v.price) || item.basePrice));
        return {
          tag: `Desde ${minV}€`,
          hint: `${activeVars.length} ${activeVars.length === 1 ? 'opción' : 'opciones'}`
        };
      }
    }
    return { tag: `${item.basePrice}€`, hint: null };
  }, [productType, cfg, item.basePrice]);

  return (
    <div className="legibility-shield rounded-xl overflow-hidden artdeco-corners border border-gold-500/30 hover:border-gold-400 transition-all duration-300 flex flex-col group hover:shadow-2xl hover:shadow-gold-500/10">
      
      {/* Media & Badges */}
      <div className="relative aspect-square bg-dark-950 overflow-hidden cursor-pointer" onClick={() => onViewDetails(item)}>
        <img
          src={mainImage}
          alt={item.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-dark-950 via-dark-950/20 to-transparent opacity-85" />

        {/* Code & Video Badge */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <div className="bg-bordeaux-600/90 backdrop-blur-md text-ivory-200 font-sans text-xs font-bold px-2.5 py-1 rounded shadow-md border border-gold-500/35">
            {item.code}
          </div>
          {hasVideos && (
            <span className="bg-dark-950/90 text-gold-300 px-2 py-1 rounded text-[10px] font-sans flex items-center gap-1 border border-gold-500/40" title="Contiene vídeos demostrativos">
              <Video className="w-3 h-3 text-gold-400" /> Vídeo
            </span>
          )}
        </div>

        {/* Status Badge */}
        <div className="absolute top-3 right-3">
          {isAvailable ? (
            <span className="bg-emerald-500/20 backdrop-blur-md text-emerald-300 text-[10px] font-sans font-bold px-2.5 py-1 rounded border border-emerald-500/40 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Disponible
            </span>
          ) : item.status === 'RESERVED' ? (
            <span className="bg-amber-500/20 backdrop-blur-md text-amber-300 text-[10px] font-sans font-bold px-2.5 py-1 rounded border border-amber-500/40">
              Reservado
            </span>
          ) : (
            <span className="bg-gray-500/20 backdrop-blur-md text-gray-400 text-[10px] font-sans font-bold px-2.5 py-1 rounded border border-gray-500/40">
              Agotado
            </span>
          )}
        </div>

        {/* Price Floating Tag */}
        <div className="absolute bottom-3 right-3 bg-dark-950/95 backdrop-blur-md px-3.5 py-1 rounded-lg border border-gold-500/50 shadow-lg">
          <span className="font-sans font-black text-base sm:text-lg text-gold-300">
            {priceDisplay.tag}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="p-5 flex-1 flex flex-col justify-between bg-dark-950/60">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            {item.category && (
              <span className="text-[10px] font-sans text-gold-400 uppercase tracking-widest block truncate">
                ✦ {item.category.name}
              </span>
            )}
            {priceDisplay.hint && (
              <span className="text-[10px] font-mono text-gold-300 bg-gold-500/10 border border-gold-500/25 px-2 py-0.5 rounded shrink-0">
                {priceDisplay.hint}
              </span>
            )}
          </div>

          <h3 
            onClick={() => onViewDetails(item)}
            className="font-sans font-bold text-lg text-ivory-200 group-hover:text-gold-300 transition-colors cursor-pointer mb-1 line-clamp-1"
          >
            {item.name}
          </h3>

          {/* Rating Summary */}
          {item.reviewCount > 0 ? (
            <div className="flex items-center gap-1 mb-2 text-xs font-sans">
              <div className="flex items-center text-gold-400">
                {[1, 2, 3, 4, 5].map(star => (
                  <Star
                    key={star}
                    className={`w-3 h-3 ${star <= Math.round(item.averageRating) ? 'fill-gold-400 text-gold-400' : 'text-gray-700'}`}
                  />
                ))}
              </div>
              <span className="text-ivory-300 font-bold ml-1">{item.averageRating.toFixed(1)}</span>
              <span className="text-gray-500 text-[10px]">({item.reviewCount})</span>
            </div>
          ) : (
            <p className="text-[10px] text-gray-500 font-sans mb-2">Sin valoraciones aún</p>
          )}

          <p className="text-xs text-ivory-400 leading-relaxed line-clamp-2 mb-4 font-body">
            {item.description}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 pt-3 border-t border-gold-500/20">
          <button
            onClick={() => onViewDetails(item)}
            className="p-2.5 rounded-lg border border-gold-500/30 text-gold-400 hover:text-white hover:bg-gold-500/10 transition-colors"
            title="Ver Ficha y Galería"
          >
            <Eye className="w-4 h-4" />
          </button>

          {productType === 'ROULETTE' && onPlayRoulette ? (
            <button
              type="button"
              onClick={() => onPlayRoulette(item)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg font-sans font-bold text-xs uppercase tracking-wider bg-gradient-to-r from-bordeaux-700 via-bordeaux-600 to-gold-600 hover:from-bordeaux-600 hover:to-gold-500 text-white border border-gold-400/50 shadow-md transition-all"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Jugar Ruleta
            </button>
          ) : (
            <>
              {onAddToCart && (
                <button
                  onClick={() => onAddToCart(item)}
                  disabled={!isAvailable}
                  className={`p-2.5 rounded-lg border transition-colors ${
                    isAvailable
                      ? 'border-gold-500/40 text-gold-300 hover:bg-bordeaux-600/40 hover:border-gold-400 cursor-pointer'
                      : 'border-gray-800 text-gray-600 cursor-not-allowed'
                  }`}
                  title="Añadir a la Cesta"
                >
                  <ShoppingBag className="w-4 h-4" />
                </button>
              )}

              <button
                onClick={() => onBuyNow(item)}
                disabled={!isAvailable}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg font-sans font-bold text-xs uppercase tracking-widest transition-all shadow-md ${
                  isAvailable
                    ? 'bg-gradient-to-r from-bordeaux-700 via-bordeaux-600 to-bordeaux-500 hover:from-bordeaux-600 hover:to-bordeaux-400 text-ivory-100 border border-gold-500/40 shadow-bordeaux-700/50 hover:shadow-gold-500/20 cursor-pointer active:scale-95'
                    : 'bg-gray-900 text-gray-600 cursor-not-allowed border border-gray-800'
                }`}
              >
                <ShoppingCart className="w-3.5 h-3.5 text-gold-400" />
                Comprar
              </button>
            </>
          )}
        </div>
      </div>

    </div>
  );
}
