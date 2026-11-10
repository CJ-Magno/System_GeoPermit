import { RISK_COLORS } from '../../utils/riskColors'

const LEVELS = [
  { key: 'High', label: 'High' },
  { key: 'Moderate-to-High', label: 'Mod-High' },
  { key: 'Moderate', label: 'Moderate' },
  { key: 'Low', label: 'Low' },
]

export default function RiskLegend() {
  return (
    <div className="bg-white rounded-xl shadow-lg border border-gray-100 px-3.5 py-3">
      <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2.5">Risk Level</div>
      <div className="flex flex-col gap-1.5">
        {LEVELS.map(({ key, label }) => (
          <div key={key} className="flex items-center gap-2.5">
            <svg width="10" height="14" viewBox="0 0 10 14" xmlns="http://www.w3.org/2000/svg">
              <path d="M5 0C2.24 0 0 2.24 0 5c0 3.5 5 9 5 9s5-5.5 5-9C10 2.24 7.76 0 5 0z" fill={RISK_COLORS[key]?.hex} />
            </svg>
            <span className="text-xs text-gray-700">{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
