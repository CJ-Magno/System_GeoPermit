import { StatCardSkeleton } from './Skeleton'

const ACCENTS = {
  blue:    { bar: '#1d4ed8', iconBg: '#EFF6FF', iconColor: '#1D4ED8' },
  emerald: { bar: '#059669', iconBg: '#ECFDF5', iconColor: '#065F46' },
  amber:   { bar: '#D97706', iconBg: '#FFFBEB', iconColor: '#92400E' },
  orange:  { bar: '#EA580C', iconBg: '#FFF7ED', iconColor: '#9A3412' },
  red:     { bar: '#DC2626', iconBg: '#FEF2F2', iconColor: '#991B1B' },
  gray:    { bar: '#6B7280', iconBg: '#F3F4F6', iconColor: '#374151' },
}

export default function StatCard({ title, value, subtitle, icon: Icon, color = 'blue', loading = false }) {
  if (loading) return <StatCardSkeleton />
  const accent = ACCENTS[color] || ACCENTS.blue
  return (
    <div
      className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 flex flex-col"
      style={{ borderTop: `3px solid ${accent.bar}` }}
    >
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center mb-3"
        style={{ backgroundColor: accent.iconBg }}
      >
        <Icon size={15} style={{ color: accent.iconColor }} />
      </div>
      <div className="text-2xl font-bold text-gray-900 leading-none tabular-nums">{value}</div>
      <div className="text-xs font-semibold text-gray-600 mt-1.5 leading-snug">{title}</div>
      {subtitle && <div className="text-[10px] text-gray-400 mt-0.5 leading-tight">{subtitle}</div>}
    </div>
  )
}
