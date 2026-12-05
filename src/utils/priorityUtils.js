/**
 * Utilidades compartidas para el sistema de prioridades del Reino.
 */

export const PRIORITY_OPTIONS = [
  {
    value: 'NORMAL',
    label: 'Normal',
    rank: 1,
    badgeClass: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
    dotClass: 'bg-slate-400'
  },
  {
    value: 'MEDIUM',
    label: 'Media',
    rank: 2,
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    dotClass: 'bg-amber-400'
  },
  {
    value: 'HIGH',
    label: 'Alta',
    rank: 3,
    badgeClass: 'bg-orange-500/25 text-orange-300 border-orange-500/50',
    dotClass: 'bg-orange-400'
  },
  {
    value: 'URGENT',
    label: 'Urgente',
    rank: 4,
    badgeClass: 'bg-red-600/25 text-red-300 border-red-500/60 shadow-sm shadow-red-500/20',
    dotClass: 'bg-red-500 animate-pulse'
  }
];

const PRIORITY_ALIASES = {
  NORMAL: 'NORMAL',
  LOW: 'NORMAL',
  BAJA: 'NORMAL',
  MEDIUM: 'MEDIUM',
  MEDIA: 'MEDIUM',
  MED: 'MEDIUM',
  HIGH: 'HIGH',
  ALTA: 'HIGH',
  URGENT: 'URGENT',
  URGENTE: 'URGENT',
  CRITICAL: 'URGENT',
  CRITICA: 'URGENT'
};

/**
 * Normaliza cualquier valor o alias de prioridad a 'NORMAL' | 'MEDIUM' | 'HIGH' | 'URGENT'.
 */
export function normalizePriority(priority) {
  if (!priority) return 'NORMAL';
  const key = String(priority).trim().toUpperCase();
  return PRIORITY_ALIASES[key] || 'NORMAL';
}

/**
 * Devuelve el objeto descriptor (label, rank, badgeClass, dotClass) para una prioridad.
 */
export function getPriorityMeta(priority) {
  const normalized = normalizePriority(priority);
  return PRIORITY_OPTIONS.find((opt) => opt.value === normalized) || PRIORITY_OPTIONS[0];
}

/**
 * Devuelve el rango numérico (1 a 4) para ordenar tareas de menor a mayor urgencia.
 */
export function getPriorityRank(priority) {
  return getPriorityMeta(priority).rank;
}
