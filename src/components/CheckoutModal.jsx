import React, { useState, useEffect, useMemo } from 'react';
import {
  X, Check, ArrowRight, ArrowLeft, CreditCard, Send, Sparkles,
  AlertCircle, Package, Truck, Calendar, Video, Headphones, Crown, Minus, Plus, ShieldCheck
} from 'lucide-react';
import { API_BASE } from '../config';

function parseItemConfig(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export default function CheckoutModal({
  item,
  currentMember = null,
  spinResult = null,
  onClose,
  onOrderComplete
}) {
  if (!item) return null;

  const productType = (item.productType || 'PHYSICAL').toUpperCase();
  const itemConfig = useMemo(() => parseItemConfig(item.purchaseConfig), [item.purchaseConfig]);
  const effectiveSpinResult = spinResult || item._spinResult || null;

  const isPhysical = productType === 'PHYSICAL';
  const isCustomMedia = productType === 'CUSTOM_VIDEO' || productType === 'CUSTOM_AUDIO';
  const isBill = productType === 'BILL';
  const isSubscription = productType === 'SUBSCRIPTION';
  const isRoulette = productType === 'ROULETTE';
  const isDigitalDirect = ['LIBRARY_VIDEO', 'LIBRARY_AUDIO', 'AUDIENCE', 'TRIBUTE'].includes(productType);

  const availableVariants = useMemo(() => {
    const raw = Array.isArray(itemConfig.variants) ? itemConfig.variants : [];
    return raw.filter(v => v.available !== false);
  }, [itemConfig]);

  // Mostrar tiers genéricos SOLO si es físico, no usa solo opciones personalizadas y no tiene variantes (salvo flag explícito)
  const showGenericTiers = isPhysical && (
    itemConfig.showGenericTiers === true ||
    (!itemConfig.useCustomOptionsOnly && availableVariants.length === 0)
  );

  // Envío físico y extras aplican solo si requiresShipping es true
  const requiresShipping = isPhysical
    ? (itemConfig.requiresShipping !== false)
    : (isSubscription && Boolean(itemConfig.requiresShipping));

  const allowVinted = requiresShipping && itemConfig.allowVinted !== false;
  const totalSteps = requiresShipping ? 3 : 2;
  const [step, setStep] = useState(1);

  // Tiers genéricos (solo cuando showGenericTiers es true)
  const defaultTiers = [
    {
      id: 'tier-basic',
      tierType: 'BASIC',
      name: 'Opción básica',
      description: 'Incluye solamente el artículo y lo especificado en su descripción.',
      price: item.basePrice,
      includesText: 'Artículo y embalaje estándar',
      isHighlighted: false
    },
    {
      id: 'tier-extras',
      tierType: 'EXTRAS',
      name: 'Opción con extras',
      description: 'Incluye el artículo y determinados complementos seleccionables a tu medida.',
      price: item.basePrice + 15,
      includesText: 'Artículo + Complementos personalizados',
      isHighlighted: true,
      savingsText: 'Mejor relación contenido/precio'
    },
    {
      id: 'tier-full',
      tierType: 'FULL_PACK',
      name: 'Pack completo',
      description: 'Incluye el artículo junto con un conjunto de todos los extras a un precio cerrado rebajado.',
      price: item.basePrice + 30,
      includesText: 'Artículo + Todos los extras + Descuento cerrado del 25%',
      isHighlighted: true,
      savingsText: '¡Ahorras 20€ respecto a comprar extras por separado!'
    }
  ];

  const tiers = (item.tiers && item.tiers.length > 0) ? item.tiers : defaultTiers;
  const [selectedTier, setSelectedTier] = useState(tiers[0]);
  const [selectedVariant, setSelectedVariant] = useState(availableVariants[0] || null);
  const [quantity, setQuantity] = useState(1);

  // Custom Video / Audio
  const minMinutes = Math.max(1, Number(itemConfig.minMinutes || 1));
  const maxMinutes = Math.max(minMinutes, Number(itemConfig.maxMinutes || 30));
  const pricePerMinute = Number(itemConfig.pricePerMinute ?? item.basePrice ?? 15);
  const baseFee = Number(itemConfig.baseFee || 0);
  const [durationMinutes, setDurationMinutes] = useState(minMinutes);

  // Bill / Subscription months
  const allowedMonths = useMemo(() => {
    if (Array.isArray(itemConfig.allowedMonths) && itemConfig.allowedMonths.length > 0) {
      return itemConfig.allowedMonths.map(Number).filter(n => n > 0);
    }
    return isBill ? [1, 3, 6, 12] : [1];
  }, [itemConfig, isBill]);
  const [selectedMonths, setSelectedMonths] = useState(allowedMonths[0] || 1);

  const getMonthPlanPrice = (months) => {
    const override = itemConfig.monthPrices?.[String(months)];
    if (override !== undefined && override !== null && Number(override) > 0) {
      return Math.round(Number(override) * 100) / 100;
    }
    const monthly = isBill
      ? Number(itemConfig.monthlyAmount ?? item.basePrice ?? 0)
      : Number(itemConfig.monthlyPrice ?? item.basePrice ?? 0);
    return Math.round(monthly * months * 100) / 100;
  };

  // Roulette state (spin result payment or spin pack / spin count purchase)
  const spinPacks = useMemo(() => (
    Array.isArray(itemConfig.spinPacks) ? itemConfig.spinPacks : []
  ), [itemConfig]);
  const spinPrice = Number(itemConfig.spinPrice ?? item.basePrice ?? 5);
  const [selectedSpinPack, setSelectedSpinPack] = useState(spinPacks[0] || null);
  const [rouletteSpinsCount, setRouletteSpinsCount] = useState(1);

  // Tribute custom amount
  const [customAmount, setCustomAmount] = useState(String(item.basePrice || 20));

  // Extras, Embalaje y Métodos de Envío (cuando requiresShipping)
  const [availableExtras, setAvailableExtras] = useState([]);
  const [selectedExtras, setSelectedExtras] = useState({});
  const [packagingOptions, setPackagingOptions] = useState([]);
  const [selectedPackaging, setSelectedPackaging] = useState(null);
  const [shippingMethods, setShippingMethods] = useState([]);
  const [selectedShipping, setSelectedShipping] = useState(null);
  const [shippingCountry, setShippingCountry] = useState('ES');
  const [shippingPostalCode, setShippingPostalCode] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingProvince, setShippingProvince] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingQuote, setShippingQuote] = useState(null);
  const [calculatingShipping, setCalculatingShipping] = useState(false);

  // Contacto y Pago
  const defaultChannel = isSubscription && itemConfig.platform
    ? (itemConfig.platform.toUpperCase() === 'INSTAGRAM' ? 'INSTAGRAM' : 'TELEGRAM')
    : 'TELEGRAM';
  const [alias, setAlias] = useState(currentMember?.alias || '');
  const [contactChannel, setContactChannel] = useState(defaultChannel);
  const [contactHandle, setContactHandle] = useState(currentMember?.telegram || '');
  const [email, setEmail] = useState(currentMember?.email || '');
  const [discretionPreference, setDiscretionPreference] = useState(true);
  const [vintedPreference, setVintedPreference] = useState('DIRECT');
  const [paymentMethod, setPaymentMethod] = useState('STRIPE_CARD');
  const [buyerNotes, setBuyerNotes] = useState(effectiveSpinResult?.summary || '');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Prefill cuando currentMember cambia o llega después de montar
  useEffect(() => {
    if (currentMember) {
      setAlias(prev => prev || currentMember.alias || '');
      setEmail(prev => prev || currentMember.email || '');
      setContactHandle(prev => prev || currentMember.telegram || '');
    }
  }, [currentMember]);

  useEffect(() => {
    if (requiresShipping) {
      fetch(`${API_BASE}/api/store/extras?itemId=${item.id}`)
        .then(res => res.json())
        .then(data => { if (Array.isArray(data)) setAvailableExtras(data); })
        .catch(() => {});

      fetch(`${API_BASE}/api/store/packaging`)
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            setPackagingOptions(data);
            if (data.length > 0) setSelectedPackaging(data[0]);
          }
        })
        .catch(() => {});

      fetch(`${API_BASE}/api/store/shipping-methods`)
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            setShippingMethods(data);
            if (data.length > 0) setSelectedShipping(data[0]);
          }
        })
        .catch(() => {});
    }
  }, [item.id, requiresShipping]);

  // Cálculo de precios en tiempo real
  let mainPrice = item.basePrice || 0;
  let mainSummaryLabel = showGenericTiers ? (selectedTier?.name || 'Básica') : item.name;

  if (isPhysical) {
    const tierDelta = showGenericTiers && selectedTier ? Math.max(0, selectedTier.price - item.basePrice) : 0;
    const unitBase = selectedVariant ? Number(selectedVariant.price) : item.basePrice;
    mainPrice = Math.round((unitBase + tierDelta) * quantity * 100) / 100;
    mainSummaryLabel = selectedVariant
      ? `${selectedVariant.label}${quantity > 1 ? ` ×${quantity}` : ''}`
      : `${showGenericTiers ? (selectedTier?.name || 'Básica') : item.name}${quantity > 1 ? ` ×${quantity}` : ''}`;
  } else if (isCustomMedia) {
    mainPrice = Math.round((baseFee + durationMinutes * pricePerMinute) * 100) / 100;
    mainSummaryLabel = `${durationMinutes} min × ${pricePerMinute}€/min`;
  } else if (isBill) {
    mainPrice = getMonthPlanPrice(selectedMonths);
    mainSummaryLabel = `Factura ${selectedMonths} ${selectedMonths === 1 ? 'mes' : 'meses'}`;
  } else if (isSubscription) {
    mainPrice = getMonthPlanPrice(selectedMonths);
    const platTag = itemConfig.platform ? `${itemConfig.platform} · ` : '';
    mainSummaryLabel = `Suscripción ${platTag}${selectedMonths} ${selectedMonths === 1 ? 'mes' : 'meses'}`;
  } else if (isRoulette) {
    if (effectiveSpinResult) {
      mainPrice = Math.max(1, Math.round(Number(effectiveSpinResult.amount || spinPrice) * 100) / 100);
      mainSummaryLabel = effectiveSpinResult.accumulatedTotal > 0
        ? `Resultado Ruleta (${mainPrice.toFixed(2)}€)`
        : `Tirada Ruleta (${mainPrice.toFixed(2)}€)`;
    } else if (selectedSpinPack) {
      mainPrice = Math.round(Number(selectedSpinPack.price || spinPrice) * 100) / 100;
      mainSummaryLabel = `${selectedSpinPack.label} (${selectedSpinPack.spins} tiradas)`;
    } else {
      mainPrice = Math.round(spinPrice * rouletteSpinsCount * 100) / 100;
      mainSummaryLabel = `${rouletteSpinsCount} ${rouletteSpinsCount === 1 ? 'tirada' : 'tiradas'} × ${spinPrice}€`;
    }
  } else if (productType === 'TRIBUTE' && itemConfig.allowCustomAmount) {
    mainPrice = Math.max(1, parseFloat(customAmount) || item.basePrice || 0);
    mainSummaryLabel = 'Aportación directa';
  }

  let extrasPrice = 0;
  if (requiresShipping) {
    Object.entries(selectedExtras).forEach(([extraId, qty]) => {
      const ex = availableExtras.find(e => e.id === extraId);
      if (ex && qty > 0) extrasPrice += ex.price * qty;
    });
  }

  const packagingPrice = requiresShipping && selectedPackaging ? selectedPackaging.price : 0;
  const effectiveShippingOptions = (requiresShipping && shippingQuote?.options?.length > 0)
    ? shippingQuote.options
    : shippingMethods;
  const shippingPrice = requiresShipping && selectedShipping
    ? Number(selectedShipping.finalPrice ?? selectedShipping.price ?? 0)
    : 0;
  const totalPrice = Math.round((mainPrice + extrasPrice + packagingPrice + shippingPrice) * 100) / 100;

  // Cálculo automático de gastos de envío según destino, peso, dimensiones y subtotal
  useEffect(() => {
    if (!requiresShipping) return;
    const subtotalForShipping = Math.round((mainPrice + extrasPrice + packagingPrice) * 100) / 100;
    const timer = setTimeout(async () => {
      setCalculatingShipping(true);
      try {
        const res = await fetch(`${API_BASE}/api/store/shipping/calculate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            destination: {
              country: shippingCountry,
              postalCode: shippingPostalCode,
              city: shippingCity,
              province: shippingProvince,
              address: shippingAddress
            },
            itemId: item.id,
            quantity: isPhysical ? quantity : 1,
            subtotal: subtotalForShipping,
            requiresShipping: true
          })
        });
        if (!res.ok) return;
        const data = await res.json();
        setShippingQuote(data);
        if (Array.isArray(data.options) && data.options.length > 0) {
          setSelectedShipping(prev => {
            if (prev && data.options.some(o => o.id === prev.id)) {
              return data.options.find(o => o.id === prev.id);
            }
            return data.options.find(o => o.id === data.recommendedOptionId) || data.options[0];
          });
        }
      } catch {
        // Fallback silencioso a shippingMethods legacy
      } finally {
        setCalculatingShipping(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [
    item.id,
    requiresShipping,
    isPhysical,
    quantity,
    mainPrice,
    extrasPrice,
    packagingPrice,
    shippingCountry,
    shippingPostalCode,
    shippingCity,
    shippingProvince,
    shippingAddress
  ]);

  const handleExtraQuantityChange = (extraId, delta, maxQty = 10) => {
    setSelectedExtras(prev => {
      const current = prev[extraId] || 0;
      const next = Math.max(0, Math.min(maxQty, current + delta));
      if (next === 0) {
        const copy = { ...prev };
        delete copy[extraId];
        return copy;
      }
      return { ...prev, [extraId]: next };
    });
  };

  const handleSubmitOrder = async () => {
    if (!alias.trim()) {
      setErrorMessage('Por favor, indica tu nombre o alias para el pedido.');
      return;
    }
    if (!contactHandle.trim()) {
      setErrorMessage(`Por favor, indica tu usuario o contacto de ${contactChannel}.`);
      return;
    }
    if (!acceptedTerms) {
      setErrorMessage('Debes marcar la casilla de aceptación de términos y condiciones para proceder con el pago.');
      return;
    }
    const isDirectPhysicalShipping = requiresShipping && !selectedShipping?.isVinted && vintedPreference !== 'VINTED';
    if (isDirectPhysicalShipping && (!shippingPostalCode.trim() || !shippingAddress.trim())) {
      setErrorMessage('Por favor, indica el código postal y la dirección de entrega en el paso "Extras y Envío".');
      return;
    }

    setSubmitting(true);
    setErrorMessage('');

    try {
      const extrasArray = requiresShipping
        ? Object.entries(selectedExtras).map(([extraId, qty]) => {
            const ex = availableExtras.find(e => e.id === extraId);
            return {
              extraId,
              extraName: ex ? ex.name : 'Extra',
              unitPrice: ex ? ex.price : 0,
              quantity: qty
            };
          })
        : [];

      const computedCustomAmount =
        isRoulette ? mainPrice
          : (productType === 'TRIBUTE' && itemConfig.allowCustomAmount) ? parseFloat(customAmount)
          : null;

      const payload = {
        itemId: item.id,
        tierId: showGenericTiers ? selectedTier?.id : null,
        extras: extrasArray,
        packagingOptionId: requiresShipping ? selectedPackaging?.id : null,
        shippingMethodId: requiresShipping ? selectedShipping?.id : null,
        shippingRateId: requiresShipping ? selectedShipping?.id : null,
        shippingCountry: requiresShipping ? shippingCountry : null,
        shippingPostalCode: requiresShipping ? shippingPostalCode.trim() : null,
        shippingCity: requiresShipping ? shippingCity.trim() : null,
        shippingProvince: requiresShipping ? shippingProvince.trim() : null,
        shippingAddress: requiresShipping ? shippingAddress.trim() : null,
        quantity: isPhysical ? quantity : 1,
        selectedVariant: isPhysical && selectedVariant ? selectedVariant : null,
        selectedDurationMinutes: isCustomMedia ? durationMinutes : null,
        selectedMonths: (isBill || isSubscription) ? selectedMonths : null,
        customAmount: computedCustomAmount,
        spinsCount: isRoulette && !effectiveSpinResult
          ? (selectedSpinPack ? Number(selectedSpinPack.spins) : rouletteSpinsCount)
          : undefined,
        spinPackId: isRoulette && !effectiveSpinResult && selectedSpinPack ? selectedSpinPack.id : undefined,
        purchaseDetails: {
          productType,
          summary: mainSummaryLabel,
          platform: itemConfig.platform || null,
          requiresShipping,
          ...(isRoulette ? {
            spinResult: effectiveSpinResult || null,
            spinPack: !effectiveSpinResult ? selectedSpinPack : null,
            spinsCount: !effectiveSpinResult ? (selectedSpinPack ? selectedSpinPack.spins : rouletteSpinsCount) : (effectiveSpinResult.spinHistory?.length || 1)
          } : {})
        },
        alias: alias.trim(),
        contactChannel,
        contactHandle: contactHandle.trim(),
        email: email.trim() || null,
        discretionPreference: requiresShipping ? discretionPreference : false,
        vintedPreference: allowVinted ? vintedPreference : (requiresShipping ? 'DIRECT' : 'DIGITAL'),
        paymentMethod,
        buyerNotes: buyerNotes.trim(),
        acceptedTerms
      };

      const memberToken = typeof window !== 'undefined' ? localStorage.getItem('yakuza_member_token') : null;
      const res = await fetch(`${API_BASE}/api/store/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(memberToken ? { Authorization: `Bearer ${memberToken}` } : {})
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al procesar el pedido.');

      if (paymentMethod === 'STRIPE_CARD') {
        const stripeRes = await fetch(`${API_BASE}/api/store/orders/${data.orderNumber}/create-checkout-session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ origin: window.location.href })
        });
        const stripeData = await stripeRes.json().catch(() => ({}));
        if (stripeRes.ok && stripeData.url) {
          window.location.href = stripeData.url;
          return;
        }
        throw new Error(
          stripeData.error ||
          `No se pudo iniciar Stripe Checkout en este momento. Tu pedido #${data.orderNumber} quedó registrado en estado pendiente; puedes seleccionar Bizum, PayPal o Transferencia.`
        );
      }

      onOrderComplete(data.orderNumber);
    } catch (err) {
      console.error(err);
      setErrorMessage(err.message || 'Ocurrió un error al enviar el pedido.');
    } finally {
      setSubmitting(false);
    }
  };

  const contactChannels = [
    { id: 'TELEGRAM', name: 'Telegram', placeholder: '@tu_usuario' },
    { id: 'INSTAGRAM', name: 'Instagram', placeholder: '@tu_usuario' },
    { id: 'EMAIL', name: 'Correo Electrónico', placeholder: 'tu@email.com' },
    { id: 'WHATSAPP', name: 'WhatsApp', placeholder: '+34 600 000 000' },
    { id: 'X', name: 'X (Twitter)', placeholder: '@tu_usuario' },
    { id: 'DISCORD', name: 'Discord', placeholder: 'usuario#0000' },
    { id: 'OTHER', name: 'Otro canal', placeholder: 'Contacto o instrucciones' }
  ];

  const currentChannelObj = contactChannels.find(c => c.id === contactChannel) || contactChannels[0];
  const isFinalStep = step === totalSteps;

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2 sm:p-6 overflow-y-auto bg-black/85 backdrop-blur-lg">
      <div className="relative w-full max-w-3xl glass-modal rounded-2xl overflow-hidden text-gray-100 shadow-2xl my-auto max-h-[92dvh] flex flex-col">

        {/* Header */}
        <div className="bg-dark-900/90 p-4 sm:p-5 border-b border-crimson-600/30 flex items-center justify-between shrink-0">
          <div className="min-w-0 pr-2">
            <div className="flex items-center gap-2 text-[11px] sm:text-xs font-mono text-crimson-400 uppercase tracking-widest">
              <Sparkles className="w-4 h-4 text-gold-400 shrink-0" />
              <span className="truncate">
                {isRoulette ? 'FinDreamland · Ruleta en Vivo' :
                 isBill ? 'Financiación de Factura' :
                 isSubscription ? (requiresShipping ? 'Suscripción Física Mensual' : 'Suscripción VIP') :
                 isCustomMedia ? 'Contenido Personalizado' :
                 (isDigitalDirect || !requiresShipping) ? 'Entrega Digital / Directa' :
                 'Configurador de Pedido'} • {item.code}
              </span>
            </div>
            <h2 className="font-sans font-bold text-base sm:text-lg text-white truncate">{item.name}</h2>
          </div>

          <button onClick={onClose} className="p-2 rounded-full bg-dark-800 text-gray-400 hover:text-white border border-gray-700 transition-colors shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Progress Bar */}
        <div className="bg-dark-950 px-4 sm:px-6 py-3 border-b border-gray-800 flex items-center justify-between text-[11px] sm:text-xs font-mono shrink-0">
          <div className={`flex items-center gap-1.5 sm:gap-2 ${step >= 1 ? 'text-gold-400 font-bold' : 'text-gray-500'}`}>
            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${step >= 1 ? 'bg-gold-500 text-dark-900' : 'bg-gray-800'}`}>1</span>
            <span className="truncate">
              {isRoulette ? (effectiveSpinResult ? 'Tributo Ruleta' : 'Pack / Tiradas') :
               isBill ? 'Duración (Meses)' :
               isCustomMedia ? 'Duración (Minutos)' :
               isSubscription ? 'Plan' : 'Configuración'}
            </span>
          </div>
          {requiresShipping && (
            <>
              <div className="h-0.5 w-4 sm:w-8 bg-gray-800 shrink-0" />
              <div className={`flex items-center gap-1.5 sm:gap-2 ${step >= 2 ? 'text-gold-400 font-bold' : 'text-gray-500'}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${step >= 2 ? 'bg-gold-500 text-dark-900' : 'bg-gray-800'}`}>2</span>
                <span className="truncate">Extras y Envío</span>
              </div>
            </>
          )}
          <div className="h-0.5 w-4 sm:w-8 bg-gray-800 shrink-0" />
          <div className={`flex items-center gap-1.5 sm:gap-2 ${isFinalStep ? 'text-gold-400 font-bold' : 'text-gray-500'}`}>
            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${isFinalStep ? 'bg-gold-500 text-dark-900' : 'bg-gray-800'}`}>{totalSteps}</span>
            <span className="truncate">Contacto y Pago</span>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-6">

          {/* =============================================================== */}
          {/* PASO 1: ADAPTADO AL TIPO DE PRODUCTO                            */}
          {/* =============================================================== */}
          {step === 1 && (
            <div className="space-y-6">

              {/* A) PRODUCTO FÍSICO: Variantes + Cantidad + Modalidad (si aplica) */}
              {isPhysical && (
                <>
                  {availableVariants.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="font-sans font-bold text-sm text-gold-300 uppercase tracking-wider">
                        Elige opción / formato / variedad
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {availableVariants.map((v, idx) => {
                          const active = selectedVariant?.id ? selectedVariant.id === v.id : selectedVariant?.label === v.label;
                          return (
                            <button
                              type="button"
                              key={v.id || idx}
                              onClick={() => setSelectedVariant(v)}
                              className={`p-3.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                                active
                                  ? 'bg-crimson-900/30 border-gold-400 text-white shadow'
                                  : 'bg-dark-900/70 border-gray-800 text-gray-300 hover:border-gray-600'
                              }`}
                            >
                              <div className="min-w-0">
                                {v.group && <span className="text-[10px] font-mono uppercase text-gold-400 block">{v.group}</span>}
                                <span className="font-sans font-bold text-sm block truncate">{v.label}</span>
                              </div>
                              <span className="font-mono font-bold text-base text-gold-300 shrink-0">{Number(v.price).toFixed(2)}€</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {!requiresShipping && (
                    <div className="p-3.5 rounded-xl bg-dark-900/80 border border-gold-500/25 text-xs text-ivory-200 flex items-center gap-2.5">
                      <Sparkles className="w-4 h-4 text-gold-400 shrink-0" />
                      <span>Este artículo no requiere envío físico: se gestiona de forma directa tras confirmar el pago.</span>
                    </div>
                  )}

                  {/* Cantidad */}
                  {itemConfig.allowQuantity !== false && (
                    <div className="flex items-center justify-between p-4 rounded-xl bg-dark-900/70 border border-gray-800 gap-3">
                      <div>
                        <span className="font-sans font-bold text-sm text-white block">Cantidad</span>
                        <span className="text-xs text-gray-400">Selecciona cuántas unidades deseas adquirir</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={() => setQuantity(q => Math.max(1, q - 1))}
                          className="w-8 h-8 rounded-lg bg-dark-950 border border-gray-700 flex items-center justify-center hover:border-gold-400"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="font-mono font-bold text-base w-6 text-center">{quantity}</span>
                        <button
                          type="button"
                          onClick={() => setQuantity(q => Math.min(Number(itemConfig.maxQuantity || 10), q + 1))}
                          className="w-8 h-8 rounded-lg bg-dark-950 border border-gray-700 flex items-center justify-center hover:border-gold-400"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Modalidades / Tiers genéricos (ocultos si useCustomOptionsOnly o si hay variantes sin flag) */}
                  {showGenericTiers && (
                    <div className="space-y-3">
                      <h3 className="font-sans font-bold text-sm text-white">Modalidad del pedido</h3>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {tiers.map((tier) => {
                          const isSelected = selectedTier?.id === tier.id;
                          return (
                            <div
                              key={tier.id}
                              onClick={() => setSelectedTier(tier)}
                              className={`relative p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                                isSelected
                                  ? 'bg-crimson-900/30 border-crimson-500 shadow-lg ring-1 ring-crimson-500'
                                  : 'bg-dark-900/60 border-gray-800 hover:border-gray-700'
                              }`}
                            >
                              <div>
                                <div className="flex justify-between items-start mb-1.5">
                                  <h4 className="font-sans font-bold text-sm text-white">{tier.name}</h4>
                                  <span className="font-sans font-black text-base text-gold-400">
                                    {selectedVariant
                                      ? `+${Math.max(0, tier.price - item.basePrice)}€`
                                      : `${tier.price}€`}
                                  </span>
                                </div>
                                <p className="text-xs text-gray-400 leading-relaxed">{tier.description}</p>
                              </div>
                              <div className="mt-3 pt-2 border-t border-gray-800 flex items-center justify-between text-xs">
                                <span className="text-gray-400">Seleccionar</span>
                                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${isSelected ? 'bg-crimson-500 text-white' : 'border border-gray-700'}`}>
                                  {isSelected && <Check className="w-3.5 h-3.5" />}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* B) VÍDEO / AUDIO PERSONALIZADO */}
              {isCustomMedia && (
                <div className="space-y-5">
                  <div className="p-5 rounded-2xl bg-gradient-to-br from-bordeaux-950/60 to-dark-950 border border-gold-500/40 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        {productType === 'CUSTOM_VIDEO' ? <Video className="w-5 h-5 text-gold-400 shrink-0" /> : <Headphones className="w-5 h-5 text-gold-400 shrink-0" />}
                        <div>
                          <h3 className="font-brand font-bold text-base text-white">
                            Selecciona la duración en minutos
                          </h3>
                          <p className="text-xs text-gray-400">
                            Tarifa: <strong className="text-gold-300">{pricePerMinute}€ / minuto</strong> · Mínimo {minMinutes} {minMinutes === 1 ? 'minuto' : 'minutos'}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono font-black text-2xl text-gold-300 shrink-0">
                        {mainPrice.toFixed(2)}€
                      </span>
                    </div>

                    <div className="flex items-center gap-3 sm:gap-4">
                      <button
                        type="button"
                        onClick={() => setDurationMinutes(m => Math.max(minMinutes, m - 1))}
                        className="w-10 h-10 rounded-xl bg-dark-900 border border-gold-500/40 flex items-center justify-center text-gold-300 hover:bg-gold-500 hover:text-dark-950 shrink-0"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <div className="flex-1">
                        <input
                          type="range"
                          min={minMinutes}
                          max={maxMinutes}
                          value={durationMinutes}
                          onChange={(e) => setDurationMinutes(parseInt(e.target.value, 10))}
                          className="w-full accent-gold-500"
                        />
                        <div className="flex justify-between text-[11px] font-mono text-gray-400 mt-1">
                          <span>{minMinutes} min</span>
                          <span className="text-gold-300 font-bold text-sm">{durationMinutes} minutos</span>
                          <span>{maxMinutes} min</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDurationMinutes(m => Math.min(maxMinutes, m + 1))}
                        className="w-10 h-10 rounded-xl bg-dark-900 border border-gold-500/40 flex items-center justify-center text-gold-300 hover:bg-gold-500 hover:text-dark-950 shrink-0"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    {itemConfig.durationNote && (
                      <p className="text-xs font-mono text-amber-300/90 bg-dark-950/70 p-2.5 rounded-lg border border-amber-500/25">
                        ✦ {itemConfig.durationNote}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-gold-300 uppercase mb-1.5">
                      Describe tu propuesta / guion / personalización
                    </label>
                    <textarea
                      rows="3"
                      value={buyerNotes}
                      onChange={e => setBuyerNotes(e.target.value)}
                      placeholder="Explica los detalles de tu vídeo o audio personalizado (temática, nombre, tono...)"
                      className="w-full bg-dark-950 border border-gray-700 focus:border-gold-400 rounded-xl p-3 text-xs text-white outline-none"
                    />
                  </div>
                </div>
              )}

              {/* C) FACTURA (BILL) */}
              {isBill && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-dark-900/80 border border-gold-500/30">
                    <h3 className="font-brand font-bold text-base text-white flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-gold-400" />
                      ¿Cuántos meses quieres financiar?
                    </h3>
                    <p className="text-xs text-gray-400 mt-1">
                      Importe mensual base: <strong className="text-gold-300">{Number(itemConfig.monthlyAmount ?? item.basePrice).toFixed(2)}€ / mes</strong>.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {allowedMonths.map((months) => {
                      const subtotal = getMonthPlanPrice(months);
                      const monthlyEq = Math.round((subtotal / months) * 100) / 100;
                      const active = selectedMonths === months;
                      return (
                        <button
                          type="button"
                          key={months}
                          onClick={() => setSelectedMonths(months)}
                          className={`p-4 rounded-2xl border text-center transition-all ${
                            active
                              ? 'bg-gradient-to-b from-gold-500/25 to-bordeaux-900/40 border-gold-400 text-white shadow-lg scale-[1.02]'
                              : 'bg-dark-950 border-gray-800 text-gray-300 hover:border-gold-500/40'
                          }`}
                        >
                          <span className="font-brand font-extrabold text-xl block">
                            {months} {months === 1 ? 'mes' : 'meses'}
                          </span>
                          <span className="font-mono font-bold text-base text-gold-300 block mt-1">
                            {subtotal.toFixed(2)}€
                          </span>
                          <span className="text-[10px] font-mono text-gray-400 block mt-0.5">
                            ({monthlyEq}€/mes)
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* D) SUSCRIPCIONES (DIGITAL O FÍSICA COMO SOCKSUB) */}
              {isSubscription && (
                <div className="space-y-4">
                  <div className="p-5 rounded-2xl bg-gradient-to-r from-bordeaux-950/60 to-dark-950 border border-gold-500/35 space-y-2">
                    <div className="flex items-center gap-2 text-gold-300 font-mono text-xs uppercase font-bold">
                      <Crown className="w-4 h-4" />
                      {requiresShipping ? 'Suscripción Física Mensual' : 'Suscripción Digital'} {itemConfig.platform ? `· ${itemConfig.platform}` : ''}
                    </div>
                    <p className="text-xs text-ivory-200 leading-relaxed">
                      {requiresShipping
                        ? 'Esta suscripción incluye envíos físicos periódicos. En el siguiente paso podrás elegir método de envío y extras, y luego confirmar tus datos de contacto y dirección.'
                        : `Acceso digital directo sin envíos físicos. Solo te pediremos tu usuario de ${itemConfig.platform || 'contacto'} para darte acceso inmediato tras confirmar el pago.`}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {allowedMonths.map((months) => {
                      const subtotal = getMonthPlanPrice(months);
                      const monthlyEq = Math.round((subtotal / months) * 100) / 100;
                      const active = selectedMonths === months;
                      return (
                        <button
                          type="button"
                          key={months}
                          onClick={() => setSelectedMonths(months)}
                          className={`p-4 rounded-xl border text-center transition-all ${
                            active
                              ? 'bg-gold-500/20 border-gold-400 text-white font-bold shadow'
                              : 'bg-dark-950 border-gray-800 text-gray-300 hover:border-gray-600'
                          }`}
                        >
                          <span className="block text-base font-brand font-bold">{months} {months === 1 ? 'mes' : 'meses'}</span>
                          <span className="block text-sm font-mono text-gold-300 mt-1">{subtotal.toFixed(2)}€</span>
                          {months > 1 && (
                            <span className="block text-[10px] font-mono text-gray-400 mt-0.5">({monthlyEq}€/mes)</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* E) RULETA FINDREAMLAND (Resultado de tirada o Pack de tiradas) */}
              {isRoulette && (
                <div className="space-y-4">
                  {effectiveSpinResult ? (
                    <div className="p-5 rounded-2xl bg-gradient-to-br from-bordeaux-950/70 to-dark-950 border border-gold-400/50 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <span className="text-[11px] font-mono text-gold-400 uppercase block">Tributo Resultante de Ruleta</span>
                          <h3 className="font-brand font-bold text-xl text-white">{item.name}</h3>
                        </div>
                        <span className="font-mono font-black text-2xl text-gold-300">{mainPrice.toFixed(2)}€</span>
                      </div>
                      {Array.isArray(effectiveSpinResult.spinHistory) && effectiveSpinResult.spinHistory.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-gold-500/20">
                          {effectiveSpinResult.spinHistory.map((s, idx) => (
                            <span key={s.id || idx} className="px-2 py-0.5 rounded bg-dark-900 border border-gold-500/30 text-[11px] font-mono text-gold-200">
                              {s.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      {spinPacks.length > 0 && (
                        <div className="space-y-2.5">
                          <h3 className="font-sans font-bold text-sm text-gold-300 uppercase tracking-wider">
                            Elige un Pack de Tiradas o Tiradas Sueltas
                          </h3>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {spinPacks.map((pack, idx) => {
                              const active = selectedSpinPack?.id === pack.id;
                              return (
                                <button
                                  type="button"
                                  key={pack.id || idx}
                                  onClick={() => setSelectedSpinPack(pack)}
                                  className={`p-3.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                                    active
                                      ? 'bg-bordeaux-800/50 border-gold-400 text-white shadow'
                                      : 'bg-dark-900/70 border-gray-800 text-gray-300 hover:border-gray-600'
                                  }`}
                                >
                                  <div>
                                    <span className="font-bold text-sm block">{pack.label}</span>
                                    <span className="text-[11px] font-mono text-gray-400">{pack.spins} tiradas en directo</span>
                                  </div>
                                  <span className="font-mono font-bold text-base text-gold-300">{Number(pack.price).toFixed(2)}€</span>
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => setSelectedSpinPack(null)}
                              className={`p-3.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                                !selectedSpinPack
                                  ? 'bg-bordeaux-800/50 border-gold-400 text-white shadow'
                                  : 'bg-dark-900/70 border-gray-800 text-gray-300 hover:border-gray-600'
                              }`}
                            >
                              <div>
                                <span className="font-bold text-sm block">Tiradas Sueltas</span>
                                <span className="text-[11px] font-mono text-gray-400">{spinPrice}€ / tirada</span>
                              </div>
                              <span className="font-mono font-bold text-base text-gold-300">{(spinPrice * rouletteSpinsCount).toFixed(2)}€</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {(!selectedSpinPack || spinPacks.length === 0) && (
                        <div className="flex items-center justify-between p-4 rounded-xl bg-dark-900/80 border border-gold-500/30 gap-3">
                          <div>
                            <span className="font-sans font-bold text-sm text-white block">Número de Tiradas ({spinPrice}€/tirada)</span>
                            <span className="text-xs text-gray-400">Puedes adquirir varias tiradas seguidas para tu sesión</span>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <button
                              type="button"
                              onClick={() => setRouletteSpinsCount(c => Math.max(1, c - 1))}
                              className="w-8 h-8 rounded-lg bg-dark-950 border border-gray-700 flex items-center justify-center hover:border-gold-400"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="font-mono font-bold text-base w-6 text-center">{rouletteSpinsCount}</span>
                            <button
                              type="button"
                              onClick={() => setRouletteSpinsCount(c => Math.min(50, c + 1))}
                              className="w-8 h-8 rounded-lg bg-dark-950 border border-gray-700 flex items-center justify-center hover:border-gold-400"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* F) BIBLIOTECA DE CONTENIDO / AUDIENCIAS / TRIBUTOS */}
              {isDigitalDirect && (
                <div className="p-5 rounded-2xl bg-dark-900/80 border border-gold-500/30 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-mono text-gold-400 uppercase block">Entrega Digital / Directa</span>
                      <h3 className="font-brand font-bold text-lg text-white">{item.name}</h3>
                    </div>
                    <span className="font-mono font-black text-2xl text-gold-300">{mainPrice.toFixed(2)}€</span>
                  </div>
                  {itemConfig.deliveryNote && (
                    <p className="text-xs text-gray-300">{itemConfig.deliveryNote}</p>
                  )}
                  {productType === 'TRIBUTE' && itemConfig.allowCustomAmount && (
                    <div>
                      <label className="block text-xs font-mono text-gold-300 mb-1">Importe de tu tributo (€)</label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={customAmount}
                        onChange={e => setCustomAmount(e.target.value)}
                        className="w-full bg-dark-950 border border-gold-500/40 rounded-xl px-4 py-2.5 text-base font-mono font-bold text-gold-300"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* PASO 2 (CUANDO requiresShipping === true): EXTRAS Y ENVÍO       */}
          {/* =============================================================== */}
          {requiresShipping && step === 2 && (
            <div className="space-y-6">
              {/* Dirección de Entrega para Cálculo Automático */}
              <div className="p-4 rounded-xl bg-dark-950/90 border border-gold-500/30 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-sans font-bold text-sm text-gold-300 uppercase tracking-wider flex items-center gap-2">
                    <Truck className="w-4 h-4" />
                    Dirección de Entrega (Cálculo Automático)
                  </h3>
                  {shippingQuote && (
                    <span className="px-2 py-0.5 rounded bg-gold-500/15 border border-gold-500/30 text-[10px] font-mono text-gold-300">
                      {shippingQuote.zoneLabel} · {((shippingQuote.metrics?.billableWeightGrams || 0) / 1000).toFixed(2)} kg
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-gray-400 mb-1">País de destino *</label>
                    <select
                      value={shippingCountry}
                      onChange={e => setShippingCountry(e.target.value)}
                      className="w-full bg-dark-900 border border-gray-700 rounded-lg px-3 py-2 text-white"
                    >
                      <option value="ES">España</option>
                      <option value="PT">Portugal</option>
                      <option value="FR">Francia</option>
                      <option value="DE">Alemania</option>
                      <option value="IT">Italia</option>
                      <option value="NL">Países Bajos</option>
                      <option value="BE">Bélgica</option>
                      <option value="GB">Reino Unido</option>
                      <option value="CH">Suiza</option>
                      <option value="AD">Andorra</option>
                      <option value="US">Estados Unidos</option>
                      <option value="CA">Canadá</option>
                      <option value="MX">México</option>
                      <option value="OTHER">Otro país (Internacional)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-mono text-gray-400 mb-1">Código postal *</label>
                    <input
                      type="text"
                      value={shippingPostalCode}
                      onChange={e => setShippingPostalCode(e.target.value)}
                      placeholder="Ej: 28001, 07001, 38001..."
                      className="w-full bg-dark-900 border border-gray-700 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-gray-400 mb-1">Ciudad / Localidad</label>
                    <input
                      type="text"
                      value={shippingCity}
                      onChange={e => setShippingCity(e.target.value)}
                      placeholder="Madrid"
                      className="w-full bg-dark-900 border border-gray-700 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-gray-400 mb-1">Provincia / Región</label>
                    <input
                      type="text"
                      value={shippingProvince}
                      onChange={e => setShippingProvince(e.target.value)}
                      placeholder="Comunidad de Madrid"
                      className="w-full bg-dark-900 border border-gray-700 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-gray-400 mb-1">Dirección completa / Punto de recogida *</label>
                  <input
                    type="text"
                    value={shippingAddress}
                    onChange={e => setShippingAddress(e.target.value)}
                    placeholder="Calle, número, piso, puerta (o deja nota si eliges Vinted)"
                    className="w-full bg-dark-900 border border-gray-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
              </div>

              {/* Métodos de envío calculados */}
              {effectiveShippingOptions.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-sans font-bold text-sm text-gold-300 uppercase tracking-wider flex items-center gap-2">
                      <Truck className="w-4 h-4" />
                      Tarifas de Envío Calculadas
                    </h3>
                    {calculatingShipping && (
                      <span className="text-[10px] font-mono text-gray-400">Calculando...</span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {effectiveShippingOptions.map((sm) => {
                      const active = selectedShipping?.id === sm.id;
                      const optPrice = Number(sm.finalPrice ?? sm.price ?? 0);
                      return (
                        <button
                          type="button"
                          key={sm.id}
                          onClick={() => setSelectedShipping(sm)}
                          className={`p-3.5 rounded-xl border text-left transition-all flex justify-between items-start gap-2 ${
                            active
                              ? 'bg-gold-500/15 border-gold-400 text-white'
                              : 'bg-dark-950 border-gray-800 text-gray-300 hover:border-gray-600'
                          }`}
                        >
                          <div>
                            <span className="font-bold text-xs block">{sm.name}</span>
                            {sm.estimatedTime && <span className="text-[10px] font-mono text-gray-400 block">Plazo: {sm.estimatedTime}</span>}
                            {(sm.weightSurcharge > 0 || sm.oversizeSurcharge > 0 || sm.freeShippingRemaining) && (
                              <span className="text-[10px] font-mono text-gold-300 block mt-0.5">
                                {[
                                  sm.weightSurcharge > 0 ? `+${sm.weightSurcharge.toFixed(2)}€ peso` : null,
                                  sm.oversizeSurcharge > 0 ? `+${sm.oversizeSurcharge.toFixed(2)}€ tamaño` : null,
                                  sm.freeShippingRemaining ? `Gratis +${sm.freeShippingRemaining.toFixed(2)}€` : null
                                ].filter(Boolean).join(' · ')}
                              </span>
                            )}
                            {sm.description && <span className="text-[11px] text-gray-400 block mt-0.5">{sm.description}</span>}
                          </div>
                          <span className="font-mono font-bold text-sm text-gold-300 whitespace-nowrap">
                            {optPrice > 0 ? `+${optPrice.toFixed(2)}€` : 'Gratis'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Extras */}
              {availableExtras.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-sans font-bold text-sm text-white">Extras opcionales</h3>
                  <div className="space-y-2">
                    {availableExtras.map(ex => {
                      const qty = selectedExtras[ex.id] || 0;
                      return (
                        <div key={ex.id} className="p-3 rounded-xl bg-dark-900/70 border border-gray-800 flex items-center justify-between gap-3">
                          <div>
                            <span className="font-bold text-xs text-white block">{ex.name}</span>
                            {ex.description && <span className="text-[11px] text-gray-400">{ex.description}</span>}
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-mono text-xs text-gold-300 font-bold">+{ex.price}€</span>
                            <div className="flex items-center gap-1.5">
                              <button type="button" onClick={() => handleExtraQuantityChange(ex.id, -1, ex.maxQuantity)} className="w-7 h-7 rounded bg-dark-950 border border-gray-700">-</button>
                              <span className="w-5 text-center font-mono text-xs">{qty}</span>
                              <button type="button" onClick={() => handleExtraQuantityChange(ex.id, 1, ex.maxQuantity)} className="w-7 h-7 rounded bg-dark-950 border border-gray-700">+</button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Embalaje */}
              {packagingOptions.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-sans font-bold text-sm text-white flex items-center gap-2">
                    <Package className="w-4 h-4 text-gold-400" />
                    Embalaje
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {packagingOptions.map(pk => {
                      const active = selectedPackaging?.id === pk.id;
                      return (
                        <button
                          type="button"
                          key={pk.id}
                          onClick={() => setSelectedPackaging(pk)}
                          className={`p-3 rounded-xl border text-left flex justify-between items-center ${
                            active ? 'bg-crimson-600/20 border-crimson-500 text-white' : 'bg-dark-950 border-gray-800 text-gray-400'
                          }`}
                        >
                          <span className="text-xs font-bold">{pk.name}</span>
                          <span className="font-mono text-xs text-gold-300">{pk.price > 0 ? `+${pk.price}€` : 'Incluido'}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* PASO FINAL: CONTACTO Y PAGO                                     */}
          {/* =============================================================== */}
          {isFinalStep && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-mono text-gold-400 mb-1">Tu Alias / Nombre *</label>
                  <input
                    type="text"
                    value={alias}
                    onChange={e => setAlias(e.target.value)}
                    placeholder="Ej: Kenshi"
                    className="w-full bg-dark-950 border border-gray-700 rounded-xl px-3.5 py-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="block font-mono text-gold-400 mb-1">Email (para vincular historial)</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="tu@email.com"
                    className="w-full bg-dark-950 border border-gray-700 rounded-xl px-3.5 py-2.5 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-mono text-gold-400 mb-1">Canal de Contacto *</label>
                  <select
                    value={contactChannel}
                    onChange={e => setContactChannel(e.target.value)}
                    className="w-full bg-dark-950 border border-gray-700 rounded-xl px-3.5 py-2.5 text-white"
                  >
                    {contactChannels.map(ch => (
                      <option key={ch.id} value={ch.id}>{ch.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-gold-400 mb-1">
                    {isSubscription && itemConfig.handleLabel ? `${itemConfig.handleLabel} *` : `Tu usuario en ${currentChannelObj.name} *`}
                  </label>
                  <input
                    type="text"
                    value={contactHandle}
                    onChange={e => setContactHandle(e.target.value)}
                    placeholder={currentChannelObj.placeholder}
                    className="w-full bg-dark-950 border border-gray-700 rounded-xl px-3.5 py-2.5 text-white"
                  />
                </div>
              </div>

              {!isCustomMedia && (
                <div className="text-xs">
                  <label className="block font-mono text-gray-400 mb-1">
                    {itemConfig.customNoteLabel || (requiresShipping ? 'Dirección de envío / Notas o personalización' : 'Notas o personalización (opcional)')}
                  </label>
                  <textarea
                    rows="2"
                    value={buyerNotes}
                    onChange={e => setBuyerNotes(e.target.value)}
                    placeholder={requiresShipping ? 'Indica dirección completa o punto de entrega y detalles adicionales...' : 'Indicaciones adicionales...'}
                    className="w-full bg-dark-950 border border-gray-700 rounded-xl p-3 text-white"
                  />
                </div>
              )}

              {/* Opciones físicas SOLO cuando requiresShipping === true */}
              {requiresShipping && (
                <div className="space-y-3 pt-2 border-t border-gray-800">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={discretionPreference}
                      onChange={e => setDiscretionPreference(e.target.checked)}
                      className="w-4 h-4 rounded border-gray-700 bg-dark-950 text-crimson-600"
                    />
                    <span className="text-xs text-gray-300 font-mono">Prefiero mantener la máxima discreción posible en el envío.</span>
                  </label>

                  {allowVinted && (
                    <div>
                      <label className="block text-xs font-mono text-gold-400 mb-2">Opción de gestión por Vinted</label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {[
                          { id: 'DIRECT', label: 'Gestión directa' },
                          { id: 'VINTED', label: 'Gestión por Vinted' },
                          { id: 'DECIDE_LATER', label: 'Decidir después' }
                        ].map(opt => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setVintedPreference(opt.id)}
                            className={`p-2 rounded-lg text-xs font-sans border transition-all ${
                              vintedPreference === opt.id ? 'bg-crimson-600/20 border-crimson-500 text-white' : 'bg-dark-950 border-gray-800 text-gray-400'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Casilla visible de Términos y Condiciones */}
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-dark-900/80 border border-gold-500/25 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={e => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-gray-700 bg-dark-950 text-gold-500 shrink-0"
                />
                <span className="text-xs text-gray-300 leading-relaxed flex items-start gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-gold-400 shrink-0 mt-0.5 hidden sm:block" />
                  <span>
                    He leído y acepto las condiciones del pedido, política de discreción y el carácter definitivo de productos personalizados o digitales.
                  </span>
                </span>
              </label>

              {/* Resumen antes de pagar */}
              {requiresShipping && (
                <div className="p-3.5 rounded-xl bg-dark-950 border border-gold-500/30 text-xs font-mono space-y-1.5">
                  <div className="flex justify-between text-gray-400">
                    <span>Subtotal productos</span>
                    <span className="text-white">{mainPrice.toFixed(2)}€</span>
                  </div>
                  {extrasPrice > 0 && (
                    <div className="flex justify-between text-gray-400">
                      <span>Extras</span>
                      <span className="text-white">+{extrasPrice.toFixed(2)}€</span>
                    </div>
                  )}
                  {packagingPrice > 0 && (
                    <div className="flex justify-between text-gray-400">
                      <span>Embalaje</span>
                      <span className="text-white">+{packagingPrice.toFixed(2)}€</span>
                    </div>
                  )}
                  <div className="flex justify-between text-gray-400">
                    <span>Envío ({selectedShipping?.name || 'Estándar'}{shippingQuote?.zoneLabel ? ` · ${shippingQuote.zoneLabel}` : ''})</span>
                    <span className="text-gold-300 font-bold">{shippingPrice > 0 ? `+${shippingPrice.toFixed(2)}€` : 'Gratis'}</span>
                  </div>
                  <div className="flex justify-between text-sm text-gold-400 font-bold pt-1.5 border-t border-gray-800">
                    <span>Total a pagar</span>
                    <span>{totalPrice.toFixed(2)}€</span>
                  </div>
                </div>
              )}

              {/* Métodos de Pago */}
              <div>
                <h4 className="text-xs font-mono uppercase tracking-wider text-gold-400 mb-3 flex items-center gap-2">
                  <CreditCard className="w-4 h-4" />
                  Método de Pago Seguro
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { id: 'STRIPE_CARD', label: 'Tarjeta (Stripe / Apple / Google)' },
                    { id: 'BIZUM', label: 'Bizum' },
                    { id: 'PAYPAL', label: 'PayPal' },
                    { id: 'BANK_TRANSFER', label: 'Transferencia Bancaria' }
                  ].map(method => (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setPaymentMethod(method.id)}
                      className={`p-3 rounded-xl border text-xs font-sans text-center transition-all ${
                        paymentMethod === method.id
                          ? 'bg-gold-500/20 border-gold-500 text-gold-300 font-bold'
                          : 'bg-dark-900 border-gray-800 text-gray-400 hover:border-gray-700'
                      }`}
                    >
                      {method.label}
                    </button>
                  ))}
                </div>
              </div>

              {errorMessage && (
                <div className="p-3 bg-crimson-600/20 border border-crimson-500 text-crimson-300 text-xs rounded-lg flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Bar */}
        <div className="bg-dark-950 p-4 sm:p-5 border-t border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 shrink-0">
          <div className="w-full sm:w-auto">
            <span className="text-[10px] font-mono text-gray-400 block uppercase">Total Estimado</span>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-sans font-black text-2xl text-gold-400">{totalPrice.toFixed(2)}€</span>
              <span className="text-xs text-gray-400">
                ({mainSummaryLabel}
                {extrasPrice > 0 ? ` + ${extrasPrice}€ extras` : ''}
                {shippingPrice > 0 ? ` + ${shippingPrice}€ envío` : ''})
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="py-2.5 px-4 rounded-xl border border-gray-800 text-xs font-sans font-semibold uppercase hover:bg-white/5 flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" /> Anterior
              </button>
            )}

            {!isFinalStep ? (
              <button
                type="button"
                onClick={() => setStep(step + 1)}
                className="flex-1 sm:flex-initial py-2.5 px-6 rounded-xl bg-crimson-600 hover:bg-crimson-500 text-white font-sans font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg"
              >
                Siguiente <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmitOrder}
                disabled={submitting}
                className="flex-1 sm:flex-initial py-3 px-8 rounded-xl bg-gradient-to-r from-crimson-700 via-crimson-600 to-crimson-500 text-white font-sans font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
              >
                {submitting ? 'Procesando...' : `Pagar ${totalPrice.toFixed(2)}€`}
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
