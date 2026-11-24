import { useState } from 'react'
import { useQuery, useQueryClient, useMutation, keepPreviousData } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Search, Eye, ClipboardCheck, AlertCircle, FileX, FileCheck, ChevronDown, FileText, Pencil, X } from 'lucide-react'
import StatCard from '../../components/ui/StatCard'
import { Table, Skeleton } from '../../components/ui/Table'
import { StatusBadge } from '../../components/ui/Badge'
import Pagination from '../../components/ui/Pagination'
import { permitService } from '../../services/permits'
import { lookupService } from '../../services/lookups'
import { dashboardService } from '../../services/dashboard'
import { formatDate } from '../../utils/formatters'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../components/ui/Toast'

export default function PermitsPage() {
  const { canEdit } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [statusModal, setStatusModal] = useState(null)
  const [selectedStatusId, setSelectedStatusId] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch]   = useState(searchParams.get('search') || '')
  const status      = searchParams.get('permit_status') || ''
  const buildingId  = searchParams.get('building_id')   || ''
  const page        = Number(searchParams.get('page')   || 1)

  const setParam = (key, val) => setSearchParams(prev => {
    const p = new URLSearchParams(prev)
    if (val) p.set(key, val); else p.delete(key)
    p.set('page', '1')
    return p
  })
  const setPage = (p) => setSearchParams(prev => {
    const q = new URLSearchParams(prev); q.set('page', String(p)); return q
  })

  const { data, isLoading, isPlaceholderData } = useQuery({
    queryKey: ['permits', { search, status, buildingId, page }],
    placeholderData: keepPreviousData,
    queryFn: () => permitService.list({ search, permit_status: status, building_id: buildingId, page }),
  })
  const { data: lookups }    = useQuery({ queryKey: ['lookups'], queryFn: lookupService.all })

  const statusMutation = useMutation({
    mutationFn: ({ id, permit_status_id }) => permitService.update(id, { permit_status_id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['permits'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      toast({ message: 'Permit status updated.' })
      setStatusModal(null)
    },
    onError: () => toast({ message: 'Failed to update status.', type: 'error' }),
  })

  const openStatusModal = (r) => {
    setSelectedStatusId(String(r.permit_status_id ?? ''))
    setStatusModal(r)
  }
  const { data: stats, isLoading: statsLoading } = useQuery({ queryKey: ['dashboard-stats'], queryFn: dashboardService.stats })

  const byStatus  = stats?.permits_by_status || {}
  const verified  = statsLoading ? null : (byStatus['Verified'] || 0)
  const forReview = statsLoading ? null : (byStatus['For Review'] || 0)
  const expired   = statsLoading ? null : (byStatus['Expired'] || 0)
  const revoked   = statsLoading ? null : (byStatus['Revoked'] || 0)
  const total     = data?.meta?.total ?? null

  const columns = [
    {
      key: 'permit_number',
      label: 'Permit No. / Building',
      render: r => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
            <FileText size={14} className="text-blue-700" />
          </div>
          <div>
            <Link to={`/permits/${r.permit_id}`} className="text-sm font-medium text-blue-700 hover:underline">
              {r.permit_number}
            </Link>
            <div className="text-xs text-gray-500 mt-0.5">{r.building_name}</div>
          </div>
        </div>
      ),
    },
    { key: 'permit_type',   label: 'Type',       className: 'hidden sm:table-cell', render: r => <span className="text-sm text-gray-600">{r.permit_type || '—'}</span> },
    { key: 'permit_status', label: 'Status',      render: r => <StatusBadge status={r.permit_status} /> },
    { key: 'issue_date',    label: 'Issue Date',  className: 'hidden md:table-cell', render: r => <span className="text-sm text-gray-600">{formatDate(r.issue_date)}</span> },
    { key: 'expiry_date',   label: 'Expiry Date', className: 'hidden md:table-cell', render: r => <span className="text-sm text-gray-600">{formatDate(r.expiry_date)}</span> },
    {
      key: 'actions', label: '',
      render: r => (
        <div className="flex items-center gap-1">
          <Link to={`/permits/${r.permit_id}`} className="p-1.5 rounded-md text-gray-400 hover:text-blue-700 hover:bg-blue-50 transition-colors" title="View">
            <Eye size={14} />
          </Link>
          {canEdit && (
            <button
              onClick={() => openStatusModal(r)}
              className="p-1.5 rounded-md text-gray-400 hover:text-amber-600 hover:bg-amber-50 transition-colors"
              title="Change Status"
            >
              <Pencil size={14} />
            </button>
          )}
        </div>
      ),
    },
  ]

  return (
    <>
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard loading={statsLoading} title="Verified"   value={verified}  subtitle="All requirements met"  icon={FileCheck}      color="emerald" />
        <StatCard loading={statsLoading} title="For Review" value={forReview} subtitle="Needs attention"       icon={ClipboardCheck} color="amber"   />
        <StatCard loading={statsLoading} title="Expired"    value={expired}   subtitle="Past expiry date"      icon={FileX}          color="red"     />
        <StatCard loading={statsLoading} title="Revoked"    value={revoked}   subtitle="Permit cancelled"      icon={AlertCircle}    color="gray"    />
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center">
              <FileText size={15} className="text-gray-600" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-800">Permit Records</h2>
              {total !== null && (
                <p className="text-xs text-gray-400 mt-0.5">{total} record{total !== 1 ? 's' : ''} on file</p>
              )}
            </div>
          </div>
          {canEdit && (
            <Link
              to="/permits/new"
              className="flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg text-white bg-blue-700 hover:bg-blue-800 transition-colors"
            >
              <Plus size={15} /> Add Permit
            </Link>
          )}
        </div>

        <div className="px-5 py-3 border-b border-gray-100 flex flex-wrap gap-3 bg-gray-50">
          <div className="relative flex-1 min-w-48">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search permit number or building…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && setParam('search', search)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white"
            />
          </div>
          <div className="relative">
            <select
              value={status}
              onChange={e => setParam('permit_status', e.target.value)}
              className="pl-3 pr-8 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white appearance-none"
            >
              <option value="">All statuses</option>
              {lookups?.permit_statuses?.map(s => (
                <option key={s.permit_status_id} value={s.status_name}>{s.status_name}</option>
              ))}
            </select>
            <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
        </div>

        <div className="p-5">
          {isLoading ? <Skeleton rows={8} cols={6} /> : (
            <div className={`transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`} aria-busy={isPlaceholderData}>
              <Table columns={columns} data={data?.data} emptyMessage="No permit records found." />
            </div>
          )}
          <Pagination meta={data?.meta} onPage={setPage} />
        </div>
      </div>
    </div>

    {/* Change Status Modal */}
    {statusModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
        <div className="bg-white rounded-xl shadow-xl border border-gray-100 w-full max-w-sm mx-4 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-800">Change Permit Status</h3>
            <button onClick={() => setStatusModal(null)} className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100">
              <X size={15} />
            </button>
          </div>
          <p className="text-xs text-gray-500 mb-4">
            <span className="font-medium text-gray-700">{statusModal.permit_number}</span>
            {statusModal.building_name && <span> — {statusModal.building_name}</span>}
          </p>
          <div className="relative mb-5">
            <select
              value={selectedStatusId}
              onChange={e => setSelectedStatusId(e.target.value)}
              className="w-full pl-3 pr-8 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white appearance-none"
            >
              <option value="">Select status…</option>
              {lookups?.permit_statuses?.filter(s => s.status_name !== 'Verified').map(s => (
                <option key={s.permit_status_id} value={String(s.permit_status_id)}>{s.status_name}</option>
              ))}
            </select>
            <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setStatusModal(null)}
              className="px-4 py-2 text-sm rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 font-medium"
            >
              Cancel
            </button>
            <button
              disabled={!selectedStatusId || statusMutation.isPending}
              onClick={() => statusMutation.mutate({ id: statusModal.permit_id, permit_status_id: Number(selectedStatusId) })}
              className="px-4 py-2 text-sm rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 font-medium"
            >
              {statusMutation.isPending ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  )
}
