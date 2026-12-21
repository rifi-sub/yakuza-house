import React, { useState, useEffect } from 'react';
import { Truck, Plus, Edit, Trash2, Eye, EyeOff, RefreshCw, X, Calculator } from 'lucide-react';
import { API_BASE } from '../config';

const ZONES = [
  { id: 'ES_PENINSULA', label: 'España (Península)' },
  { id: 'ES_BALEARES', label: 'Islas Baleares' },
  { id: 'ES_CANARIAS', label: 'Canarias, Ceuta y Melilla' },
  { id: 'EU', label: 'Unión Europea / Europa' },
  { id: 'INTERNATIONAL', label: 'Internacional (Resto del mundo)' },
  { id: 'ALL', label: 'Todas las zonas' }
];

const ZONE_LABEL = Object.fromEntries(ZONES.map((z) => [z.id, z.label]));

const COUNTRIES = [
  { code: 'ES', label: 'España' },
  { code: 'PT', label: 'Portugal' },
  { code: 'FR', label: 'Francia' },
  { code: 'DE', label: 'Alemania' },
  { code: 'IT', label: 'Italia' },
  { code: 'GB', label: 'Reino Unido' },
  { code: 'US', label: 'Estados Unidos' },
  { code: 'MX', label: 'México' }
];

const DEFAULT_FORM = {
  name: '',
  description: '',
  zone: 'ES_PENINSULA',
  basePrice: 6,
  includedWeightGrams: 1000,
  extraPricePerKg: 2,
  volumetricDivisor: 5000,
  oversizeThresholdCm: 60,
  oversizeSurcharge: 3,
  freeShippingThreshold: '',
  estimatedTime: '3-5 días laborables',
  isVinted: false,
  active: true,
  order: 0
};

