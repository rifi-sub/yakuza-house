import React, { useState, useEffect, useRef, useMemo } from 'react';
import { io } from 'socket.io-client';
import {
  X, Sparkles, Crown, CreditCard, RefreshCw, Flame, Gift,
  AlertCircle, CheckCircle2, Radio, Zap, History
} from 'lucide-react';
import { API_BASE, getSocketUrl } from '../config';

export function parseRouletteConfig(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function inferRouletteTheme(item, cfg) {
  const explicit = (cfg?.theme || '').toLowerCase();
  if (explicit === 'soft' || explicit === 'medium' || explicit === 'big') return explicit;
  const txt = `${item?.name || ''} ${item?.code || ''}`.toUpperCase();
  if (txt.includes('BIG')) return 'big';
  if (txt.includes('MEDIUM')) return 'medium';
  return 'soft';
}

export const ROULETTE_THEMES = {
  soft: {
    id: 'soft',
    title: 'Soft Drain',
    badgeClass: 'bg-rose-500/20 text-rose-200 border-rose-400/50',
    cardGradient: 'from-rose-950/60 via-dark-950 to-bordeaux-950/70',
    borderGlow: 'border-rose-400/45 shadow-[0_0_35px_rgba(225,29,72,0.2)]',
    ringColor: '#f43f5e',
    palette: ['#9c2b3e', '#d97a8f', '#7a1225', '#c9a227', '#4a0e1b', '#be185d', '#8c6a2f', '#5c1222'],
    fallbackSegments: [
      { id: 's1', label: '5€', type: 'AMOUNT', amount: 5, multiplier: 1, weight: 20, color: '#9c2b3e' },
      { id: 's2', label: '10€', type: 'AMOUNT', amount: 10, multiplier: 1, weight: 18, color: '#d97a8f' },
      { id: 's3', label: 'FREE SPIN', type: 'FREE_SPIN', amount: 0, multiplier: 1, weight: 12, color: '#c9a227' },
      { id: 's4', label: '15€', type: 'AMOUNT', amount: 15, multiplier: 1, weight: 14, color: '#4a0e1b' },
      { id: 's5', label: 'DOUBLE IT x2', type: 'DOUBLE', amount: 0, multiplier: 2, weight: 10, color: '#e8c96a' },
      { id: 's6', label: '8€', type: 'AMOUNT', amount: 8, multiplier: 1, weight: 14, color: '#be185d' },
      { id: 's7', label: '20€', type: 'AMOUNT', amount: 20, multiplier: 1, weight: 8, color: '#7a1225' },
      { id: 's8', label: '25€', type: 'AMOUNT', amount: 25, multiplier: 1, weight: 4, color: '#8c6a2f' }
    ]
  },
  medium: {
    id: 'medium',
    title: 'Medium Drain',
    badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/50',
    cardGradient: 'from-blue-950/60 via-dark-950 to-slate-900/70',
    borderGlow: 'border-sky-400/45 shadow-[0_0_35px_rgba(56,189,248,0.2)]',
    ringColor: '#38bdf8',
    palette: ['#1e3a8a', '#94a3b8', '#172554', '#c9a227', '#2563eb', '#64748b', '#0f172a', '#e8c96a'],
    fallbackSegments: [
      { id: 'm1', label: '10€', type: 'AMOUNT', amount: 10, multiplier: 1, weight: 20, color: '#1e3a8a' },
      { id: 'm2', label: '15€', type: 'AMOUNT', amount: 15, multiplier: 1, weight: 18, color: '#94a3b8' },
      { id: 'm3', label: 'FREE SPIN', type: 'FREE_SPIN', amount: 0, multiplier: 1, weight: 12, color: '#c9a227' },
      { id: 'm4', label: '25€', type: 'AMOUNT', amount: 25, multiplier: 1, weight: 14, color: '#172554' },
      { id: 'm5', label: 'DOUBLE IT x2', type: 'DOUBLE', amount: 0, multiplier: 2, weight: 10, color: '#e8c96a' },
      { id: 'm6', label: '20€', type: 'AMOUNT', amount: 20, multiplier: 1, weight: 14, color: '#2563eb' },
      { id: 'm7', label: '35€', type: 'AMOUNT', amount: 35, multiplier: 1, weight: 8, color: '#64748b' },
      { id: 'm8', label: '50€', type: 'AMOUNT', amount: 50, multiplier: 1, weight: 4, color: '#0f172a' }
    ]
  },
  big: {
    id: 'big',
    title: 'Big Drain',
    badgeClass: 'bg-red-600/25 text-red-200 border-red-500/60',
    cardGradient: 'from-red-950/70 via-dark-950 to-black',
    borderGlow: 'border-red-500/50 shadow-[0_0_40px_rgba(220,38,38,0.28)]',
    ringColor: '#ef4444',
    palette: ['#7a1225', '#111115', '#991b1b', '#c9a227', '#1a0409', '#b91c1c', '#18181b', '#f7e08b'],
    fallbackSegments: [
      { id: 'b1', label: '20€', type: 'AMOUNT', amount: 20, multiplier: 1, weight: 20, color: '#7a1225' },
      { id: 'b2', label: '35€', type: 'AMOUNT', amount: 35, multiplier: 1, weight: 16, color: '#111115' },
      { id: 'b3', label: 'FREE SPIN', type: 'FREE_SPIN', amount: 0, multiplier: 1, weight: 12, color: '#c9a227' },
      { id: 'b4', label: '50€', type: 'AMOUNT', amount: 50, multiplier: 1, weight: 14, color: '#991b1b' },
      { id: 'b5', label: 'DOUBLE IT x2', type: 'DOUBLE', amount: 0, multiplier: 2, weight: 10, color: '#f7e08b' },
      { id: 'b6', label: '40€', type: 'AMOUNT', amount: 40, multiplier: 1, weight: 14, color: '#18181b' },
      { id: 'b7', label: '75€', type: 'AMOUNT', amount: 75, multiplier: 1, weight: 9, color: '#b91c1c' },
      { id: 'b8', label: '100€', type: 'AMOUNT', amount: 100, multiplier: 1, weight: 5, color: '#1a0409' }
    ]
  }
};

export function getRouletteSegments(item, cfg) {
  const themeKey = inferRouletteTheme(item, cfg);
  const theme = ROULETTE_THEMES[themeKey] || ROULETTE_THEMES.soft;
  const rawSegs = Array.isArray(cfg?.segments) && cfg.segments.length > 0 ? cfg.segments : theme.fallbackSegments;
  return rawSegs.map((seg, idx) => ({
    ...seg,
    id: seg.id || `seg-${idx}`,
    label: seg.label || `${seg.amount || 0}€`,
    type: (seg.type || 'AMOUNT').toUpperCase(),
    amount: Number(seg.amount || 0),
    multiplier: Number(seg.multiplier || 2),
    color: seg.color || theme.palette[idx % theme.palette.length]
  }));
}

function getContrastTextColor(hex) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return '#faf8f5';
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
  if (full.length !== 6) return '#faf8f5';
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminance > 155 ? '#070709' : '#faf8f5';
}

