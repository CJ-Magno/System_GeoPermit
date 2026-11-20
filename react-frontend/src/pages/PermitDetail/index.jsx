import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, XCircle, Circle, Building2, FileText, ClipboardList, AlertTriangle } from 'lucide-react'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import { StatusBadge } from '../../components/ui/Badge'
import { DetailSkeleton } from '../../components/ui/Skeleton'
import { formatDate, formatDateTime } from '../../utils/formatters'
import { permitService } from '../../services/permits'
import { lookupService } from '../../services/lookups'
import { useAuth } from '../../context/AuthContext'

const TABS = [
  { key: 'info', label: 'Permit Info', icon: FileText },
  { key: 'documents', label: 'Documents', icon: ClipboardList },
  { key: 'compliance', label: 'Compliance', icon: CheckCircle2 },
  { key: 'findings', label: 'Findings', icon: AlertTriangle },
]

function Field({ label, value }) {
  return (
    <div>
      <dt className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 mb-1">{label}</dt>
      <dd className="text-sm text-gray-800">{value || <span className="text-gray-300">—</span>}</dd>
    </div>
  )
}

function DocRow({ doc, pending = false }) {
  if (pending) {
    return (
      <div className="flex items-center justify-between p-3.5 rounded-lg bg-red-50 border border-red-100">
        <div className="text-sm text-red-700">{doc.document_name}</div>
        <span className="text-xs font-semibold text-red-500">Not yet submitted</span>
      </div>
    )
  }
  const present = doc.is_present ?? false
  return (
    <div className={`flex items-center justify-between p-3.5 rounded-lg ${present ? 'bg-green-50' : 'bg-red-50'}`}>
      <div className="flex items-center gap-3">
        {present
          ? <CheckCircle2 size={16} className="text-green-600 flex-shrink-0" />
          : <XCircle size={16} className="text-red-500 flex-shrink-0" />
        }
        <div>
          <div className="text-sm font-medium text-gray-800">{doc.document_type}</div>
          {doc.file_name && <div className="text-xs text-gray-500">{doc.file_name}</div>}
          {doc.uploaded_at && <div className="text-xs text-gray-400">{formatDate(doc.uploaded_at)}</div>}
        </div>
      </div>
      <span className={`text-xs font-semibold ${present ? 'text-green-700' : 'text-red-600'}`}>
        {present ? 'On file' : 'Missing'}
      </span>
    </div>
  )
}

function TabBar({ tabs, active, onSelect }) {
  return (
    <div className="flex gap-1 bg-gray-50 rounded-lg border border-gray-200 p-1 overflow-x-auto">
      {tabs.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          onClick={() => onSelect(key)}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md font-medium whitespace-nowrap transition-all ${
            active === key
              ? 'bg-blue-700 text-white'
              : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700'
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
  const queryClient = useQueryClient()
  const [tab, setTab] = useState('info')
  const [resolvingId, setResolvingId] = useState(null)

  const { data: permit, isLoading } = useQuery({
    queryKey: ['permit', id],
    queryFn: () => permitService.get(id),
  })

  const handleResolveFinding = async (findingId) => {
    setResolvingId(findingId)
    try {
      await permitService.resolveFinding(findingId)
      await queryClient.invalidateQueries({ queryKey: ['permit', id] })
    } finally {
      setResolvingId(null)
    }
  }

  const { data: lookups } = useQuery({ queryKey: ['lookups'], queryFn: lookupService.all })

  if (isLoading) return <DetailSkeleton tabs={4} fields={12} action={false} />
  if (!permit) return <div className="text-center py-16 text-gray-400">Permit not found.</div>

  const findings = permit.findings || []
  const openFindings = findings.filter(f => f.status === 'Open')

  return (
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
        const complied = requiredTypes.filter(t => submittedMap[t.document_type_id])
        return (
          <Card title="Required Documents Checklist">
            <div className="flex items-center justify-between mb-4">
              <p className="text-xs text-gray-500">
                Based on Bongabong MEO Citizens Charter — Building Permit requirements.
              </p>
              {requiredTypes.length > 0 && (
                <span className="text-xs font-semibold text-gray-600">
                  <span className="text-green-700">{complied.length}</span>/{requiredTypes.length} complied
                </span>
              )}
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
                    ? <DocRow key={type.document_type_id} doc={submitted} />
                    : <DocRow key={type.document_type_id} doc={type} pending />
                })}
                {conditionalSubmitted.length > 0 && (
                  <>
                    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mt-4 mb-1">Conditional / Agency Clearances (Submitted)</p>
                    {conditionalSubmitted.map((doc, i) => <DocRow key={doc.permit_document_id ?? i} doc={doc} />)}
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
        const compliedDocs = (permit.documents || []).filter(d => d.is_present && d.document_type)
        return (
          <>
            <Card title="Complied Documents">
              <p className="text-xs text-gray-500 mb-4">Documents that have been submitted and are on file for this permit.</p>
              {compliedDocs.length ? (
                <div className="space-y-2">
                  {compliedDocs.map((doc, i) => (
                    <div key={doc.permit_document_id ?? i} className="flex items-center justify-between p-3.5 rounded-lg bg-green-50">
                      <div className="flex items-center gap-3">
                        <CheckCircle2 size={16} className="text-green-600 flex-shrink-0" />
                        <div>
                          <div className="text-sm font-medium text-gray-800">{doc.document_type}</div>
                          {doc.file_name && <div className="text-xs text-gray-500">{doc.file_name}</div>}
                          {doc.uploaded_at && <div className="text-xs text-gray-400">{formatDate(doc.uploaded_at)}</div>}
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-green-700">On file</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <CheckCircle2 size={32} className="text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-400">No complied documents yet.</p>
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
                      <span className={`text-xs font-medium px-2 py-0.5 rounded flex-shrink-0 ${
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
          {findings.length ? (
            <div className="space-y-3">
              {findings.map(f => (
                <div key={f.finding_id} className="p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded ${
                          f.severity === 'Critical' ? 'bg-red-100 text-red-700' :
                          f.severity === 'Major' ? 'bg-orange-100 text-orange-700' :
                          'bg-yellow-100 text-yellow-700'
                        }`}>{f.severity}</span>
                        <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                          f.status === 'Open' ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'
                        }`}>{f.status}</span>
                      </div>
                      <div className="text-sm font-medium text-gray-800">{f.description}</div>
                      <div className="text-xs text-gray-500 mt-1">
                        {f.reported_by ? `Reported by ${f.reported_by}` : ''}{f.reported_by && f.reported_at ? ' · ' : ''}{formatDate(f.reported_at)}
                      </div>
                      {f.resolution_notes && <div className="text-xs text-gray-500 mt-1.5 italic border-t border-gray-200 pt-1.5">{f.resolution_notes}</div>}
                    </div>
                    {canEdit && f.status === 'Open' && (
                      <Button variant="secondary" size="sm" disabled={resolvingId === f.finding_id} onClick={() => handleResolveFinding(f.finding_id)}>
                        {resolvingId === f.finding_id ? 'Resolving…' : 'Resolve'}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <AlertTriangle size={32} className="text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-400">No findings recorded for this permit.</p>
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