export function ShippingMethodsAdmin({ token }) {
  const [rates, setRates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(DEFAULT_FORM);

  // Simulador rápido
  const [sim, setSim] = useState({
    country: 'ES',
    postalCode: '28001',
    weightGrams: 500,
    lengthCm: 30,
    widthCm: 20,
    heightCm: 8,
    subtotal: 45
  });
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);

  const fetchRates = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/store/admin/shipping-rates`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (Array.isArray(data)) setRates(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRates();
  }, []);

  const runSimulator = async (e) => {
    e.preventDefault();
    setSimLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/store/shipping/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination: { country: sim.country, postalCode: sim.postalCode },
          subtotal: Number(sim.subtotal) || 0,
          items: [{
            quantity: 1,
            requiresShipping: true,
            weightGrams: Number(sim.weightGrams) || 300,
            lengthCm: Number(sim.lengthCm) || 0,
            widthCm: Number(sim.widthCm) || 0,
            heightCm: Number(sim.heightCm) || 0
          }]
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error calculando');
      setSimResult(data);
    } catch (err) {
      alert(err.message);
    } finally {
      setSimLoading(false);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...DEFAULT_FORM, order: rates.length + 1 });
    setShowModal(true);
  };

  const openEdit = (r) => {
    setEditingId(r.id);
    setForm({
      name: r.name || '',
      description: r.description || '',
      zone: r.zone || 'ES_PENINSULA',
      basePrice: r.basePrice ?? 0,
      includedWeightGrams: r.includedWeightGrams ?? 1000,
      extraPricePerKg: r.extraPricePerKg ?? 0,
      volumetricDivisor: r.volumetricDivisor ?? 5000,
      oversizeThresholdCm: r.oversizeThresholdCm ?? 60,
      oversizeSurcharge: r.oversizeSurcharge ?? 0,
      freeShippingThreshold: r.freeShippingThreshold ?? '',
      estimatedTime: r.estimatedTime || '',
      isVinted: Boolean(r.isVinted),
      active: r.active !== false,
      order: r.order || 0
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingId
        ? `${API_BASE}/api/store/admin/shipping-rates/${editingId}`
        : `${API_BASE}/api/store/admin/shipping-rates`;
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(form)
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Error guardando tarifa de envío');
      }
      setShowModal(false);
      fetchRates();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (r) => {
    await fetch(`${API_BASE}/api/store/admin/shipping-rates/${r.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ active: !r.active })
    });
    fetchRates();
  };

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar esta tarifa de envío?')) return;
    await fetch(`${API_BASE}/api/store/admin/shipping-rates/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    fetchRates();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-dark-950/80 p-5 rounded-xl border border-gold-500/30">
        <div>
          <h3 className="font-brand font-bold text-lg text-white flex items-center gap-2">
            <Truck className="w-5 h-5 text-gold-400" />
            Tarifas Automáticas de Envío (Zona, Peso y Dimensiones)
          </h3>
          <p className="text-xs text-gray-400 mt-0.5">
            Configura las tarifas por zona geográfica, recargos por peso/tamaño y umbrales de envío gratis. El checkout las aplica automáticamente.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={openCreate} className="py-2 px-4 rounded-lg bg-gold-500 hover:bg-gold-400 text-dark-950 font-sans font-bold text-xs uppercase flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Nueva Tarifa
          </button>
          <button onClick={fetchRates} className="p-2 rounded-lg bg-dark-900 border border-gray-700 text-gray-300 hover:text-white">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Simulador de Tarifas */}
      <form onSubmit={runSimulator} className="bg-dark-950/80 p-4 rounded-xl border border-gray-800 space-y-3 text-xs font-mono">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-gold-300 font-bold flex items-center gap-1.5 uppercase">
            <Calculator className="w-4 h-4 text-gold-400" />
            Simulador de Cálculo Automático
          </span>
          <button type="submit" disabled={simLoading} className="py-1.5 px-3 rounded-lg bg-gold-500/20 border border-gold-500/40 text-gold-300 hover:bg-gold-500 hover:text-dark-950 font-bold">
            {simLoading ? 'Calculando...' : 'Probar Cálculo'}
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          <label className="text-gray-400">
            País
            <select value={sim.country} onChange={e => setSim({ ...sim, country: e.target.value })} className="mt-1 w-full bg-dark-900 border border-gray-700 rounded px-2 py-1.5 text-white">
              {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select>
          </label>
          <label className="text-gray-400">
            C. Postal
            <input value={sim.postalCode} onChange={e => setSim({ ...sim, postalCode: e.target.value })} placeholder="28001" className="mt-1 w-full bg-dark-900 border border-gray-700 rounded px-2 py-1.5 text-white" />
          </label>
          <label className="text-gray-400">
            Peso (g)
            <input type="number" min="0" value={sim.weightGrams} onChange={e => setSim({ ...sim, weightGrams: Number(e.target.value) || 0 })} className="mt-1 w-full bg-dark-900 border border-gray-700 rounded px-2 py-1.5 text-white" />
          </label>
          <label className="text-gray-400">
            Largo (cm)
            <input type="number" min="0" value={sim.lengthCm} onChange={e => setSim({ ...sim, lengthCm: Number(e.target.value) || 0 })} className="mt-1 w-full bg-dark-900 border border-gray-700 rounded px-2 py-1.5 text-white" />
          </label>
          <label className="text-gray-400">
            Ancho (cm)
            <input type="number" min="0" value={sim.widthCm} onChange={e => setSim({ ...sim, widthCm: Number(e.target.value) || 0 })} className="mt-1 w-full bg-dark-900 border border-gray-700 rounded px-2 py-1.5 text-white" />
          </label>
          <label className="text-gray-400">
            Alto (cm)
            <input type="number" min="0" value={sim.heightCm} onChange={e => setSim({ ...sim, heightCm: Number(e.target.value) || 0 })} className="mt-1 w-full bg-dark-900 border border-gray-700 rounded px-2 py-1.5 text-white" />
          </label>
          <label className="text-gray-400">
            Subtotal (€)
            <input type="number" min="0" step="0.5" value={sim.subtotal} onChange={e => setSim({ ...sim, subtotal: Number(e.target.value) || 0 })} className="mt-1 w-full bg-dark-900 border border-gray-700 rounded px-2 py-1.5 text-white" />
          </label>
        </div>

        {simResult && (
          <div className="p-3 rounded-lg bg-dark-900 border border-gold-500/25 space-y-2">
            <div className="text-gray-300">
              Zona: <strong className="text-gold-300">{simResult.zoneLabel}</strong> · Peso facturable: <strong className="text-white">{((simResult.metrics?.billableWeightGrams || 0) / 1000).toFixed(2)} kg</strong> · Lado máx.: <strong className="text-white">{simResult.metrics?.maxDimensionCm || 0} cm</strong>
            </div>
            <div className="flex flex-wrap gap-2">
              {(simResult.options || []).map(opt => (
                <span key={opt.id} className="px-2.5 py-1 rounded bg-dark-950 border border-gray-700 text-gray-200">
                  {opt.name}: <strong className="text-gold-400">{opt.finalPrice === 0 ? 'Gratis' : `${opt.finalPrice.toFixed(2)}€`}</strong>
                  {opt.weightSurcharge > 0 ? ` (+${opt.weightSurcharge.toFixed(2)}€ peso)` : ''}
                  {opt.oversizeSurcharge > 0 ? ` (+${opt.oversizeSurcharge.toFixed(2)}€ volumen)` : ''}
                </span>
              ))}
            </div>
          </div>
        )}
      </form>

      {loading ? (
        <div className="py-10 text-center text-xs font-mono text-gold-400">Cargando tarifas de envío...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rates.map(r => (
            <div key={r.id} className={`glass-panel p-5 rounded-xl border flex flex-col justify-between space-y-4 ${r.active ? 'border-gray-800' : 'border-red-900/40 opacity-60'}`}>
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-gold-400 block mb-1">
                  {ZONE_LABEL[r.zone] || r.zone}{r.isVinted ? ' · Vinted' : ''}
                </span>
                <div className="flex justify-between items-start gap-2">
                  <h4 className="font-bold text-white text-base">{r.name}</h4>
                  <span className="font-mono font-bold text-gold-400 text-base shrink-0">
                    {r.basePrice > 0 ? `${Number(r.basePrice).toFixed(2)}€` : 'Gratis'}
                  </span>
                </div>
                {r.description && <p className="text-xs text-gray-300 mt-1.5">{r.description}</p>}
                <div className="mt-3 pt-2.5 border-t border-gray-800/80 text-[11px] font-mono text-gray-400 space-y-0.5">
                  {!r.isVinted && (
                    <>
                      <div>Peso incl.: <span className="text-gray-200">{r.includedWeightGrams}g</span> (+{Number(r.extraPricePerKg).toFixed(2)}€/kg extra)</div>
                      <div>Volumen &gt;{r.oversizeThresholdCm}cm: <span className="text-gray-200">+{Number(r.oversizeSurcharge).toFixed(2)}€</span></div>
                      <div>Gratis desde: <span className="text-gray-200">{r.freeShippingThreshold ? `${Number(r.freeShippingThreshold).toFixed(2)}€` : 'No aplica'}</span></div>
                    </>
                  )}
                  {r.estimatedTime && <div>Plazo: <span className="text-gray-200">{r.estimatedTime}</span></div>}
                </div>
              </div>

              <div className="pt-3 border-t border-gray-800 flex items-center justify-between">
                <button onClick={() => handleToggle(r)} className="text-xs font-mono text-gray-400 hover:text-gold-300 flex items-center gap-1">
                  {r.active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {r.active ? 'Desactivar' : 'Activar'}
                </button>
                <div className="flex gap-2">
                  <button onClick={() => openEdit(r)} className="p-1.5 rounded bg-dark-900 border border-gray-700 text-gray-300 hover:text-gold-300"><Edit className="w-3.5 h-3.5" /></button>
                  <button onClick={() => handleDelete(r.id)} className="p-1.5 rounded bg-dark-900 border border-gray-700 text-gray-300 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="glass-modal rounded-2xl p-5 sm:p-6 max-w-lg w-full border border-gold-500/40 text-gray-100 space-y-4 my-auto max-h-[92dvh] overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-gray-800">
              <h4 className="font-brand font-bold text-base text-gold-300">{editingId ? 'Editar Tarifa de Envío' : 'Nueva Tarifa de Envío'}</h4>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs font-mono">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-300 mb-1">Nombre *</label>
                  <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-white" />
                </div>
                <div>
                  <label className="block text-gray-300 mb-1">Zona geográfica *</label>
                  <select value={form.zone} onChange={e => setForm({ ...form, zone: e.target.value })} className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-white">
                    {ZONES.map(z => <option key={z.id} value={z.id}>{z.label}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-gray-300 mb-1">Base (€)</label>
                  <input type="number" step="0.05" min="0" value={form.basePrice} onChange={e => setForm({ ...form, basePrice: parseFloat(e.target.value) || 0 })} className="w-full bg-dark-950 border border-gray-700 rounded px-2.5 py-2 text-white" />
                </div>
                <div>
                  <label className="block text-gray-300 mb-1">Incl. (g)</label>
                  <input type="number" step="50" min="0" value={form.includedWeightGrams} onChange={e => setForm({ ...form, includedWeightGrams: parseInt(e.target.value, 10) || 0 })} className="w-full bg-dark-950 border border-gray-700 rounded px-2.5 py-2 text-white" />
                </div>
                <div>
                  <label className="block text-gray-300 mb-1">Extra €/kg</label>
                  <input type="number" step="0.1" min="0" value={form.extraPricePerKg} onChange={e => setForm({ ...form, extraPricePerKg: parseFloat(e.target.value) || 0 })} className="w-full bg-dark-950 border border-gray-700 rounded px-2.5 py-2 text-white" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-gray-300 mb-1">Límite cm</label>
                  <input type="number" min="0" value={form.oversizeThresholdCm} onChange={e => setForm({ ...form, oversizeThresholdCm: parseFloat(e.target.value) || 0 })} className="w-full bg-dark-950 border border-gray-700 rounded px-2.5 py-2 text-white" />
                </div>
                <div>
                  <label className="block text-gray-300 mb-1">Recargo cm (€)</label>
                  <input type="number" step="0.1" min="0" value={form.oversizeSurcharge} onChange={e => setForm({ ...form, oversizeSurcharge: parseFloat(e.target.value) || 0 })} className="w-full bg-dark-950 border border-gray-700 rounded px-2.5 py-2 text-white" />
                </div>
                <div>
                  <label className="block text-gray-300 mb-1">Gratis desde €</label>
                  <input type="number" step="1" min="0" placeholder="Opcional" value={form.freeShippingThreshold} onChange={e => setForm({ ...form, freeShippingThreshold: e.target.value })} className="w-full bg-dark-950 border border-gray-700 rounded px-2.5 py-2 text-white" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-300 mb-1">Plazo estimado</label>
                  <input type="text" value={form.estimatedTime} onChange={e => setForm({ ...form, estimatedTime: e.target.value })} placeholder="3-5 días laborables" className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-white" />
                </div>
                <div>
                  <label className="block text-gray-300 mb-1">Orden</label>
                  <input type="number" value={form.order} onChange={e => setForm({ ...form, order: parseInt(e.target.value, 10) || 0 })} className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-white" />
                </div>
              </div>

              <div>
                <label className="block text-gray-300 mb-1">Descripción</label>
                <textarea rows="2" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-white" />
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} />
                  <span>Activa en checkout</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.isVinted} onChange={e => setForm({ ...form, isVinted: e.target.checked })} />
                  <span>Modalidad Vinted</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-800">
                <button type="button" onClick={() => setShowModal(false)} className="py-2 px-3 rounded bg-dark-900 border border-gray-700 text-gray-400">Cancelar</button>
                <button type="submit" disabled={saving} className="py-2 px-4 rounded bg-gold-500 text-dark-950 font-bold uppercase">{saving ? '...' : 'Guardar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