export default function FindreamlandRouletteModal({
  item,
  currentMember = null,
  onClose,
  onCheckoutSpin
}) {
  if (!item) return null;

  const cfg = useMemo(() => parseRouletteConfig(item.purchaseConfig), [item.purchaseConfig]);
  const themeKey = useMemo(() => inferRouletteTheme(item, cfg), [item, cfg]);
  const theme = ROULETTE_THEMES[themeKey] || ROULETTE_THEMES.soft;
  const segments = useMemo(() => getRouletteSegments(item, cfg), [item, cfg]);
  const spinPrice = Number(cfg.spinPrice ?? item.basePrice ?? 5);
  const allowDemoSpin = cfg.allowDemoSpin !== false;

  const [alias, setAlias] = useState(currentMember?.alias || '');
  const [isDemo, setIsDemo] = useState(false);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [lastOutcome, setLastOutcome] = useState(null);
  const [activeMultiplier, setActiveMultiplier] = useState(1);
  const [freeSpinsPending, setFreeSpinsPending] = useState(0);
  const [accumulatedTotal, setAccumulatedTotal] = useState(0);
  const [sessionSpins, setSessionSpins] = useState([]);
  const [liveFeed, setLiveFeed] = useState([]);
  const [socketConnected, setSocketConnected] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const spinTimeoutRef = useRef(null);

  useEffect(() => {
    if (currentMember?.alias && !alias) {
      setAlias(currentMember.alias);
    }
  }, [currentMember]);

  useEffect(() => {
    // Load initial live spins feed
    fetch(`${API_BASE}/api/store/roulettes/recent-spins`)
      .then(r => (r.ok ? r.json() : []))
      .then(data => {
        if (Array.isArray(data)) setLiveFeed(data.slice(0, 12));
        else if (Array.isArray(data?.spins)) setLiveFeed(data.spins.slice(0, 12));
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
      setLiveFeed(prev => {
        const eventId = spinEvent.id || `${spinEvent.itemId}-${spinEvent.createdAt || Date.now()}`;
        if (prev.some(e => e.id && e.id === eventId)) return prev;
        return [{ ...spinEvent, id: eventId }, ...prev].slice(0, 12);
      });
    });

    return () => {
      if (spinTimeoutRef.current) clearTimeout(spinTimeoutRef.current);
      socket.disconnect();
    };
  }, []);

  const triggerSpin = async (usingFreeSpin = false) => {
    if (isSpinning) return;
    setErrorMsg('');
    setIsSpinning(true);

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('yakuza_member_token') : null;
      const res = await fetch(`${API_BASE}/api/store/roulettes/${item.id}/spin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          alias: alias.trim() || currentMember?.alias || 'Devoto Anónimo',
          isDemo,
          demo: isDemo,
          isFreeSpin: usingFreeSpin || freeSpinsPending > 0,
          activeMultiplier,
          memberId: currentMember?.id || null
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo ejecutar la tirada de ruleta.');
      }

      const rawIdx = typeof data.segmentIndex === 'number'
        ? data.segmentIndex
        : segments.findIndex(s =>
            (data.segment?.id && s.id === data.segment.id) ||
            (data.segment?.label && s.label === data.segment.label)
          );
      const safeIndex = rawIdx >= 0 && rawIdx < segments.length ? rawIdx : 0;
      const landedSeg = {
        ...segments[safeIndex],
        ...(data.segment || {})
      };

      // Calculate exact clockwise target angle so center of segment[safeIndex] aligns at 12 o'clock (0 deg)
      const sliceAngle = 360 / segments.length;
      const centerDeg = (safeIndex + 0.5) * sliceAngle;
      const targetMod = (360 - (centerDeg % 360)) % 360;
      const currentMod = ((wheelRotation % 360) + 360) % 360;
      const delta = ((targetMod - currentMod + 360) % 360) + 6 * 360;
      const nextRotation = wheelRotation + delta;

      setWheelRotation(nextRotation);

      if (spinTimeoutRef.current) clearTimeout(spinTimeoutRef.current);
      spinTimeoutRef.current = setTimeout(() => {
        setIsSpinning(false);
        const segType = (landedSeg.type || 'AMOUNT').toUpperCase();
        const usedFreeSpin = usingFreeSpin || freeSpinsPending > 0;

        if (usedFreeSpin && segType !== 'FREE_SPIN') {
          setFreeSpinsPending(prev => Math.max(0, prev - 1));
        }

        let hitAmount = 0;
        let nextMult = activeMultiplier;

        if (segType === 'FREE_SPIN') {
          // Instant bonus re-spin unlocked
          if (!usedFreeSpin) {
            setFreeSpinsPending(prev => prev + 1);
          }
          setLastOutcome({
            type: 'FREE_SPIN',
            label: landedSeg.label || 'FREE SPIN',
            message: '✨ ¡FREE SPIN! Tirada extra gratuita desbloqueada al instante.',
            amount: 0,
            multiplierApplied: activeMultiplier
          });
        } else if (segType === 'DOUBLE') {
          const factor = Math.max(2, Number(landedSeg.multiplier || 2));
          nextMult = activeMultiplier * factor;
          setActiveMultiplier(nextMult);
          setLastOutcome({
            type: 'DOUBLE',
            label: landedSeg.label || `DOUBLE IT x${factor}`,
            message: `🔥 ¡MULTIPLICADOR ENCADENADO ×${nextMult}! Tu próximo premio se multiplicará ×${nextMult}.`,
            amount: 0,
            multiplierApplied: nextMult
          });
        } else {
          const baseAmt = Number(data.amount ?? data.effectiveAmount ?? landedSeg.amount ?? 0);
          const serverMultiplied = data.finalAmount !== undefined ? Number(data.finalAmount) : null;
          hitAmount = serverMultiplied !== null && activeMultiplier === 1
            ? Math.round(serverMultiplied * 100) / 100
            : Math.round(baseAmt * activeMultiplier * 100) / 100;

          setAccumulatedTotal(prev => Math.round((prev + hitAmount) * 100) / 100);
          setActiveMultiplier(1);
          setLastOutcome({
            type: 'AMOUNT',
            label: landedSeg.label || `${baseAmt}€`,
            message: activeMultiplier > 1
              ? `👑 ¡Premio Multiplicado ×${activeMultiplier}! +${hitAmount.toFixed(2)}€ acumulados.`
              : `👑 Premio obtenido: +${hitAmount.toFixed(2)}€ sumados al tributo.`,
            amount: hitAmount,
            multiplierApplied: activeMultiplier
          });
        }

        setSessionSpins(prev => [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            label: landedSeg.label,
            type: segType,
            amount: hitAmount,
            multiplier: segType === 'DOUBLE' ? nextMult : activeMultiplier,
            isDemo,
            createdAt: new Date().toISOString()
          },
          ...prev
        ]);
      }, 4300);
    } catch (err) {
      setIsSpinning(false);
      setErrorMsg(err.message || 'Error al girar la ruleta.');
    }
  };

  const payableAmount = accumulatedTotal > 0 ? accumulatedTotal : spinPrice;

  const handleProceedToCheckout = () => {
    const summaryText = sessionSpins.length > 0
      ? `Resultado Ruleta ${item.name}: ${sessionSpins.slice().reverse().map(s => s.label).join(' → ')} (${accumulatedTotal > 0 ? `Total ${accumulatedTotal.toFixed(2)}€` : `Tirada ${spinPrice.toFixed(2)}€`})`
      : `Tirada en Directo · ${item.name} (${spinPrice.toFixed(2)}€)`;

    if (onCheckoutSpin) {
      onCheckoutSpin(item, {
        amount: payableAmount,
        accumulatedTotal,
        spinPrice,
        spinHistory: sessionSpins,
        summary: summaryText,
        isDemo
      });
    }
  };

  const sliceAngle = 360 / segments.length;

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2 sm:p-5 bg-black/90 backdrop-blur-xl overflow-y-auto">
      <div className={`relative w-full max-w-5xl rounded-3xl bg-gradient-to-br ${theme.cardGradient} border ${theme.borderGlow} text-ivory-100 my-auto max-h-[94dvh] overflow-y-auto shadow-2xl`}>
        
        {/* Top Bar */}
        <div className="sticky top-0 z-20 bg-dark-950/90 backdrop-blur-md px-4 sm:px-6 py-4 border-b border-gold-500/25 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[10px] sm:text-xs font-mono uppercase tracking-widest">
              <span className={`px-2.5 py-0.5 rounded-full border font-bold ${theme.badgeClass}`}>
                ✦ {theme.title} · {item.code}
              </span>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
                socketConnected
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-gray-800 border-gray-700 text-gray-400'
              }`}>
                <Radio className="w-3 h-3 animate-pulse" />
                {socketConnected ? 'EN DIRECTO' : 'CONECTANDO'}
              </span>
            </div>
            <h2 className="font-brand font-extrabold text-xl sm:text-2xl text-white truncate mt-1">
              {item.name}
            </h2>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-full bg-dark-900 border border-gold-500/30 text-gray-400 hover:text-white shrink-0"
            title="Cerrar Ruleta"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Content Grid */}
        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Left: Interactive SVG Wheel */}
          <div className="lg:col-span-7 flex flex-col items-center space-y-5">
            
            {/* Status Chips above wheel */}
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-mono">
              <span className="px-3 py-1 rounded-full bg-dark-950/90 border border-gold-500/40 text-gold-300 font-bold">
                Tirada base: {spinPrice.toFixed(2)}€
              </span>
              <span className="px-3 py-1 rounded-full bg-dark-950/90 border border-emerald-500/40 text-emerald-300 font-bold">
                Acumulado sesión: {accumulatedTotal.toFixed(2)}€
              </span>
              {activeMultiplier > 1 && (
                <span className="px-3 py-1 rounded-full bg-amber-500/25 border border-amber-400 text-amber-200 font-black animate-pulse flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5" /> MULTIPLICADOR ×{activeMultiplier}
                </span>
              )}
              {freeSpinsPending > 0 && (
                <span className="px-3 py-1 rounded-full bg-purple-500/25 border border-purple-400 text-purple-200 font-bold animate-bounce flex items-center gap-1">
                  <Gift className="w-3.5 h-3.5" /> {freeSpinsPending} FREE SPIN
                </span>
              )}
            </div>

            {/* Wheel Stage */}
            <div className="relative w-full max-w-[330px] sm:max-w-[400px] aspect-square flex items-center justify-center select-none">
              
              {/* Top Gold Pointer */}
              <div className="absolute -top-2 sm:-top-3 left-1/2 -translate-x-1/2 z-30 pointer-events-none drop-shadow-[0_4px_12px_rgba(201,162,39,0.8)]">
                <svg width="38" height="44" viewBox="0 0 38 44">
                  <defs>
                    <linearGradient id="goldPtr" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#fff3b0" />
                      <stop offset="50%" stopColor="#c9a227" />
                      <stop offset="100%" stopColor="#7a5815" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M19 42 L4 8 Q19 0 34 8 Z"
                    fill="url(#goldPtr)"
                    stroke="#070709"
                    strokeWidth="2.5"
                  />
                  <circle cx="19" cy="11" r="4" fill="#070709" stroke="#f7e08b" strokeWidth="1.5" />
                </svg>
              </div>

              {/* Rotating Wheel SVG */}
              <div
                className="w-full h-full rounded-full shadow-[0_0_50px_rgba(0,0,0,0.9)]"
                style={{
                  transform: `rotate(${wheelRotation}deg)`,
                  transition: 'transform 4.2s cubic-bezier(0.12, 0.85, 0.18, 1)'
                }}
              >
                <svg viewBox="0 0 400 400" className="w-full h-full overflow-visible">
                  <defs>
                    <radialGradient id="wheelBezel" cx="50%" cy="50%" r="50%">
                      <stop offset="88%" stopColor="#1b1309" />
                      <stop offset="95%" stopColor="#c9a227" />
                      <stop offset="100%" stopColor="#6c4d14" />
                    </radialGradient>
                  </defs>

                  {/* Outer luxury bezel */}
                  <circle cx="200" cy="200" r="194" fill="url(#wheelBezel)" stroke="#f7e08b" strokeWidth="2" />
                  <circle cx="200" cy="200" r="181" fill="#070709" stroke="#c9a227" strokeWidth="1.5" />

                  {/* Rim jewel dots */}
                  {Array.from({ length: 24 }).map((_, i) => {
                    const deg = i * 15;
                    const rad = ((deg - 90) * Math.PI) / 180;
                    const dx = 200 + 187.5 * Math.cos(rad);
                    const dy = 200 + 187.5 * Math.sin(rad);
                    return (
                      <circle
                        key={i}
                        cx={dx}
                        cy={dy}
                        r={i % 2 === 0 ? 3 : 2}
                        fill={i % 2 === 0 ? '#f7e08b' : theme.ringColor}
                      />
                    );
                  })}

                  {/* Segments */}
                  {segments.map((seg, idx) => {
                    const startDeg = idx * sliceAngle;
                    const endDeg = (idx + 1) * sliceAngle;
                    const midDeg = (idx + 0.5) * sliceAngle;
                    const startRad = ((startDeg - 90) * Math.PI) / 180;
                    const endRad = ((endDeg - 90) * Math.PI) / 180;
                    const R = 179;
                    const x1 = 200 + R * Math.cos(startRad);
                    const y1 = 200 + R * Math.sin(startRad);
                    const x2 = 200 + R * Math.cos(endRad);
                    const y2 = 200 + R * Math.sin(endRad);
                    const largeArc = sliceAngle > 180 ? 1 : 0;
                    const pathData = `M 200 200 L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
                    const textColor = getContrastTextColor(seg.color);
                    const labelText = String(seg.label || '').slice(0, 16);
                    const fontSize = segments.length > 12 ? 9.5 : segments.length > 8 ? 11.5 : 13;

                    return (
                      <g key={seg.id || idx}>
                        <path
                          d={pathData}
                          fill={seg.color}
                          stroke="#f7e08b"
                          strokeWidth="1.2"
                          strokeOpacity="0.55"
                        />
                        <g transform={`translate(200, 200) rotate(${midDeg})`}>
                          <text
                            x="0"
                            y="-118"
                            transform="rotate(-90, 0, -118)"
                            fill={textColor}
                            fontSize={fontSize}
                            fontWeight="800"
                            fontFamily="'Plus Jakarta Sans', sans-serif"
                            textAnchor="middle"
                            dominantBaseline="central"
                            letterSpacing="0.04em"
                          >
                            {labelText}
                          </text>
                        </g>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Center Medallion Hub ("YAKUZA HOUSE") */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-b from-dark-800 via-dark-950 to-black border-2 border-gold-400 shadow-[0_0_25px_rgba(201,162,39,0.55)] flex flex-col items-center justify-center text-center px-1">
                  <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-gold-400 mb-0.5" />
                  <span className="font-brand font-black text-[9px] sm:text-[10px] leading-tight tracking-widest text-gold-300 uppercase">
                    YAKUZA
                  </span>
                  <span className="font-mono text-[8px] tracking-widest text-ivory-300 uppercase">
                    HOUSE
                  </span>
                </div>
              </div>
            </div>

            {/* Outcome Banner */}
            {lastOutcome && (
              <div className={`w-full p-4 rounded-2xl border text-center space-y-1 animate-fade-in ${
                lastOutcome.type === 'DOUBLE'
                  ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                  : lastOutcome.type === 'FREE_SPIN'
                    ? 'bg-purple-500/15 border-purple-400 text-purple-200'
                    : 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200'
              }`}>
                <p className="text-xs font-mono uppercase tracking-widest opacity-80">Resultado de la tirada</p>
                <p className="font-brand font-extrabold text-xl sm:text-2xl text-white">
                  {lastOutcome.label}
                </p>
                <p className="text-xs font-sans">{lastOutcome.message}</p>
              </div>
            )}
          </div>

          {/* Right: Controls, Accumulated Total & Live Feed */}
          <div className="lg:col-span-5 space-y-4">
            
            {/* Spin Config Card */}
            <div className="p-4 sm:p-5 rounded-2xl bg-dark-950/90 border border-gold-500/30 space-y-4">
              <div>
                <label className="block text-[11px] font-mono text-gold-400 uppercase mb-1">
                  Tu Alias (visible en el directo)
                </label>
                <input
                  type="text"
                  value={alias}
                  onChange={e => setAlias(e.target.value)}
                  placeholder="Ej: Devoto_Kenshi"
                  className="w-full bg-dark-900 border border-gray-700 rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>

              {allowDemoSpin && (
                <div className="flex items-center justify-between p-3 rounded-xl bg-dark-900/90 border border-gray-800">
                  <div>
                    <span className="text-xs font-bold text-white block">Modo de Tirada</span>
                    <span className="text-[10px] font-mono text-gray-400">
                      {isDemo ? 'Demo gratuita (solo prueba)' : 'Directo oficial (acumula tributo)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={() => setIsDemo(d => !d)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-mono font-bold border transition-all ${
                      isDemo
                        ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                        : 'bg-bordeaux-600/60 border-gold-500/50 text-gold-300'
                    }`}
                  >
                    {isDemo ? 'Modo Demo' : 'Tirada Real'}
                  </button>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Primary Spin Button */}
              <div className="space-y-2.5">
                {freeSpinsPending > 0 ? (
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={() => triggerSpin(true)}
                    className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-purple-700 via-fuchsia-600 to-gold-500 text-white font-sans font-extrabold text-xs uppercase tracking-widest flex items-center justify-center gap-2 shadow-xl disabled:opacity-50"
                  >
                    <Zap className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
                    {isSpinning ? 'Girando Ruleta...' : '✨ ¡Usar Free Spin Gratis Ahora!'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={() => triggerSpin(false)}
                    className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-bordeaux-700 via-bordeaux-600 to-gold-600 hover:from-bordeaux-600 hover:to-gold-500 text-white font-sans font-extrabold text-xs uppercase tracking-widest flex items-center justify-center gap-2 shadow-xl border border-gold-400/50 disabled:opacity-50 transition-all"
                  >
                    <RefreshCw className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
                    {isSpinning
                      ? 'Girando en Directo...'
                      : activeMultiplier > 1
                        ? `🎡 Girar Ahora (Bonus ×${activeMultiplier})`
                        : '🎡 Girar Ahora en Directo'}
                  </button>
                )}

                {/* Pay Result / Spin Tribute Button */}
                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={handleProceedToCheckout}
                  className="w-full py-3 px-5 rounded-xl bg-gold-500 hover:bg-gold-400 text-dark-950 font-sans font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 transition-all"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>
                    💳 Pagar Tirada / Tributo Resultante ({payableAmount.toFixed(2)}€)
                  </span>
                </button>
              </div>
            </div>

            {/* Session Spins Summary */}
            {sessionSpins.length > 0 && (
              <div className="p-4 rounded-2xl bg-dark-950/80 border border-gray-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-gold-400 font-bold uppercase flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5" /> Tu Sesión ({sessionSpins.length})
                  </span>
                  <span className="text-emerald-400 font-bold">Total: {accumulatedTotal.toFixed(2)}€</span>
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                  {sessionSpins.map(s => (
                    <div key={s.id} className="flex items-center justify-between text-[11px] font-mono bg-dark-900 px-2.5 py-1.5 rounded-lg border border-gray-800">
                      <span className="text-ivory-200 truncate">{s.label}{s.isDemo ? ' (Demo)' : ''}</span>
                      <span className="text-gold-300 font-bold shrink-0">
                        {s.type === 'AMOUNT' ? `+${Number(s.amount).toFixed(2)}€` : s.type === 'DOUBLE' ? `×${s.multiplier}` : 'FREE SPIN'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Live Spins Feed */}
            <div className="p-4 rounded-2xl bg-dark-950/80 border border-gold-500/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold uppercase text-gold-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-gold-400" />
                  Tiradas en Directo (Global)
                </span>
                <span className="text-[10px] font-mono text-gray-500">Tiempo real</span>
              </div>

              {liveFeed.length === 0 ? (
                <p className="text-[11px] font-mono text-gray-500 italic py-2">
                  Esperando próximas tiradas en directo...
                </p>
              ) : (
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                  {liveFeed.map((ev, i) => (
                    <div key={ev.id || i} className="flex items-center justify-between gap-2 text-[11px] font-mono bg-dark-900/90 px-2.5 py-1.5 rounded-lg border border-gray-800/80">
                      <div className="min-w-0 truncate">
                        <span className="text-gold-300 font-bold">{ev.alias || 'Devoto'}</span>
                        <span className="text-gray-500 mx-1">·</span>
                        <span className="text-gray-300">{ev.rouletteName || ev.itemName || 'Ruleta'}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-bordeaux-800/70 border border-gold-500/30 text-gold-200 font-bold shrink-0">
                        {ev.segmentLabel || ev.label || `${ev.amount || 0}€`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
