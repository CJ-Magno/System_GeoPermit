import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { CheckCircle2, XCircle, Circle, Building2, FileText, ClipboardList, AlertTriangle, ChevronDown, Plus, Pencil, X, Bell, CalendarClock } from 'lucide-react'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { StatusBadge } from '../../components/ui/Badge'
import { DetailSkeleton } from '../../components/ui/Skeleton'
import { formatDate, formatDateTime } from '../../utils/formatters'
import { permitService } from '../../services/permits'
import { lookupService } from '../../services/lookups'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../components/ui/Toast'

const TABS = [
  { key: 'info',      label: 'Permit Info', icon: FileText },
  { key: 'documents', label: 'Documents',   icon: ClipboardList },
  { key: 'compliance',label: 'Compliance',  icon: CheckCircle2 },
  { key: 'findings',  label: 'Findings',    icon: AlertTriangle },
  { key: 'notices',   label: 'Notices',     icon: Bell },
]

const NOTICE_LEVEL_STYLE = {
  1: { label: 'First Notice',  bg: 'bg-blue-50',   text: 'text-blue-700',  border: 'border-blue-200' },
  2: { label: 'Second Notice', bg: 'bg-amber-50',  text: 'text-amber-700', border: 'border-amber-200' },
  3: { label: 'Third Notice',  bg: 'bg-orange-50', text: 'text-orange-700',border: 'border-orange-200' },
  4: { label: 'Final Notice',  bg: 'bg-red-50',    text: 'text-red-700',   border: 'border-red-200' },
}

function Field({ label, value }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-widest text-gray-500 mb-1">{label}</dt>
      <dd className="text-sm text-gray-800">{value || <span className="text-gray-400">—</span>}</dd>
    </div>
  )
}

const DOC_STATUSES = [
  { value: 'On File',          label: 'On File',           bg: 'bg-green-50',  text: 'text-green-700',  icon: <CheckCircle2 size={14} className="text-green-600" /> },
  { value: 'For Verification', label: 'For Verification',  bg: 'bg-amber-50',  text: 'text-amber-700',  icon: <Circle      size={14} className="text-amber-500" /> },
  { value: 'Rejected',         label: 'Rejected',          bg: 'bg-red-50',    text: 'text-red-700',    icon: <XCircle     size={14} className="text-red-500"   /> },
]

