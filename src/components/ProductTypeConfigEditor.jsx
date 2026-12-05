import React from 'react';
import { Plus, Trash2, Eye, EyeOff, Sliders, ArrowUp, ArrowDown, Sparkles } from 'lucide-react';
import { ROULETTE_THEMES } from './FindreamlandRouletteModal';

const PRODUCT_TYPES = [
  { id: 'PHYSICAL', label: 'Producto Físico (variantes, cantidad, envío)' },
  { id: 'CUSTOM_VIDEO', label: 'Vídeo Personalizado (precio/min + duración mínima)' },
  { id: 'CUSTOM_AUDIO', label: 'Audio Personalizado (precio/min + duración mínima)' },
  { id: 'LIBRARY_VIDEO', label: 'Biblioteca · Vídeo ya disponible (digital)' },
  { id: 'LIBRARY_AUDIO', label: 'Biblioteca · Audio ya disponible (digital)' },
  { id: 'SUBSCRIPTION', label: 'Suscripción Telegram / Instagram / SockSub' },
  { id: 'BILL', label: 'Factura / Adopt a Bill (financiación 1 / 3 / 6 / 12 meses)' },
  { id: 'AUDIENCE', label: 'Audiencia Privada (cita digital)' },
  { id: 'TRIBUTE', label: 'Tributo / Regalo Directo' },
  { id: 'ROULETTE', label: 'Ruleta FinDreamland (segmentos, juego en vivo y packs)' }
];

export function parsePurchaseConfig(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try { return JSON.parse(raw); } catch { return {}; }
}

