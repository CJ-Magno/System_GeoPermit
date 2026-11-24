import { useState } from 'react'
import { useQuery, useQueryClient, useMutation, keepPreviousData } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Search, Eye, Pencil, Building2, ChevronDown, MapPin, X, ShieldAlert } from 'lucide-react'
import { Table, Skeleton } from '../../components/ui/Table'
import { StatusBadge } from '../../components/ui/Badge'
import Pagination from '../../components/ui/Pagination'
import { buildingService } from '../../services/buildings'
import { lookupService } from '../../services/lookups'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../components/ui/Toast'

const SCORE_STYLES = {
  Low:    { bg: 'bg-green-50',  text: 'text-green-700',  dot: 'bg-green-500'  },
  Medium: { bg: 'bg-amber-50',  text: 'text-amber-700',  dot: 'bg-amber-500'  },
  High:   { bg: 'bg-red-50',    text: 'text-red-700',    dot: 'bg-red-500'    },
}

function ComplianceScoreBadge({ score }) {
  if (!score) return <span className="text-gray-300 text-xs">—</span>
  const s = SCORE_STYLES[score.level] || SCORE_STYLES.Medium
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${s.bg} ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {score.level} <span className="opacity-60">({score.score})</span>
    </span>
  )
}

export default function BuildingsPage() {
  const { canEdit, canAddBuilding } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [statusModal, setStatusModal] = useState(null)
  const [selectedStatusId, setSelectedStatusId] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('search') || '')
  const barangayId = searchParams.get('barangay_id') || ''
  const typeId     = searchParams.get('building_type_id') || ''
  const page       = Number(searchParams.get('page') || 1)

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
    queryKey: ['buildings', { search, barangayId, typeId, page }],
    placeholderData: keepPreviousData,
    queryFn: () => buildingService.list({ search, barangay_id: barangayId, building_type_id: typeId, page }),
  })
  const { data: lookups } = useQuery({ queryKey: ['lookups'], queryFn: lookupService.all })

  const statusMutation = useMutation({
    mutationFn: ({ id, building_status_id }) => buildingService.update(id, { building_status_id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['buildings'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      toast({ message: 'Building status updated.' })
      setStatusModal(null)
    },
    onError: () => toast({ message: 'Failed to update status.', type: 'error' }),
  })

  const openStatusModal = (r) => {
    setSelectedStatusId(String(r.building_status_id ?? ''))
    setStatusModal(r)
  }

  const total = data?.meta?.total ?? null

  const columns = [
    {
      key: 'building_code',
      label: 'Building',
      render: r => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
            <Building2 size={15} className="text-blue-700" />
          </div>
          <div>
            <Link to={`/buildings/${r.building_id}`} className="text-sm font-medium text-blue-700 hover:underline">
              {r.building_name}
            </Link>
            <div className="text-[11px] text-gray-400 font-mono mt-0.5">{r.building_code}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'barangay_name',
      label: 'Barangay',
      render: r => (
        <span className="inline-flex items-center gap-1 text-xs text-gray-600">
          <MapPin size={11} className="text-gray-400" /> {r.barangay_name}
        </span>
      ),
    },
    { key: 'building_type', label: 'Type', className: 'hidden sm:table-cell', render: r => <span className="text-sm text-gray-600">{r.building_type || '—'}</span> },
    {
      key: 'ownership_type',
      label: 'Ownership',
      className: 'hidden md:table-cell',
      render: r => r.ownership_type
        ? <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${r.ownership_type === 'Public' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>{r.ownership_type}</span>
        : <span className="text-gray-300">—</span>,
    },
    {
      key: 'coords',
      label: 'Coordinates',
      className: 'hidden lg:table-cell',
      render: r => r.latitude
        ? <span className="text-xs text-gray-500 font-mono">{Number(r.latitude).toFixed(4)}, {Number(r.longitude).toFixed(4)}</span>
        : <span className="text-gray-300">—</span>,
    },
    { key: 'building_status', label: 'Status', render: r => <StatusBadge status={r.building_status} /> },
    {
      key: 'compliance_score',
      label: 'Compliance',
      className: 'hidden sm:table-cell',
      render: r => <ComplianceScoreBadge score={r.compliance_score} />,
    },
    {
      key: 'actions', label: '',
      render: r => (
        <div className="flex items-center gap-1">
          <Link to={`/buildings/${r.building_id}`} className="p-1.5 rounded-md text-gray-400 hover:text-blue-700 hover:bg-blue-50 transition-colors" title="View">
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
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center">
              <Building2 size={15} className="text-gray-600" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-800">Building Records</h2>
              {total !== null && (
                <p className="text-xs text-gray-400 mt-0.5">{total} record{total !== 1 ? 's' : ''} municipality-wide</p>
              )}
            </div>
          </div>
          {canAddBuilding && (
            <Link
              to="/buildings/new"
              className="flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg text-white bg-blue-700 hover:bg-blue-800 transition-colors"
            >
              <Plus size={15} /> Add Building
            </Link>
          )}
        </div>

        {/* Filters */}
        <div className="px-5 py-3 border-b border-gray-100 flex flex-wrap gap-3 bg-gray-50">
          <div className="relative flex-1 min-w-48">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search building name or code…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && setParam('search', search)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400 bg-white"
            />
          </div>
          <div className="relative">
            <select
              value={barangayId}
              onChange={e => setParam('barangay_id', e.target.value)}
              className="pl-3 pr-8 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white appearance-none"
            >
              <option value="">All barangays</option>
              {lookups?.barangays?.map(b => <option key={b.barangay_id} value={b.barangay_id}>{b.barangay_name}</option>)}
            </select>
            <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
          <div className="relative">
            <select
              value={typeId}
              onChange={e => setParam('building_type_id', e.target.value)}
              className="pl-3 pr-8 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white appearance-none"
            >
              <option value="">All types</option>
              {lookups?.building_types?.map(t => <option key={t.building_type_id} value={t.building_type_id}>{t.type_name}</option>)}
            </select>
            <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
        </div>

        <div className="p-5">
          {isLoading ? <Skeleton rows={8} cols={6} /> : (
            <div className={`transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`} aria-busy={isPlaceholderData}>
              <Table columns={columns} data={data?.data} emptyMessage="No buildings found matching your filters." />
            </div>
          )}
          <Pagination meta={data?.meta} onPage={setPage} />
          <p className="text-xs text-gray-400 mt-3 pt-3 border-t border-gray-100">
            Showing all registered buildings. Use the filters above to narrow by barangay or type.
          </p>
        </div>
      </div>
    </div>

    {/* Change Status Modal */}
    {statusModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
        <div className="bg-white rounded-xl shadow-xl border border-gray-100 w-full max-w-sm mx-4 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-800">Change Building Status</h3>
            <button onClick={() => setStatusModal(null)} className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100">
              <X size={15} />
            </button>
          </div>
          <p className="text-xs text-gray-500 mb-4">
            <span className="font-medium text-gray-700">{statusModal.building_name}</span>
            {statusModal.building_code && <span className="ml-1 font-mono text-gray-400">({statusModal.building_code})</span>}
          </p>
          <div className="relative mb-5">
            <select
              value={selectedStatusId}
              onChange={e => setSelectedStatusId(e.target.value)}
              className="w-full pl-3 pr-8 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white appearance-none"
            >
              <option value="">Select status…</option>
              {lookups?.building_statuses?.filter(s => s.status_name !== 'Verified').map(s => (
                <option key={s.building_status_id} value={String(s.building_status_id)}>{s.status_name}</option>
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
              onClick={() => statusMutation.mutate({ id: statusModal.building_id, building_status_id: Number(selectedStatusId) })}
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
