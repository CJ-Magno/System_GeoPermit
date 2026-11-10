export default function StatCard({ title, value, subtitle, icon: Icon, iconBg = 'bg-blue-50', iconColor = 'text-blue-600' }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow duration-200 p-6">
      <div className="flex items-start justify-between mb-5">
        <div className={`w-11 h-11 rounded-2xl ${iconBg} ${iconColor} flex items-center justify-center flex-shrink-0`}>
          <Icon size={20} />
        </div>
      </div>
      <div className="text-4xl font-black text-gray-900 tracking-tight leading-none">{value}</div>
      <div className="text-sm font-semibold text-gray-700 mt-2 leading-snug">{title}</div>
      {subtitle && <div className="text-xs text-gray-400 mt-1">{subtitle}</div>}
    </div>
  )
}
