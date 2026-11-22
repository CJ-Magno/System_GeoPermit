import { useState, useMemo, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Circle, ClipboardList } from 'lucide-react'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { permitService } from '../../services/permits'
import { FormSkeleton } from '../../components/ui/Skeleton'
import { lookupService } from '../../services/lookups'
import { buildingService } from '../../services/buildings'

function Field({ label, required, children, error }) {
  return (
    <div>
      <label className='block text-xs font-medium text-gray-600 mb-1'>
        {label}{required && <span className='text-red-500 ml-0.5'>*</span>}
      </label>
      {children}
      {error && <p className='text-xs text-red-500 mt-0.5'>{error}</p>}
    </div>
  )
}

const inputCls = 'w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500'

function RequirementsModal({ open, onClose, docTypes, selected, onToggle, onConfirm, permitTypeName }) {
  const required = docTypes.filter(d => d.is_required)
  const conditional = docTypes.filter(d => !d.is_required)
  const isStarted = permitTypeName?.toLowerCase().includes('building permit')

  return (
    <Modal open={open} onClose={onClose} title='Documentary Requirements' size='lg'>
      {isStarted && (
        <div className='mb-4 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800'>
          <span className='font-semibold'>Note:</span> Same requirements apply whether the building permit is new or if construction has already started (Bongabong MEO Citizens Charter).
        </div>
      )}
      <p className='text-xs text-gray-500 mb-4'>
        Tick each document that has been submitted / is on file for this permit application.
      </p>
      <div className='space-y-5'>
        <div>
          <p className='text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-2'>Required Documents</p>
          <div className='space-y-1'>
            {required.map(doc => (
              <DocCheckRow key={doc.document_type_id} doc={doc} checked={selected.has(doc.document_type_id)} onToggle={onToggle} />
            ))}
          </div>
        </div>
        <div>
          <p className='text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-2'>Conditional / Agency Clearances</p>
          <div className='space-y-1'>
            {conditional.map(doc => (
              <DocCheckRow key={doc.document_type_id} doc={doc} checked={selected.has(doc.document_type_id)} onToggle={onToggle} />
            ))}
          </div>
        </div>
      </div>
      <div className='flex items-center justify-between pt-4 mt-4 border-t border-gray-100'>
        <span className='text-xs text-gray-400'>{selected.size} document{selected.size !== 1 ? 's' : ''} selected</span>
        <div className='flex gap-2'>
          <Button variant='secondary' onClick={onClose}>Cancel</Button>
          <Button onClick={onConfirm}>Confirm Selection</Button>
        </div>
      </div>
    </Modal>
  )
}