export function ProductTypeConfigEditor({ productType = 'PHYSICAL', purchaseConfig = {}, basePrice = 50, onChangeType, onChangeConfig }) {
  const cfg = parsePurchaseConfig(purchaseConfig);

  const updateCfg = (patch) => {
    onChangeConfig({ ...cfg, ...patch });
  };

  // ==================== VARIANTES (PRODUCTO FÍSICO) ====================
  const variants = Array.isArray(cfg.variants) ? cfg.variants : [];
  const addVariant = () => {
    const next = [
      ...variants,
      { id: `var-${Date.now()}-${Math.floor(Math.random() * 1000)}`, group: 'Variedad', label: 'Nueva opción', price: Number(basePrice) || 50, available: true }
    ];
    updateCfg({ variants: next });
  };
  const updateVariant = (idx, patch) => {
    const next = variants.map((v, i) => (i === idx ? { ...v, ...patch } : v));
    updateCfg({ variants: next });
  };
  const removeVariant = (idx) => {
    updateCfg({ variants: variants.filter((_, i) => i !== idx) });
  };
  const moveVariant = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= variants.length) return;
    const next = [...variants];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    updateCfg({ variants: next });
  };

  const applyVariantTemplate = (templateKey) => {
    const now = Date.now();
    const base = Number(basePrice) || 30;
    let templateVars = [];
    let extraPatch = {};

    if (templateKey === 'drinks') {
      templateVars = [
        { id: `var-${now}-1`, group: 'Bebida', label: 'Café / Matcha (Invitación)', price: 12, available: true },
        { id: `var-${now}-2`, group: 'Bebida', label: 'Cóctel / Copa VIP', price: 25, available: true },
        { id: `var-${now}-3`, group: 'Bebida', label: 'Botella Champagne / Vino', price: 65, available: true }
      ];
      extraPatch = { requiresShipping: false, allowVinted: false, useCustomOptionsOnly: true };
    } else if (templateKey === 'formats') {
      templateVars = [
        { id: `var-${now}-1`, group: 'Formato', label: 'Formato Estándar (1 ud.)', price: base, available: true },
        { id: `var-${now}-2`, group: 'Tamaño', label: 'Formato XL / Doble', price: Math.round(base * 1.6), available: true },
        { id: `var-${now}-3`, group: 'Cantidad', label: 'Pack x3 Unidades', price: Math.round(base * 2.5), available: true }
      ];
      extraPatch = { useCustomOptionsOnly: true };
    } else if (templateKey === 'monthly_food') {
      templateVars = [
        { id: `var-${now}-1`, group: 'Comida', label: '1 Almuerzo / Cena', price: 35, available: true },
        { id: `var-${now}-2`, group: 'Comida', label: 'Pack Semanal (5 días)', price: 150, available: true },
        { id: `var-${now}-3`, group: 'Comida', label: 'Mensualidad Comida Completa', price: 500, available: true }
      ];
      extraPatch = { requiresShipping: false, allowVinted: false, useCustomOptionsOnly: true };
    }

    updateCfg({
      ...extraPatch,
      variants: [...variants, ...templateVars]
    });
  };

  // ==================== MESES / PRECIOS POR DURACIÓN ====================
  const defaultAllowedMonths = productType === 'BILL' ? [1, 3, 6, 12] : [1];
  const currentAllowedMonths = Array.isArray(cfg.allowedMonths) && cfg.allowedMonths.length > 0
    ? cfg.allowedMonths.map(Number)
    : defaultAllowedMonths;

  const toggleAllowedMonth = (m) => {
    const exists = currentAllowedMonths.includes(m);
    const next = exists ? currentAllowedMonths.filter(x => x !== m) : [...currentAllowedMonths, m].sort((a, b) => a - b);
    updateCfg({ allowedMonths: next.length > 0 ? next : [1] });
  };

  const monthPrices = (cfg.monthPrices && typeof cfg.monthPrices === 'object') ? cfg.monthPrices : {};
  const updateMonthPrice = (m, rawVal) => {
    const nextMap = { ...monthPrices };
    if (rawVal === '' || rawVal === null || rawVal === undefined) {
      delete nextMap[String(m)];
    } else {
      const num = parseFloat(rawVal);
      if (Number.isFinite(num) && num >= 0) nextMap[String(m)] = num;
    }
    updateCfg({ monthPrices: nextMap });
  };

  // ==================== RULETA (ROULETTE) ====================
  const rouletteSegments = Array.isArray(cfg.segments) ? cfg.segments : [];
  const spinPacks = Array.isArray(cfg.spinPacks) ? cfg.spinPacks : [];

  const addSegment = () => {
    const theme = ROULETTE_THEMES[cfg.theme || 'soft'] || ROULETTE_THEMES.soft;
    const nextColor = theme.palette[rouletteSegments.length % theme.palette.length];
    updateCfg({
      segments: [
        ...rouletteSegments,
        {
          id: `seg-${Date.now()}`,
          label: '10€',
          type: 'AMOUNT',
          amount: 10,
          multiplier: 1,
          weight: 10,
          color: nextColor
        }
      ]
    });
  };
  const updateSegment = (idx, patch) => {
    const next = rouletteSegments.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    updateCfg({ segments: next });
  };
  const removeSegment = (idx) => {
    updateCfg({ segments: rouletteSegments.filter((_, i) => i !== idx) });
  };
  const loadThemeSegments = (themeKey) => {
    const theme = ROULETTE_THEMES[themeKey] || ROULETTE_THEMES.soft;
    updateCfg({
      theme: themeKey,
      segments: theme.fallbackSegments.map((s, idx) => ({ ...s, id: `seg-${themeKey}-${Date.now()}-${idx}` }))
    });
  };

  const addSpinPack = () => {
    const price = Number(cfg.spinPrice ?? basePrice ?? 5);
    updateCfg({
      spinPacks: [
        ...spinPacks,
        { id: `pack-${Date.now()}`, label: 'Pack 3 Tiradas', spins: 3, price: Math.round(price * 3 * 0.9 * 100) / 100 }
      ]
    });
  };
  const updateSpinPack = (idx, patch) => {
    const next = spinPacks.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    updateCfg({ spinPacks: next });
  };
  const removeSpinPack = (idx) => {
    updateCfg({ spinPacks: spinPacks.filter((_, i) => i !== idx) });
  };

  return (
    <div className="p-4 rounded-xl bg-dark-950 border border-gold-500/30 space-y-4">
      <div className="flex items-center gap-2 text-xs font-mono font-bold text-gold-300 uppercase">
        <Sliders className="w-4 h-4 text-gold-400" />
        Tipo de Producto y Opciones de Compra
      </div>

      <div>
        <label className="block text-xs font-mono text-gray-300 mb-1">Tipo de Producto</label>
        <select
          value={productType || 'PHYSICAL'}
          onChange={(e) => onChangeType(e.target.value)}
          className="w-full bg-dark-900 border border-gold-500/40 rounded-lg px-3 py-2 text-xs text-white"
        >
          {PRODUCT_TYPES.map(t => (
            <option key={t.id} value={t.id}>{t.label}</option>
          ))}
        </select>
      </div>

      {/* CONFIGURACIÓN PRODUCTO FÍSICO */}
      {productType === 'PHYSICAL' && (
        <div className="space-y-3 pt-2 border-t border-gray-800 text-xs font-mono">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex items-center gap-2 p-2.5 rounded-lg bg-dark-900 border border-gray-800 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.allowQuantity !== false}
                onChange={e => updateCfg({ allowQuantity: e.target.checked })}
              />
              <span className="text-gray-200">Permitir elegir cantidad</span>
            </label>
            <div>
              <label className="block text-gray-400 mb-1 text-[11px]">Cantidad máxima</label>
              <input
                type="number"
                min="1"
                max="50"
                value={cfg.maxQuantity ?? 10}
                onChange={e => updateCfg({ maxQuantity: parseInt(e.target.value, 10) || 10 })}
                className="w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-white"
              />
            </div>
          </div>

          {/* Toggles de opciones personalizadas, envío y Vinted */}
          <div className="grid grid-cols-1 gap-2">
            <label className="flex items-center gap-2 p-2.5 rounded-lg bg-dark-900 border border-gold-500/20 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(cfg.useCustomOptionsOnly)}
                onChange={e => updateCfg({ useCustomOptionsOnly: e.target.checked })}
              />
              <span className="text-gold-200">
                Usar solo opciones personalizadas — ocultar Básica / Extras / Pack completo
              </span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="flex items-center gap-2 p-2.5 rounded-lg bg-dark-900 border border-gray-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.requiresShipping !== false}
                  onChange={e => updateCfg({ requiresShipping: e.target.checked })}
                />
                <span className="text-gray-200">Requiere envío físico (desmarcar para Bebidas/Digital)</span>
              </label>
              <label className="flex items-center gap-2 p-2.5 rounded-lg bg-dark-900 border border-gray-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.allowVinted !== false}
                  onChange={e => updateCfg({ allowVinted: e.target.checked })}
                />
                <span className="text-gray-200">Permitir gestión por Vinted</span>
              </label>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-gold-300 font-bold text-[11px] uppercase">
                Tamaños / Capacidades / Variedades / Cantidades
              </span>
              <button
                type="button"
                onClick={addVariant}
                className="py-1.5 px-3 rounded bg-gold-500/20 border border-gold-500/50 text-gold-300 hover:bg-gold-500 hover:text-dark-950 font-bold flex items-center justify-center gap-1 text-[11px]"
              >
                <Plus className="w-3 h-3" /> Añadir Opción
              </button>
            </div>

            {/* Botones rápidos de plantillas */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyVariantTemplate('drinks')}
                className="py-1 px-2.5 rounded-md bg-dark-900 border border-gold-500/30 hover:border-gold-400 text-[10px] text-gold-300 flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" /> + Plantilla Bebidas
              </button>
              <button
                type="button"
                onClick={() => applyVariantTemplate('formats')}
                className="py-1 px-2.5 rounded-md bg-dark-900 border border-gold-500/30 hover:border-gold-400 text-[10px] text-gold-300 flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" /> + Plantilla Formatos/Cantidades
              </button>
              <button
                type="button"
                onClick={() => applyVariantTemplate('monthly_food')}
                className="py-1 px-2.5 rounded-md bg-dark-900 border border-gold-500/30 hover:border-gold-400 text-[10px] text-gold-300 flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" /> + Plantilla Comida Mensual
              </button>
            </div>

            {variants.length === 0 ? (
              <p className="text-[11px] text-gray-500 italic">
                Sin variantes específicas (se usará el precio inicial{cfg.useCustomOptionsOnly ? '' : ' y las modalidades estándar'}).
              </p>
            ) : (
              <div className="space-y-2">
                {variants.map((v, idx) => (
                  <div key={v.id || idx} className="flex flex-col sm:grid sm:grid-cols-12 gap-2 sm:items-center bg-dark-900 p-2.5 rounded-lg border border-gray-800">
                    <select
                      value={v.group || 'Variedad'}
                      onChange={e => updateVariant(idx, { group: e.target.value })}
                      className="sm:col-span-3 bg-dark-950 border border-gray-700 rounded px-2 py-1.5 text-[11px] text-white"
                    >
                      <option value="Variedad">Variedad</option>
                      <option value="Tamaño">Tamaño</option>
                      <option value="Capacidad">Capacidad</option>
                      <option value="Cantidad">Cantidad</option>
                      <option value="Formato">Formato</option>
                      <option value="Bebida">Bebida</option>
                      <option value="Comida">Comida</option>
                    </select>
                    <input
                      type="text"
                      value={v.label}
                      onChange={e => updateVariant(idx, { label: e.target.value })}
                      placeholder="Nombre opción"
                      className="sm:col-span-4 bg-dark-950 border border-gray-700 rounded px-2 py-1.5 text-[11px] text-white"
                    />
                    <div className="flex items-center gap-2 sm:col-span-5">
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={v.price}
                        onChange={e => updateVariant(idx, { price: parseFloat(e.target.value) || 0 })}
                        placeholder="€"
                        className="w-20 sm:flex-1 bg-dark-950 border border-gray-700 rounded px-2 py-1.5 text-[11px] text-gold-300 font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => updateVariant(idx, { available: v.available === false })}
                        className={`py-1.5 px-2 rounded text-[10px] font-bold flex items-center justify-center gap-1 shrink-0 ${
                          v.available !== false ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                        }`}
                        title="Activar / Desactivar disponibilidad"
                      >
                        {v.available !== false ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        {v.available !== false ? 'Disp.' : 'Agot.'}
                      </button>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveVariant(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 text-gray-500 hover:text-gold-300 disabled:opacity-30"
                          title="Subir"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveVariant(idx, 1)}
                          disabled={idx === variants.length - 1}
                          className="p-1 text-gray-500 hover:text-gold-300 disabled:opacity-30"
                          title="Bajar"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeVariant(idx)}
                          className="p-1 text-gray-500 hover:text-red-400"
                          title="Eliminar opción"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CONFIGURACIÓN VÍDEO / AUDIO PERSONALIZADO */}
      {(productType === 'CUSTOM_VIDEO' || productType === 'CUSTOM_AUDIO') && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-gray-800 text-xs font-mono">
          <div>
            <label className="block text-gray-400 mb-1">Precio por minuto (€/min)</label>
            <input
              type="number"
              step="0.5"
              min="1"
              value={cfg.pricePerMinute ?? basePrice ?? 20}
              onChange={e => updateCfg({ pricePerMinute: parseFloat(e.target.value) || 0 })}
              className="w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-gold-300 font-bold"
            />
          </div>
          <div>
            <label className="block text-gray-400 mb-1">Duración mínima (min)</label>
            <input
              type="number"
              min="1"
              value={cfg.minMinutes ?? 1}
              onChange={e => updateCfg({ minMinutes: Math.max(1, parseInt(e.target.value, 10) || 1) })}
              className="w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-white"
            />
          </div>
          <div>
            <label className="block text-gray-400 mb-1">Duración máxima (min)</label>
            <input
              type="number"
              min="1"
              value={cfg.maxMinutes ?? 30}
              onChange={e => updateCfg({ maxMinutes: Math.max(1, parseInt(e.target.value, 10) || 30) })}
              className="w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-white"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-gray-400 mb-1">Nota informativa de tarifa (opcional)</label>
            <input
              type="text"
              value={cfg.durationNote || ''}
              onChange={e => updateCfg({ durationNote: e.target.value })}
              placeholder="Ej: 3 min mínimo · precio variable según la propuesta"
              className="w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-white"
            />
          </div>
        </div>
      )}

      {/* CONFIGURACIÓN FACTURA (BILL) */}
      {productType === 'BILL' && (
        <div className="space-y-3 pt-2 border-t border-gray-800 text-xs font-mono">
          <div>
            <label className="block text-gray-400 mb-1">Importe mensual base de la factura (€/mes)</label>
            <input
              type="number"
              step="0.5"
              min="1"
              value={cfg.monthlyAmount ?? basePrice ?? 30}
              onChange={e => updateCfg({ monthlyAmount: parseFloat(e.target.value) || 0 })}
              className="w-full bg-dark-900 border border-gray-700 rounded px-3 py-2 text-gold-300 font-bold"
            />
          </div>
          <div>
            <span className="block text-gray-400 mb-1.5">Plazos de financiación habilitados:</span>
            <div className="flex flex-wrap gap-2">
              {[1, 3, 6, 12].map(m => {
                const active = currentAllowedMonths.includes(m);
                const overrideVal = monthPrices[String(m)];
                const displayTotal = overrideVal > 0 ? Number(overrideVal) : ((cfg.monthlyAmount ?? basePrice ?? 0) * m);
                return (
                  <button
                    type="button"
                    key={m}
                    onClick={() => toggleAllowedMonth(m)}
                    className={`px-3 py-1.5 rounded-lg border font-bold ${
                      active ? 'bg-gold-500 text-dark-950 border-gold-400' : 'bg-dark-900 text-gray-400 border-gray-700'
                    }`}
                  >
                    {m} {m === 1 ? 'mes' : 'meses'} ({Number(displayTotal).toFixed(0)}€)
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            {[1, 3, 6, 12].filter(m => currentAllowedMonths.includes(m)).map(m => (
              <div key={m}>
                <label className="block text-[10px] text-gray-400 mb-1">
                  Precio {m} {m === 1 ? 'mes' : 'meses'} (€ opc.)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={monthPrices[String(m)] ?? ''}
                  onChange={e => updateMonthPrice(m, e.target.value)}
                  placeholder={`${((cfg.monthlyAmount ?? basePrice ?? 0) * m).toFixed(0)}€`}
                  className="w-full bg-dark-900 border border-gray-700 rounded px-2 py-1 text-[11px] text-gold-300"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CONFIGURACIÓN SUSCRIPCIÓN */}
      {productType === 'SUBSCRIPTION' && (
        <div className="space-y-3 pt-2 border-t border-gray-800 text-xs font-mono">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-gray-400 mb-1">Plataforma / Modalidad</label>
              <select
                value={cfg.platform || 'TELEGRAM'}
                onChange={e => {
                  const nextPlat = e.target.value;
                  updateCfg({
                    platform: nextPlat,
                    ...(nextPlat === 'SOCKSUB' && cfg.requiresShipping === undefined ? { requiresShipping: true } : {})
                  });
                }}
                className="w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-white"
              >
                <option value="TELEGRAM">Telegram</option>
                <option value="INSTAGRAM">Instagram</option>
                <option value="SOCKSUB">SockSub (Suscripción Física Mensual)</option>
                <option value="OTHER">Otra Plataforma</option>
              </select>
            </div>
            <div>
              <label className="block text-gray-400 mb-1">Precio mensual base (€/mes)</label>
              <input
                type="number"
                step="0.5"
                min="1"
                value={cfg.monthlyPrice ?? basePrice ?? 30}
                onChange={e => updateCfg({ monthlyPrice: parseFloat(e.target.value) || 0 })}
                className="w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-gold-300 font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="flex items-center gap-2 p-2.5 rounded-lg bg-dark-900 border border-gray-800 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(cfg.requiresShipping)}
                onChange={e => updateCfg({ requiresShipping: e.target.checked })}
              />
              <span className="text-gray-200">Requiere envío físico y dirección (ej. SockSub)</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-lg bg-dark-900 border border-gray-800 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.allowVinted !== false}
                onChange={e => updateCfg({ allowVinted: e.target.checked })}
              />
              <span className="text-gray-200">Permitir gestión por Vinted</span>
            </label>
          </div>

          <div>
            <span className="block text-gray-400 mb-1.5">Duraciones disponibles:</span>
            <div className="flex flex-wrap gap-2">
              {[1, 3, 6, 12].map(m => {
                const active = currentAllowedMonths.includes(m);
                return (
                  <button
                    type="button"
                    key={m}
                    onClick={() => toggleAllowedMonth(m)}
                    className={`px-3 py-1.5 rounded-lg border font-bold ${
                      active ? 'bg-gold-500 text-dark-950 border-gold-400' : 'bg-dark-900 text-gray-400 border-gray-700'
                    }`}
                  >
                    {m} {m === 1 ? 'mes' : 'meses'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Precios personalizados por duración */}
          <div className="p-3 rounded-lg bg-dark-900/70 border border-gray-800 space-y-2">
            <span className="block text-[11px] text-gold-300 font-bold">
              Precios específicos por duración (opcional, ej. 1m: 33€, 3m: 90€, 6m: 170€, 12m: 320€):
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[1, 3, 6, 12].filter(m => currentAllowedMonths.includes(m)).map(m => (
                <div key={m}>
                  <label className="block text-[10px] text-gray-400 mb-1">{m} {m === 1 ? 'mes' : 'meses'} (€)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={monthPrices[String(m)] ?? ''}
                    onChange={e => updateMonthPrice(m, e.target.value)}
                    placeholder={`${((cfg.monthlyPrice ?? basePrice ?? 0) * m).toFixed(0)}€`}
                    className="w-full bg-dark-950 border border-gray-700 rounded px-2 py-1.5 text-xs text-gold-300 font-bold"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CONFIGURACIÓN RULETA FINDREAMLAND */}
      {productType === 'ROULETTE' && (
        <div className="space-y-4 pt-2 border-t border-gray-800 text-xs font-mono">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-gray-400 mb-1">Precio por tirada (€)</label>
              <input
                type="number"
                step="0.5"
                min="1"
                value={cfg.spinPrice ?? basePrice ?? 5}
                onChange={e => updateCfg({ spinPrice: parseFloat(e.target.value) || 0 })}
                className="w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-gold-300 font-bold"
              />
            </div>
            <div>
              <label className="block text-gray-400 mb-1">Tema Visual</label>
              <select
                value={cfg.theme || 'soft'}
                onChange={e => updateCfg({ theme: e.target.value })}
                className="w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-white"
              >
                <option value="soft">Soft Drain (Rosa / Carmesí / Oro)</option>
                <option value="medium">Medium Drain (Azul Real / Plata / Oro)</option>
                <option value="big">Big Drain (Carmesí / Negro / Oro)</option>
              </select>
            </div>
            <label className="flex items-center gap-2 p-2.5 rounded-lg bg-dark-900 border border-gray-800 cursor-pointer self-end">
              <input
                type="checkbox"
                checked={cfg.allowDemoSpin !== false}
                onChange={e => updateCfg({ allowDemoSpin: e.target.checked })}
              />
              <span className="text-gray-200">Permitir tirada Demo</span>
            </label>
          </div>

          {/* Segmentos de la Ruleta */}
          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-gold-300 font-bold text-[11px] uppercase">
                Segmentos de la Ruleta ({rouletteSegments.length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => loadThemeSegments(cfg.theme || 'soft')}
                  className="py-1 px-2.5 rounded bg-dark-900 border border-gray-700 hover:border-gold-400 text-[10px] text-gray-300"
                >
                  Cargar Base del Tema
                </button>
                <button
                  type="button"
                  onClick={addSegment}
                  className="py-1 px-2.5 rounded bg-gold-500/20 border border-gold-500/50 text-gold-300 hover:bg-gold-500 hover:text-dark-950 font-bold flex items-center gap-1 text-[10px]"
                >
                  <Plus className="w-3 h-3" /> Añadir Segmento
                </button>
              </div>
            </div>

            {rouletteSegments.length === 0 ? (
              <p className="text-[11px] text-gray-500 italic">
                Sin segmentos personalizados (se usarán los segmentos predefinidos del tema {cfg.theme || 'soft'}).
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
                {rouletteSegments.map((seg, idx) => (
                  <div key={seg.id || idx} className="flex flex-col sm:grid sm:grid-cols-12 gap-2 sm:items-center bg-dark-900 p-2 rounded-lg border border-gray-800">
                    <input
                      type="text"
                      value={seg.label}
                      onChange={e => updateSegment(idx, { label: e.target.value })}
                      placeholder="Etiqueta"
                      className="sm:col-span-3 bg-dark-950 border border-gray-700 rounded px-2 py-1 text-[11px] text-white"
                    />
                    <select
                      value={seg.type || 'AMOUNT'}
                      onChange={e => updateSegment(idx, { type: e.target.value })}
                      className="sm:col-span-3 bg-dark-950 border border-gray-700 rounded px-2 py-1 text-[11px] text-white"
                    >
                      <option value="AMOUNT">Importe (€)</option>
                      <option value="FREE_SPIN">Free Spin</option>
                      <option value="DOUBLE">Double It (×N)</option>
                    </select>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={seg.type === 'DOUBLE' ? (seg.multiplier ?? 2) : (seg.amount ?? 0)}
                      onChange={e => {
                        const val = parseFloat(e.target.value) || 0;
                        if (seg.type === 'DOUBLE') updateSegment(idx, { multiplier: val });
                        else updateSegment(idx, { amount: val });
                      }}
                      title={seg.type === 'DOUBLE' ? 'Multiplicador' : 'Importe (€)'}
                      className="sm:col-span-2 bg-dark-950 border border-gray-700 rounded px-2 py-1 text-[11px] text-gold-300 font-bold"
                    />
                    <input
                      type="number"
                      min="1"
                      value={seg.weight ?? 10}
                      onChange={e => updateSegment(idx, { weight: parseInt(e.target.value, 10) || 1 })}
                      title="Peso / Probabilidad"
                      placeholder="Peso"
                      className="sm:col-span-2 bg-dark-950 border border-gray-700 rounded px-2 py-1 text-[11px] text-gray-300"
                    />
                    <div className="flex items-center justify-between sm:justify-end gap-2 sm:col-span-2">
                      <input
                        type="color"
                        value={seg.color || '#9c2b3e'}
                        onChange={e => updateSegment(idx, { color: e.target.value })}
                        className="w-8 h-7 rounded cursor-pointer border border-gray-700 bg-transparent p-0"
                        title="Color del segmento"
                      />
                      <button
                        type="button"
                        onClick={() => removeSegment(idx)}
                        className="p-1 text-gray-500 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Packs de tiradas */}
          <div className="space-y-2 pt-2 border-t border-gray-800/70">
            <div className="flex items-center justify-between gap-2">
              <span className="text-gold-300 font-bold text-[11px] uppercase">
                Packs de Tiradas ({spinPacks.length})
              </span>
              <button
                type="button"
                onClick={addSpinPack}
                className="py-1 px-2.5 rounded bg-gold-500/20 border border-gold-500/50 text-gold-300 hover:bg-gold-500 hover:text-dark-950 font-bold flex items-center gap-1 text-[10px]"
              >
                <Plus className="w-3 h-3" /> Añadir Pack
              </button>
            </div>
            {spinPacks.map((pack, idx) => (
              <div key={pack.id || idx} className="flex flex-col sm:grid sm:grid-cols-12 gap-2 sm:items-center bg-dark-900 p-2 rounded-lg border border-gray-800">
                <input
                  type="text"
                  value={pack.label}
                  onChange={e => updateSpinPack(idx, { label: e.target.value })}
                  placeholder="Ej: Pack 5 Tiradas"
                  className="sm:col-span-6 bg-dark-950 border border-gray-700 rounded px-2 py-1 text-[11px] text-white"
                />
                <input
                  type="number"
                  min="1"
                  value={pack.spins}
                  onChange={e => updateSpinPack(idx, { spins: parseInt(e.target.value, 10) || 1 })}
                  placeholder="Tiradas"
                  className="sm:col-span-2 bg-dark-950 border border-gray-700 rounded px-2 py-1 text-[11px] text-white"
                />
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  value={pack.price}
                  onChange={e => updateSpinPack(idx, { price: parseFloat(e.target.value) || 0 })}
                  placeholder="€"
                  className="sm:col-span-3 bg-dark-950 border border-gray-700 rounded px-2 py-1 text-[11px] text-gold-300 font-bold"
                />
                <button
                  type="button"
                  onClick={() => removeSpinPack(idx)}
                  className="sm:col-span-1 text-gray-500 hover:text-red-400 flex justify-end sm:justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CONFIGURACIÓN BIBLIOTECA / AUDIENCIA / TRIBUTO */}
      {['LIBRARY_VIDEO', 'LIBRARY_AUDIO', 'AUDIENCE', 'TRIBUTE'].includes(productType) && (
        <div className="space-y-2.5 pt-2 border-t border-gray-800 text-xs font-mono">
          <div>
            <label className="block text-gray-400 mb-1">Nota de entrega digital / instrucciones</label>
            <input
              type="text"
              value={cfg.deliveryNote || ''}
              onChange={e => updateCfg({ deliveryNote: e.target.value })}
              placeholder="Ej: Entrega digital directa tras confirmar el pago"
              className="w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-white"
            />
          </div>
          {productType === 'TRIBUTE' && (
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(cfg.allowCustomAmount)}
                onChange={e => updateCfg({ allowCustomAmount: e.target.checked })}
              />
              <span className="text-gray-200">Permitir que el usuario elija un importe libre</span>
            </label>
          )}
        </div>
      )}
    </div>
  );
}
