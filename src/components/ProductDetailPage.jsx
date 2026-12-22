import React, { useEffect, useState } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { API_BASE } from '../config';
import ItemDetailModal from './ItemDetailModal';

export default function ProductDetailPage({ items = [], onBuyNow, onAddToCart, onPlayRoulette }) {
  const { slug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const findInitialItem = () => {
    const stateItem = location.state?.item;
    if (stateItem && (stateItem.slug === slug || stateItem.id === slug || stateItem.code === slug)) {
      return stateItem;
    }
    return items.find((i) => i.slug === slug || i.id === slug || i.code === slug) || null;
  };

  const [item, setItem] = useState(findInitialItem);
  const [loading, setLoading] = useState(() => !findInitialItem());
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    const initial = findInitialItem();
    setItem(initial);
    setLoading(!initial);
    setNotFound(false);
    window.scrollTo(0, 0);

    if (!slug) {
      setLoading(false);
      setNotFound(true);
      return;
    }

    fetch(`${API_BASE}/api/store/items/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!res.ok) throw new Error('not_found');
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        if (data && data.id) {
          setItem(data);
          setNotFound(false);
        } else if (!initial) {
          setNotFound(true);
        }
      })
      .catch(() => {
        if (!active) return;
        if (!initial) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!item?.name) return;
    const prevTitle = document.title;
    document.title = `${item.name} | Yakuza House`;
    return () => {
      document.title = prevTitle;
    };
  }, [item?.name]);

  const handleBack = () => {
    const from = location.state?.from;
    if (from && typeof from === 'string' && !from.startsWith('/producto/') && !from.startsWith('/tienda/')) {
      navigate(from);
    } else {
      navigate('/tienda');
    }
  };

  if (loading && !item) {
    return (
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <div className="inline-block w-8 h-8 rounded-full border-2 border-gold-500/30 border-t-gold-400 animate-spin mb-4" />
        <p className="text-xs font-mono text-gray-400 uppercase tracking-widest">Cargando artículo...</p>
      </section>
    );
  }

  if (notFound || !item) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-5">
        <div className="legibility-shield border border-gold-500/30 rounded-2xl p-8 sm:p-12 space-y-4">
          <div className="w-12 h-12 rounded-full bg-crimson-600/15 border border-crimson-500/30 text-crimson-400 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <span className="text-[11px] font-mono text-gold-400 uppercase tracking-widest block">
            Enlace no disponible
          </span>
          <h1 className="font-brand font-black text-2xl sm:text-3xl text-white">
            Producto no encontrado
          </h1>
          <p className="text-xs sm:text-sm text-ivory-300 max-w-md mx-auto leading-relaxed">
            Es posible que este artículo haya sido ocultado, retirado o que el enlace no sea correcto.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => navigate('/tienda')}
              className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl bg-gradient-to-r from-bordeaux-700 to-bordeaux-500 border border-gold-500/40 text-ivory-100 text-xs font-sans font-bold uppercase tracking-widest hover:border-gold-400 transition-all"
            >
              <ArrowLeft className="w-4 h-4 text-gold-400" />
              <span>Volver a la tienda</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <ItemDetailModal
      variant="page"
      item={item}
      onClose={handleBack}
      onBuyNow={onBuyNow}
      onAddToCart={onAddToCart}
      onPlayRoulette={onPlayRoulette}
    />
  );
}