function DocCheckRow({ doc, checked, onToggle }) {
  return (
    <button
      type='button'
      onClick={() => onToggle(doc.document_type_id)}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
        checked ? 'bg-blue-50 border border-blue-200' : 'bg-gray-50 border border-gray-200 hover:bg-gray-100'
      }`}
    >
      {checked
        ? <CheckCircle2 size={15} className='text-blue-700 flex-shrink-0' />
        : <Circle size={15} className='text-gray-300 flex-shrink-0' />
      }
      <span className={`text-sm ${checked ? 'text-blue-800 font-medium' : 'text-gray-700'}`}>
        {doc.document_name}
      </span>
    </button>
  )
}

export default function AddPermitPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const toast = useToast()
  const prefilledBuildingId = searchParams.get('building_id') || ''

  const [form, setForm] = useState({
    building_id: prefilledBuildingId,
    permit_type_id: '',
    permit_status_id: '',
    permit_number: '',
    issue_date: '',
    expiry_date: '',
    issuing_authority: '',
    permit_fee_amount: '',
    remarks: '',
  })
  const [errors, setErrors] = useState({})
  const [buildingSearch, setBuildingSearch] = useState('')
  const [searchActive, setSearchActive] = useState(false)
  const [docsOpen, setDocsOpen] = useState(false)
  const [selectedDocs, setSelectedDocs] = useState(new Set())
  const [docsTouched, setDocsTouched] = useState(false)

  const { data: lookups, isLoading: lookupsLoading } = useQuery({ queryKey: ['lookups'], queryFn: lookupService.all })

  // Pre-load the building name when building_id comes from URL
  const { data: prefilledBuilding } = useQuery({
    queryKey: ['building', prefilledBuildingId],
    queryFn: () => buildingService.get(prefilledBuildingId),
    enabled: !!prefilledBuildingId,
  })

  const [buildingLabel, setBuildingLabel] = useState('')
  useEffect(() => {
    if (prefilledBuilding) {
      const b = prefilledBuilding
      setBuildingLabel(`${b.building_code} — ${b.building_name}`)
    }
  }, [prefilledBuilding])

  const { data: buildingsData } = useQuery({
    queryKey: ['buildings', { search: buildingSearch }],
    queryFn: () => buildingService.list({ search: buildingSearch, page: 1 }),
    enabled: searchActive && buildingSearch.length >= 2,
  })

  const buildings = buildingsData?.data || []
  const docTypes = lookups?.document_types || []

  const openDocsModal = () => { setDocsOpen(true) }

  const toggleDoc = (id) => {
    setSelectedDocs(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const confirmDocs = () => { setDocsTouched(true); setDocsOpen(false) }

  const selectedPermitType = useMemo(
    () => lookups?.permit_types?.find(t => String(t.permit_type_id) === String(form.permit_type_id)),
    [lookups, form.permit_type_id]
  )

  const mutation = useMutation({
    mutationFn: permitService.create,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['permits'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      toast({ message: 'Permit record created successfully.' })
      navigate(`/permits/${data.permit_id}`)
    },
    onError: (err) => {
      if (err?.response?.status === 422) {
        const errs = err.response.data.errors || {}
        setErrors(errs)
        const messages = Object.values(errs).flat()
        toast({ message: messages[0] || 'Please fix the errors below.', type: 'error' })
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else {
        toast({ message: 'Failed to save permit record.', type: 'error' })
      }
    },
  })

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }))

  const handleSubmit = (e) => {
    e.preventDefault()
    setErrors({})
    const errs = {}
    if (!form.building_id) errs.building_id = ['Building is required.']
    if (!form.permit_type_id) errs.permit_type_id = ['Permit type is required.']
    if (!form.issue_date) errs.issue_date = ['Issue date is required.']
    if (form.expiry_date && form.issue_date && form.expiry_date < form.issue_date)
      errs.expiry_date = ['Due date must be after issue date.']
    if (Object.keys(errs).length) { setErrors(errs); return }
    // Convert empty strings to null — backend's nullable validation expects null, not ""
    const payload = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v === '' ? null : v]))
    mutation.mutate({ ...payload, documents: Array.from(selectedDocs) })
  }

  if (lookupsLoading) return <FormSkeleton sections={[{ fields: 6, textarea: true }]} />

  const requiredCount = docTypes.filter(d => d.is_required).length
  const submittedRequired = docTypes.filter(d => d.is_required && selectedDocs.has(d.document_type_id)).length

  return (
    <>
    <form onSubmit={handleSubmit} className='space-y-4 max-w-3xl'>
        <Card title='Permit Information'>
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
            <div className='sm:col-span-2'>
              <Field label='Building' required error={errors.building_id?.[0]}>
                {form.building_id && !searchActive ? (
                  <div className='flex items-center gap-2'>
                    <div className={`flex-1 px-3 py-2 text-sm border rounded-lg bg-blue-50 border-blue-200 text-blue-800 ${errors.building_id ? 'border-red-300' : ''}`}>
                      {buildingLabel || `Building ID: ${form.building_id}`}
                    </div>
                    <button type='button' onClick={() => { setSearchActive(true); setForm(f => ({ ...f, building_id: '' })); setBuildingLabel('') }} className='text-xs text-blue-700 hover:underline whitespace-nowrap'>
                      Change
                    </button>
                  </div>
                ) : (
                  <>
                    <input
                      className={inputCls}
                      placeholder='Type to search building name or code...'
                      value={buildingSearch}
                      onChange={e => { setBuildingSearch(e.target.value); setSearchActive(true) }}
                      autoFocus={searchActive}
                    />
                    {buildings && buildings.length > 0 && buildingSearch.length >= 2 && (
                      <div className='border border-gray-200 rounded-lg mt-1 max-h-40 overflow-y-auto'>
                        {buildings.map(b => (
                          <button
                            key={b.building_id}
                            type='button'
                            onClick={() => {
                              set('building_id', b.building_id)
                              setBuildingSearch('')
                              setBuildingLabel(`${b.building_code} — ${b.building_name}`)
                              setSearchActive(false)
                            }}
                            className='w-full text-left px-3 py-2 text-sm hover:bg-blue-50 transition-colors'
                          >
                            <span className='font-medium text-blue-600'>{b.building_code}</span>
                            <span className='text-gray-600'> — {b.building_name}</span>
                            <span className='text-xs text-gray-400 ml-2'>{b.barangay_name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </Field>
            </div>

            <Field label='Permit Type' required error={errors.permit_type_id?.[0]}>
              <select className={inputCls} value={form.permit_type_id} onChange={e => set('permit_type_id', e.target.value)}>
                <option value=''>Select type...</option>
                {lookups?.permit_types?.map(t => (
                  <option key={t.permit_type_id} value={t.permit_type_id}>{t.type_name}</option>
                ))}
              </select>
            </Field>

            <Field label='Permit Status' error={errors.permit_status_id?.[0]}>
              <select className={inputCls} value={form.permit_status_id} onChange={e => set('permit_status_id', e.target.value)}>
                <option value=''>Select status...</option>
                {lookups?.permit_statuses?.filter(s => s.status_name !== 'Verified').map(s => (
                  <option key={s.permit_status_id ?? s} value={s.permit_status_id ?? s}>{s.status_name ?? s}</option>
                ))}
              </select>
            </Field>

            <Field label='Permit Number' error={errors.permit_number?.[0]}>
              <input className={inputCls} value={form.permit_number} onChange={e => set('permit_number', e.target.value)} placeholder='e.g. BP-2026-001' />
            </Field>

            <Field label='Issuing Authority' error={errors.issuing_authority?.[0]}>
              <input className={inputCls} value={form.issuing_authority} onChange={e => set('issuing_authority', e.target.value)} />
            </Field>

            <Field label='Issue Date' required error={errors.issue_date?.[0]}>
              <input
                className={inputCls}
                type='date'
                value={form.issue_date}
                onChange={e => {
                  const val = e.target.value
                  set('issue_date', val)
                  if (val) {
                    const d = new Date(val)
                    d.setDate(d.getDate() + 3)
                    set('expiry_date', d.toISOString().slice(0, 10))
                  }
                }}
              />
            </Field>

            <Field label='Due Date' error={errors.expiry_date?.[0]}>
              <input className={inputCls} type='date' value={form.expiry_date} onChange={e => set('expiry_date', e.target.value)} />
              <p className='text-[11px] text-gray-400 mt-0.5'>Auto-set to 3 days after issue date (compliance grace period).</p>
            </Field>

            <Field label='Permit Fee (₱)' error={errors.permit_fee_amount?.[0]}>
              <input className={inputCls} type='number' min='0' step='0.01' value={form.permit_fee_amount} onChange={e => set('permit_fee_amount', e.target.value)} />
            </Field>

            <div className='sm:col-span-2'>
              <Field label='Remarks' error={errors.remarks?.[0]}>
                <textarea className={inputCls} rows={3} value={form.remarks} onChange={e => set('remarks', e.target.value)} />
              </Field>
            </div>
          </div>
        </Card>

        {/* Documentary Requirements */}
        <Card
          title='Documentary Requirements'
          actions={
            <Button type='button' variant='secondary' size='sm' onClick={openDocsModal}>
              <ClipboardList size={14} /> Select Documents
            </Button>
          }
        >
          <p className='text-xs text-gray-400 mb-3'>
            Based on Bongabong MEO Citizens Charter — Building Permit requirements.
          </p>
          {docsTouched || selectedDocs.size > 0 ? (
            <div className='space-y-1.5'>
              <div className='flex items-center justify-between mb-2'>
                <span className='text-xs text-gray-500'>
                  <span className='font-semibold text-gray-700'>{submittedRequired}</span> of {requiredCount} required documents on file
                  {selectedDocs.size > requiredCount && (
                    <span className='ml-2 text-gray-400'>(+{selectedDocs.size - submittedRequired} conditional)</span>
                  )}
                </span>
                <button type='button' onClick={openDocsModal} className='text-xs text-blue-700 hover:underline'>Edit</button>
              </div>
              {docTypes.filter(d => d.is_required).map(doc => (
                <div key={doc.document_type_id} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${selectedDocs.has(doc.document_type_id) ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
                  {selectedDocs.has(doc.document_type_id)
                    ? <CheckCircle2 size={14} className='text-green-600 flex-shrink-0' />
                    : <Circle size={14} className='text-red-400 flex-shrink-0' />
                  }
                  {doc.document_name}
                </div>
              ))}
              {docTypes.filter(d => !d.is_required && selectedDocs.has(d.document_type_id)).map(doc => (
                <div key={doc.document_type_id} className='flex items-center gap-2 px-3 py-2 rounded-lg text-sm bg-blue-50 text-blue-800'>
                  <CheckCircle2 size={14} className='text-blue-600 flex-shrink-0' />
                  {doc.document_name}
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-gray-400'>No documents selected yet. Click "Select Documents" to mark which requirements have been submitted.</p>
          )}
        </Card>

        <div className='flex gap-3'>
          <Button type='submit' disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save Permit'}
          </Button>
          <Button type='button' variant='secondary' onClick={() => navigate('/permits')}>Cancel</Button>
        </div>
      </form>

      <RequirementsModal
        open={docsOpen}
        onClose={() => setDocsOpen(false)}
        docTypes={docTypes}
        selected={selectedDocs}
        onToggle={toggleDoc}
        onConfirm={confirmDocs}
        permitTypeName={selectedPermitType?.type_name || ''}
      />
    </>
  )
}
