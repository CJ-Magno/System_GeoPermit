import { Trash2 } from 'lucide-react'
import Card from './ui/Card'

const selectCls = 'w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500'

export const emptyHazardRow = () => ({ hazard_assessment_id: null, hazard_type_id: '', hazard_level: '', dataset_name: '', assessment_date: '', assessment_notes: '' })

export function validateHazards(hazards) {
  const errs = {}
  hazards.forEach((h, i) => {
    if (!h.hazard_type_id) errs[`hazards.${i}.hazard_type_id`] = ['Hazard type is required.']
    if (!h.hazard_level) errs[`hazards.${i}.hazard_level`] = ['Risk level is required.']
  })
  return errs
}

export const hazardsPayload = (hazards) => hazards.map(h => ({
  ...h,
  hazard_type_id: Number(h.hazard_type_id),
  dataset_name: h.dataset_name || null,
  assessment_date: h.assessment_date || null,
  assessment_notes: h.assessment_notes || null,
}))

export default function HazardRiskFields({ hazards, onChange, lookups, errors = {}, children }) {
  const setRow = (idx, key, val) => onChange(hazards.map((h, i) => (i === idx ? { ...h, [key]: val } : h)))
  const remove = (idx) => onChange(hazards.filter((_, i) => i !== idx))

  return (
    <Card title='Hazard Risk'>
      {children}
      {hazards.length === 0 ? (
        <p className='text-sm text-gray-400'>No hazard data detected for this location.</p>
      ) : (
        <div className='space-y-2'>
          {hazards.map((h, i) => (
            <div key={h.hazard_assessment_id ?? `new-${i}`} className='flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-200'>
              <div className='flex-1 grid grid-cols-2 gap-3'>
                <div>
                  <label className='block text-xs font-medium text-gray-500 mb-1'>
                    Hazard Type <span className='text-red-500'>*</span>
                  </label>
                  <select className={selectCls} value={h.hazard_type_id} onChange={e => setRow(i, 'hazard_type_id', e.target.value)}>
                    <option value=''>Select hazard...</option>
                    {lookups?.hazard_types?.map(t => (
                      <option key={t.hazard_type_id} value={String(t.hazard_type_id)}>{t.hazard_name}</option>
                    ))}
                  </select>
                  {errors[`hazards.${i}.hazard_type_id`]?.[0] && (
                    <p className='text-xs text-red-500 mt-0.5'>{errors[`hazards.${i}.hazard_type_id`][0]}</p>
                  )}
                </div>
                <div>
                  <label className='block text-xs font-medium text-gray-500 mb-1'>
                    Risk Level <span className='text-red-500'>*</span>
                  </label>
                  <select className={selectCls} value={h.hazard_level} onChange={e => setRow(i, 'hazard_level', e.target.value)}>
                    <option value=''>Select level...</option>
                    {lookups?.hazard_levels?.map(l => (
                      <option key={l.hazard_level_id} value={l.level_name}>{l.level_name}</option>
                    ))}
                  </select>
                  {errors[`hazards.${i}.hazard_level`]?.[0] && (
                    <p className='text-xs text-red-500 mt-0.5'>{errors[`hazards.${i}.hazard_level`][0]}</p>
                  )}
                </div>
              </div>
              <button type='button' onClick={() => remove(i)} className='p-1.5 text-gray-400 hover:text-red-500 transition-colors' title='Remove'>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}