function DocRow({ doc, pending = false, canEdit = false, onStatusChange, saving = false }) {
  const [open, setOpen] = useState(false)

  if (pending) {
    const docTypeId = doc.document_type_id
    return (
      <div className="flex items-center justify-between p-3.5 rounded-lg bg-red-50 border border-red-100">
        <div className="flex items-center gap-3">
          <XCircle size={16} className="text-red-500 flex-shrink-0" />
          <div className="text-sm text-red-700">{doc.document_name}</div>
        </div>
        {canEdit && onStatusChange ? (
          <div className="relative">
            <button
              onClick={() => setOpen(o => !o)}
              disabled={saving}
              className="flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-800 disabled:opacity-50"
            >
              Not Submitted <ChevronDown size={11} />
            </button>
            {open && (
              <div className="absolute right-0 mt-1 w-44 bg-white border border-gray-200 rounded-lg shadow-lg z-10 py-1">
                {DOC_STATUSES.map(s => (
                  <button
                    key={s.value}
                    onClick={() => { setOpen(false); onStatusChange(docTypeId, s.value) }}
                    className={`flex items-center gap-2 w-full px-3 py-2 text-xs hover:bg-gray-50 ${s.text}`}
                  >
                    {s.icon} {s.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <span className="text-xs font-semibold text-red-600">Not Submitted</span>
        )}
      </div>
    )
  }

  const vs = doc.verification_status || 'Pending'
  const isVerified = vs === 'On File'
  const isPending  = !isVerified && vs !== 'Rejected' && vs !== 'Revoked'
  const cfg = isVerified
    ? { bg: 'bg-green-50', icon: <CheckCircle2 size={16} className="text-green-600 flex-shrink-0" />, label: 'On File', labelClass: 'text-green-700' }
    : isPending
      ? { bg: 'bg-amber-50 border border-amber-100', icon: <Circle size={16} className="text-amber-500 flex-shrink-0" />, label: 'For Verification', labelClass: 'text-amber-700' }
      : { bg: 'bg-red-50', icon: <XCircle size={16} className="text-red-500 flex-shrink-0" />, label: vs, labelClass: 'text-red-600' }

  return (
    <div className={`flex items-center justify-between p-3.5 rounded-lg ${cfg.bg}`}>
      <div className="flex items-center gap-3">
        {cfg.icon}
        <div>
          <div className="text-sm font-medium text-gray-800">{doc.document_type}</div>
          {doc.file_name && <div className="text-xs text-gray-500">{doc.file_name}</div>}
          {doc.uploaded_at && <div className="text-xs text-gray-400">{formatDate(doc.uploaded_at)}</div>}
        </div>
      </div>
      {canEdit && onStatusChange ? (
        <div className="relative">
          <button
            onClick={() => setOpen(o => !o)}
            disabled={saving}
            className={`flex items-center gap-1 text-xs font-semibold ${cfg.labelClass} hover:opacity-70 disabled:opacity-50`}
          >
            {cfg.label} <ChevronDown size={11} />
          </button>
          {open && (
            <div className="absolute right-0 mt-1 w-44 bg-white border border-gray-200 rounded-lg shadow-lg z-10 py-1">
              {DOC_STATUSES.map(s => (
                <button
                  key={s.value}
                  onClick={() => { setOpen(false); onStatusChange(doc.document_type_id, s.value) }}
                  className={`flex items-center gap-2 w-full px-3 py-2 text-xs hover:bg-gray-50 ${s.text} ${vs === s.value ? 'font-semibold' : ''}`}
                >
                  {s.icon} {s.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <span className={`text-xs font-semibold ${cfg.labelClass}`}>{cfg.label}</span>
      )}
    </div>
  )
}

function TabBar({ tabs, active, onSelect }) {
  return (
    <div className="flex gap-1 bg-gray-100/70 rounded-xl border border-gray-200 p-1 overflow-x-auto shadow-sm">
      {tabs.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          onClick={() => onSelect(key)}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg font-medium whitespace-nowrap transition-all ${
            active === key
              ? 'bg-white text-blue-700 shadow-sm border border-blue-100'
              : 'text-gray-500 hover:bg-white/60 hover:text-gray-700'
          }`}
        >
          <Icon size={13} />
          {label}
        </button>
      ))}
    </div>
  )
}

export default function PermitDetailPage() {
  const { id } = useParams()
  const { canEdit } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState('info')
  const [savingDocTypeId, setSavingDocTypeId] = useState(null)

  // Finding modals
  const EMPTY_FINDING = { description: '', severity: 'Minor', deadline_date: '', warning_level: '' }
  const [findingModal, setFindingModal] = useState(null)
  const [findingForm, setFindingForm] = useState(EMPTY_FINDING)
  const [resolveModal, setResolveModal] = useState(null)
  const [resolveNotes, setResolveNotes] = useState('')
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false)

  const bulkOnFileMutation = useMutation({
    mutationFn: () => permitService.markAllDocumentsOnFile(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['permit', id] })
      queryClient.invalidateQueries({ queryKey: ['permits'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      toast({ message: 'All required documents marked as On File. Permit status updated.' })
    },
    onError: () => toast({ message: 'Failed to bulk-update documents.', type: 'error' }),
  })

  const docStatusMutation = useMutation({
    mutationFn: ({ document_type_id, verification_status }) =>
      permitService.updateDocumentStatus(id, { document_type_id, verification_status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['permit', id] })
      queryClient.invalidateQueries({ queryKey: ['permits'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      toast({ message: 'Document status updated.' })
      setSavingDocTypeId(null)
    },
    onError: () => {
      toast({ message: 'Failed to update document status.', type: 'error' })
      setSavingDocTypeId(null)
    },
  })

  const invalidatePermit = () => {
    queryClient.invalidateQueries({ queryKey: ['permit', id] })
    queryClient.invalidateQueries({ queryKey: ['permits'] })
  }

  const addFindingMutation = useMutation({
    mutationFn: (data) => permitService.addFinding(id, data),
    onSuccess: () => { invalidatePermit(); toast({ message: 'Finding recorded.' }); setFindingModal(null) },
    onError: () => toast({ message: 'Failed to record finding.', type: 'error' }),
  })

  const editFindingMutation = useMutation({
    mutationFn: ({ findingId, data }) => permitService.updateFinding(findingId, data),
    onSuccess: () => { invalidatePermit(); toast({ message: 'Finding updated.' }); setFindingModal(null) },
    onError: () => toast({ message: 'Failed to update finding.', type: 'error' }),
  })

  const resolveMutation = useMutation({
    mutationFn: ({ findingId, notes }) => permitService.resolveFinding(findingId, notes),
    onSuccess: () => { invalidatePermit(); toast({ message: 'Finding resolved.' }); setResolveModal(null) },
    onError: () => toast({ message: 'Failed to resolve finding.', type: 'error' }),
  })

  const openAddFinding = () => { setFindingForm(EMPTY_FINDING); setFindingModal('add') }
  const openEditFinding = (f) => {
    setFindingForm({
      description: f.description || '',
      severity: f.severity || 'Minor',
      deadline_date: f.deadline_date || '',
      warning_level: f.warning_level || '',
    })
    setFindingModal(f)
  }
  const submitFinding = () => {
    const payload = {
      ...findingForm,
      deadline_date: findingForm.deadline_date || null,
      warning_level: findingForm.warning_level || null,
    }
    if (findingModal === 'add') {
      addFindingMutation.mutate(payload)
    } else {
      editFindingMutation.mutate({ findingId: findingModal.finding_id, data: payload })
    }
  }

  const handleDocStatus = (document_type_id, verification_status) => {
    setSavingDocTypeId(document_type_id)
    docStatusMutation.mutate({ document_type_id, verification_status })
  }

  const { data: permit, isLoading } = useQuery({
    queryKey: ['permit', id],
    queryFn: () => permitService.get(id),
  })

  const { data: lookups } = useQuery({ queryKey: ['lookups'], queryFn: lookupService.all })

  if (isLoading) return <DetailSkeleton tabs={4} fields={12} action={false} />
  if (!permit) return <div className="text-center py-16 text-gray-400">Permit not found.</div>

  const findings = permit.findings || []
  const openFindings = findings.filter(f => f.status === 'Open')

  return (
    <>
    <div className="space-y-4">
      {/* Header card */}
      <Card>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
              <FileText size={20} className="text-blue-700" />
            </div>
            <div>
              <div className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-0.5">{permit.permit_number}</div>
              <h2 className="text-lg font-semibold text-gray-900">{permit.permit_type}</h2>
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                <StatusBadge status={permit.permit_status} />
                <Link to={`/buildings/${permit.building_id}`} className="flex items-center gap-1 text-xs text-blue-700 hover:underline">
                  <Building2 size={12} />{permit.building_name}
                </Link>
              </div>
            </div>
          </div>
          {openFindings.length > 0 && (
            <span className="text-xs bg-amber-100 text-amber-700 px-2.5 py-1 rounded font-medium flex-shrink-0">
              {openFindings.length} open finding{openFindings.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      </Card>

      <TabBar tabs={TABS} active={tab} onSelect={setTab} />

      {tab === 'info' && (
        <Card title="Permit Information">
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5">
            <Field label="Permit Number" value={permit.permit_number} />
            <Field label="Permit Type" value={permit.permit_type} />
            <Field label="Status" value={<StatusBadge status={permit.permit_status} />} />
            <Field label="Building" value={permit.building_name} />
            <Field label="Issue Date" value={formatDate(permit.issue_date)} />
            <Field label="Expiry Date" value={formatDate(permit.expiry_date)} />
            <Field label="Issuing Authority" value={permit.issuing_authority} />
            <Field label="Permit Fee (₱)" value={permit.permit_fee_amount ? Number(permit.permit_fee_amount).toLocaleString('en-PH') : null} />
            <Field label="Remarks" value={permit.remarks} />
            <Field label="Recorded By" value={permit.recorded_by?.full_name || permit.recorded_by} />
            <Field label="Created At" value={formatDateTime(permit.created_at)} />
            <Field label="Last Updated" value={formatDateTime(permit.updated_at)} />
          </dl>
        </Card>
      )}

      {tab === 'documents' && (() => {
        const allDocTypes = lookups?.document_types || []
        const requiredTypes = allDocTypes.filter(d => d.is_required)
        const submittedMap = Object.fromEntries((permit.documents || []).map(d => [d.document_type_id, d]))
        const conditionalSubmitted = (permit.documents || []).filter(d => {
          const t = allDocTypes.find(t => t.document_type_id === d.document_type_id)
          return t && !t.is_required
        })
        // Only count 'On File' (verified) documents as fully complied
        const complied = requiredTypes.filter(t => submittedMap[t.document_type_id]?.is_present)
        const pendingVerif = requiredTypes.filter(t => submittedMap[t.document_type_id]?.is_pending)
        const allOnFile = requiredTypes.length > 0 && complied.length >= requiredTypes.length
        return (
          <Card title="Required Documents Checklist">
            <div className="flex items-center justify-between mb-4">
              <p className="text-xs text-gray-500">
                Based on Bongabong MEO Citizens Charter — Building Permit requirements.
              </p>
              <div className="flex items-center gap-3">
                {requiredTypes.length > 0 && (
                  <div className="flex items-center gap-3 text-xs font-semibold">
                    <span><span className="text-green-700">{complied.length}</span>/{requiredTypes.length} on file</span>
                    {pendingVerif.length > 0 && <span className="text-amber-600">{pendingVerif.length} pending</span>}
                  </div>
                )}
                {canEdit && !allOnFile && (
                  <button
                    onClick={() => setBulkConfirmOpen(true)}
                    disabled={bulkOnFileMutation.isPending}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-green-700 text-white hover:bg-green-800 disabled:opacity-50 transition-colors"
                  >
                    {bulkOnFileMutation.isPending ? 'Saving…' : '✓ Mark All as On File'}
                  </button>
                )}
                {allOnFile && (
                  <span className="flex items-center gap-1 text-xs font-semibold text-green-700">
                    <CheckCircle2 size={13} /> All requirements passed
                  </span>
                )}
              </div>
            </div>
            {requiredTypes.length > 0 ? (
              <div className="space-y-2">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-1">Required Documents</p>
                {[...requiredTypes].sort((a, b) => {
                  const aHas = !!submittedMap[a.document_type_id]
                  const bHas = !!submittedMap[b.document_type_id]
                  return bHas - aHas
                }).map(type => {
                  const submitted = submittedMap[type.document_type_id]
                  return submitted
                    ? <DocRow key={type.document_type_id} doc={submitted} canEdit={canEdit} onStatusChange={handleDocStatus} saving={savingDocTypeId === submitted.document_type_id} />
                    : <DocRow key={type.document_type_id} doc={type} pending canEdit={canEdit} onStatusChange={handleDocStatus} saving={savingDocTypeId === type.document_type_id} />
                })}
                {conditionalSubmitted.length > 0 && (
                  <>
                    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mt-4 mb-1">Conditional / Agency Clearances (Submitted)</p>
                    {conditionalSubmitted.map((doc, i) => <DocRow key={doc.permit_document_id ?? i} doc={doc} canEdit={canEdit} onStatusChange={handleDocStatus} saving={savingDocTypeId === doc.document_type_id} />)}
                  </>
                )}
              </div>
            ) : (
              <div className="text-center py-8">
                <ClipboardList size={32} className="text-gray-300 mx-auto mb-2" />
                <p className="text-sm text-gray-400">No document records on file.</p>
              </div>
            )}
          </Card>
        )
      })()}

      {tab === 'compliance' && (() => {
        const allDocTypes = lookups?.document_types || []
        const requiredTypes = allDocTypes.filter(d => d.is_required)
        const submittedMap = Object.fromEntries((permit.documents || []).map(d => [d.document_type_id, d]))
        const verifiedDocs = (permit.documents || []).filter(d => d.verification_status === 'On File')
        const pendingDocs  = (permit.documents || []).filter(d => ['For Verification', 'Pending', 'Under Review'].includes(d.verification_status))
        const missingCount = requiredTypes.filter(t => !submittedMap[t.document_type_id]).length
        const total = requiredTypes.length
        const pct = total ? Math.round((verifiedDocs.length / total) * 100) : 0
        return (
          <>
            <Card title="Compliance Summary">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-5">
                {[
                  { label: 'Required', value: total, color: '#374151', bg: '#F3F4F6' },
                  { label: 'On File', value: verifiedDocs.length, color: '#059669', bg: '#D1FAE5' },
                  { label: 'For Verification', value: pendingDocs.length, color: '#D97706', bg: '#FEF3C7' },
                  { label: 'Missing', value: missingCount, color: '#DC2626', bg: '#FEE2E2' },
                ].map(s => (
                  <div key={s.label} className="rounded-lg p-3 text-center" style={{ backgroundColor: s.bg }}>
                    <div className="text-xl font-bold" style={{ color: s.color }}>{s.value}</div>
                    <div className="text-[11px] font-medium mt-0.5" style={{ color: s.color }}>{s.label}</div>
                  </div>
                ))}
              </div>
              <div className="mb-1 flex justify-between text-xs text-gray-500">
                <span>Compliance rate</span>
                <span className="font-semibold text-gray-700">{pct}%</span>
              </div>
              <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                <div className="h-2 rounded-full bg-green-500 transition-all duration-700" style={{ width: `${pct}%` }} />
              </div>
              <p className="text-[10px] text-gray-400 mt-2">Based on verified (On File) documents only. Pending verification is not counted as compliant.</p>
            </Card>
            <Card title="On File Documents">
              {verifiedDocs.length ? (
                <div className="space-y-2">
                  {verifiedDocs.map((doc, i) => (
                    <DocRow key={doc.permit_document_id ?? i} doc={doc} canEdit={canEdit} onStatusChange={handleDocStatus} saving={savingDocTypeId === doc.document_type_id} />
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <CheckCircle2 size={32} className="text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-400">No verified documents yet.</p>
                </div>
              )}
            </Card>
            {permit.compliance_checks?.length > 0 && (
              <Card title="Compliance Checks">
                <div className="space-y-3">
                  {permit.compliance_checks.map(c => (
                    <div key={c.check_id} className="flex items-start justify-between p-4 bg-gray-50 rounded-lg">
                      <div>
                        <div className="text-sm font-semibold text-gray-800">{c.check_type}</div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {c.checked_by ? `Checked by ${c.checked_by}` : 'Unknown checker'}{c.checked_at ? ` · ${formatDate(c.checked_at)}` : ''}
                        </div>
                        {c.notes && <div className="text-xs text-gray-400 mt-0.5">{c.notes}</div>}
                      </div>
                      <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full flex-shrink-0 ${
                        c.result === 'Pass' ? 'bg-green-100 text-green-700' :
                        c.result === 'Fail' ? 'bg-red-100 text-red-700' :
                        'bg-gray-100 text-gray-600'
                      }`}>{c.result}</span>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </>
        )
      })()}

      {tab === 'findings' && (
        <Card title="Permit Findings">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs text-gray-500">
              {findings.length > 0
                ? `${openFindings.length} open · ${findings.length - openFindings.length} resolved`
                : 'Record inspection issues that need to be corrected.'}
            </p>
            {canEdit && (
              <button
                onClick={openAddFinding}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors"
              >
                <Plus size={12} /> Add Finding
              </button>
            )}
          </div>

          {findings.length ? (
            <div className="space-y-3">
              {findings.map(f => {
                const isOverdue = f.deadline_date && f.status === 'Open' && new Date(f.deadline_date) < new Date()
                return (
                  <div key={f.finding_id} className={`p-4 rounded-lg border ${isOverdue ? 'bg-red-50 border-red-200' : f.status === 'Resolved' ? 'bg-gray-50 border-gray-100 opacity-70' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
                            f.severity === 'Critical' ? 'bg-red-100 text-red-700' :
                            f.severity === 'Major'    ? 'bg-orange-100 text-orange-700' :
                                                        'bg-yellow-100 text-yellow-700'
                          }`}>{f.severity}</span>
                          <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                            f.status === 'Open' ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'
                          }`}>{f.status}</span>
                          {f.warning_level && (
                            <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                              f.warning_level === 'Final Warning'  ? 'bg-red-100 text-red-700' :
                              f.warning_level === 'Second Warning' ? 'bg-orange-100 text-orange-700' :
                                                                     'bg-yellow-100 text-yellow-700'
                            }`}>{f.warning_level}</span>
                          )}
                          {isOverdue && <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-red-200 text-red-800">Overdue</span>}
                        </div>
                        <div className="text-sm font-medium text-gray-800">{f.description}</div>
                        <div className="text-xs text-gray-500 mt-1 flex flex-wrap gap-3">
                          {f.reported_by && <span>Reported by {f.reported_by}</span>}
                          {f.reported_at && <span>{formatDate(f.reported_at)}</span>}
                          {f.deadline_date && (
                            <span className={isOverdue ? 'text-red-600 font-semibold' : ''}>
                              Deadline: {formatDate(f.deadline_date)}
                            </span>
                          )}
                        </div>
                        {f.resolution_notes && (
                          <div className="text-xs text-gray-500 mt-1.5 italic border-t border-gray-200 pt-1.5">{f.resolution_notes}</div>
                        )}
                      </div>
                      {canEdit && f.status === 'Open' && (
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button
                            onClick={() => openEditFinding(f)}
                            className="p-1.5 rounded text-gray-400 hover:text-blue-700 hover:bg-blue-50 transition-colors"
                            title="Edit"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            onClick={() => { setResolveModal(f); setResolveNotes('') }}
                            className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-green-700 text-white hover:bg-green-800 transition-colors"
                          >
                            Resolve
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="text-center py-10">
              <AlertTriangle size={32} className="text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-400">No findings recorded for this permit.</p>
              {canEdit && (
                <button onClick={openAddFinding} className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg text-white bg-blue-700 hover:bg-blue-800 transition-colors">
                  <Plus size={14} /> Add First Finding
                </button>
              )}
            </div>
          )}
        </Card>
      )}

      {tab === 'notices' && (() => {
        const logs = permit.notice_logs || []
        const latest = logs[logs.length - 1]
        const isCompliant = permit.permit_status === 'Verified'
        return (
          <Card title="Compliance Notice History">
            {/* Summary banner */}
            {isCompliant ? (
              <div className="flex items-center gap-2 p-3 mb-5 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700 font-medium">
                <CheckCircle2 size={16} /> Permit is Compliant — no further notices will be sent.
              </div>
            ) : latest ? (
              <div className={`p-3 mb-5 rounded-lg border text-sm font-medium flex items-start gap-2 ${NOTICE_LEVEL_STYLE[latest.notice_level]?.bg} ${NOTICE_LEVEL_STYLE[latest.notice_level]?.text} ${NOTICE_LEVEL_STYLE[latest.notice_level]?.border}`}>
                <CalendarClock size={16} className="mt-0.5 shrink-0" />
                <div>
                  <div>{NOTICE_LEVEL_STYLE[latest.notice_level]?.label} sent on {latest.sent_at}.</div>
                  {latest.next_due_at
                    ? <div className="text-xs font-normal mt-0.5">Next notice scheduled: {latest.next_due_at}</div>
                    : <div className="text-xs font-normal mt-0.5">Final notice sent — immediate action required.</div>}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 p-3 mb-5 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-500">
                <Bell size={16} /> No compliance notices sent yet. First notice fires when expiry date is within 3 days.
              </div>
            )}

            {/* Timeline */}
            {logs.length > 0 ? (
              <div className="relative pl-6">
                <div className="absolute left-2 top-0 bottom-0 w-px bg-gray-200" />
                <div className="space-y-5">
                  {logs.map((log, i) => {
                    const s = NOTICE_LEVEL_STYLE[log.notice_level] || {}
                    const isLast = i === logs.length - 1
                    return (
                      <div key={log.id} className="relative">
                        <div className={`absolute -left-[18px] w-4 h-4 rounded-full border-2 border-white ${s.bg} flex items-center justify-center`}>
                          <div className={`w-2 h-2 rounded-full ${isLast ? 'bg-current' : 'bg-gray-400'}`} style={{ color: 'inherit' }} />
                        </div>
                        <div className={`p-3 rounded-lg border ${s.bg} ${s.border}`}>
                          <div className={`text-xs font-semibold ${s.text}`}>{log.notice_label}</div>
                          <div className="text-xs text-gray-600 mt-0.5">Sent: {log.sent_at}</div>
                          {log.next_due_at && (
                            <div className="text-xs text-gray-500 mt-0.5">Next scheduled: {log.next_due_at}</div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <Bell size={32} className="text-gray-300 mx-auto mb-2" />
                <p className="text-sm text-gray-400">No notices in history.</p>
              </div>
            )}
          </Card>
        )
      })()}
    </div>

    {/* Add / Edit Finding Modal */}
    {findingModal !== null && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
        <div className="bg-white rounded-xl shadow-xl border border-gray-100 w-full max-w-md mx-4 p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-sm font-semibold text-gray-800">
              {findingModal === 'add' ? 'Record New Finding' : 'Edit Finding'}
            </h3>
            <button onClick={() => setFindingModal(null)} className="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100">
              <X size={15} />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Description <span className="text-red-500">*</span></label>
              <textarea
                rows={3}
                value={findingForm.description}
                onChange={e => setFindingForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Describe the issue or violation found…"
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Severity <span className="text-red-500">*</span></label>
                <div className="relative">
                  <select
                    value={findingForm.severity}
                    onChange={e => setFindingForm(f => ({ ...f, severity: e.target.value }))}
                    className="w-full pl-3 pr-8 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white appearance-none"
                  >
                    <option value="Minor">Minor</option>
                    <option value="Major">Major</option>
                    <option value="Critical">Critical</option>
                  </select>
                  <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Warning Level</label>
                <div className="relative">
                  <select
                    value={findingForm.warning_level}
                    onChange={e => setFindingForm(f => ({ ...f, warning_level: e.target.value }))}
                    className="w-full pl-3 pr-8 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white appearance-none"
                  >
                    <option value="">None</option>
                    <option value="First Warning">First Warning</option>
                    <option value="Second Warning">Second Warning</option>
                    <option value="Final Warning">Final Warning</option>
                  </select>
                  <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Deadline to Correct</label>
              <input
                type="date"
                value={findingForm.deadline_date}
                onChange={e => setFindingForm(f => ({ ...f, deadline_date: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-6">
            <button onClick={() => setFindingModal(null)} className="px-4 py-2 text-sm rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 font-medium">
              Cancel
            </button>
            <button
              disabled={!findingForm.description.trim() || addFindingMutation.isPending || editFindingMutation.isPending}
              onClick={submitFinding}
              className="px-4 py-2 text-sm rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 font-medium"
            >
              {(addFindingMutation.isPending || editFindingMutation.isPending) ? 'Saving…' : findingModal === 'add' ? 'Record Finding' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    )}

    {/* Mark All as On File — Confirmation Modal */}
    <Modal open={bulkConfirmOpen} onClose={() => setBulkConfirmOpen(false)} title="Mark All as On File" size="sm">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-green-50 flex items-center justify-center flex-shrink-0">
          <CheckCircle2 size={16} className="text-green-600" />
        </div>
        <p className="text-sm text-gray-600 pt-1.5">
          Mark <span className="font-semibold text-gray-800">all required documents</span> as On File? This will also update the permit status.
        </p>
      </div>
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="secondary" onClick={() => setBulkConfirmOpen(false)}>Cancel</Button>
        <Button
          onClick={() => { setBulkConfirmOpen(false); bulkOnFileMutation.mutate() }}
          disabled={bulkOnFileMutation.isPending}
        >
          {bulkOnFileMutation.isPending ? 'Saving…' : 'Confirm'}
        </Button>
      </div>
    </Modal>

    {/* Resolve Finding Modal */}
    {resolveModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
        <div className="bg-white rounded-xl shadow-xl border border-gray-100 w-full max-w-sm mx-4 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-800">Resolve Finding</h3>
            <button onClick={() => setResolveModal(null)} className="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100">
              <X size={15} />
            </button>
          </div>
          <p className="text-xs text-gray-600 mb-4 bg-gray-50 rounded p-3">{resolveModal.description}</p>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Resolution Notes <span className="text-gray-400 font-normal">(optional)</span></label>
            <textarea
              rows={3}
              value={resolveNotes}
              onChange={e => setResolveNotes(e.target.value)}
              placeholder="Describe how the issue was corrected…"
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-400 resize-none"
            />
          </div>
          <div className="flex justify-end gap-2 mt-5">
            <button onClick={() => setResolveModal(null)} className="px-4 py-2 text-sm rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 font-medium">
              Cancel
            </button>
            <button
              disabled={resolveMutation.isPending}
              onClick={() => resolveMutation.mutate({ findingId: resolveModal.finding_id, notes: resolveNotes })}
              className="px-4 py-2 text-sm rounded-lg bg-green-700 text-white hover:bg-green-800 disabled:opacity-50 font-medium"
            >
              {resolveMutation.isPending ? 'Saving…' : 'Mark as Resolved'}
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  )
}
