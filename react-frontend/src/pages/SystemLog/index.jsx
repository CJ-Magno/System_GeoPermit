import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Activity, Building2, User, Calendar, ChevronDown } from 'lucide-react'
import { Table } from '../../components/ui/Table'
import Pagination from '../../components/ui/Pagination'
import { systemLogService } from '../../services/systemLog'
import { formatDateTime } from '../../utils/formatters'

const ACTION_COLORS = {
  created:        { bg: '#D1FAE5', text: '#065F46', label: 'Building Added' },
  updated:        { bg: '#DBEAFE', text: '#1E40AF', label: 'Building Updated' },
  deleted:        { bg: '#FEE2E2', text: '#991B1B', label: 'Building Deleted' },
  auth_login:     { bg: '#ECFDF5', text: '#065F46', label: 'Signed In' },
  auth_logout:    { bg: '#F3F4F6', text: '#6B7280', label: 'Signed Out' },
  permit_added:   { bg: '#E0E7FF', text: '#3730A3', label: 'Permit Added' },
  permit_updated: { bg: '#EDE9FE', text: '#5B21B6', label: 'Permit Updated' },
  doc_updated:     { bg: '#FEF3C7', text: '#92400E', label: 'Document Updated' },
  finding_added:   { bg: '#FEE2E2', text: '#991B1B', label: 'Finding Added' },
  finding_updated: { bg: '#FEE2E2', text: '#991B1B', label: 'Finding Updated' },
  finding_resolved:{ bg: '#D1FAE5', text: '#065F46', label: 'Finding Resolved' },
}

function ActionBadge({ action, label }) {
  const cfg = ACTION_COLORS[action] || { bg: '#F3F4F6', text: '#374151', label }
  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
      style={{ backgroundColor: cfg.bg, color: cfg.text }}
    >
      {cfg.label || label}
    </span>
  )
}

export default function SystemLogPage() {
  const [page, setPage] = useState(1)
  const [actionFilter, setActionFilter] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['system-log', page, actionFilter],
    queryFn: () => systemLogService.list({ page, per_page: 50, action: actionFilter || undefined }),
    keepPreviousData: true,
  })

  const logs = data?.data || []
  const meta = data?.meta || {}

  const columns = [
    {
      key: 'created_at',
      label: 'Date & Time',
      className: 'hidden sm:table-cell',
      render: r => (
        <div className="flex items-center gap-1.5 text-xs text-gray-500">
          <Calendar size={11} className="flex-shrink-0" />
          {formatDateTime(r.created_at)}
        </div>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      render: r => <ActionBadge action={r.action} label={r.action_label} />,
    },
    {
      key: 'user_name',
      label: 'User',
      className: 'hidden md:table-cell',
      render: r => (
        <div className="flex items-center gap-1.5 text-xs text-gray-700">
          <User size={11} className="flex-shrink-0 text-gray-400" />
          <div>
            <div>{r.user_name || '—'}</div>
            {r.role_name && <div className="text-[10px] text-gray-400">{r.role_name}</div>}
          </div>
        </div>
      ),
    },
    {
      key: 'details',
      label: 'Details',
      render: r => {
        if (r.description) {
          return (
            <div className="text-xs text-gray-600">
              {r.description}
              {r.building_id && (
                <Link to={`/buildings/${r.building_id}`} className="ml-1.5 text-blue-700 hover:underline inline-flex items-center gap-0.5">
                  <Building2 size={10} /> {r.building_name}
                </Link>
              )}
            </div>
          )
        }
        if (r.building_id) {
          return (
            <Link to={`/buildings/${r.building_id}`} className="flex items-center gap-1.5 text-xs text-blue-700 hover:underline">
              <Building2 size={11} className="flex-shrink-0" />
              {r.building_name || `Building #${r.building_id}`}
            </Link>
          )
        }
        return <span className="text-xs text-gray-400">—</span>
      },
    },
  ]

  return (
    <div className="space-y-5">
      {/* Header filter bar */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="flex items-center gap-3 px-5 py-3.5 border-b border-gray-100">
          <div className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center">
            <Activity size={14} className="text-gray-500" />
          </div>
          <h2 className="text-sm font-semibold text-gray-800">System Activity Log</h2>
          {meta.total > 0 && (
            <span className="ml-auto text-xs text-gray-400 tabular-nums">
              {meta.total} total entries
            </span>
          )}
        </div>
        <div className="px-5 py-3 flex gap-3">
          <div className="relative">
            <select
              className="pl-3 pr-8 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 appearance-none bg-white"
              value={actionFilter}
              onChange={e => { setActionFilter(e.target.value); setPage(1) }}
            >
              <option value="">All actions</option>
              <option value="created">Building Added</option>
              <option value="updated">Building Updated</option>
              <option value="deleted">Building Deleted</option>
              <option value="permit_added">Permit Added</option>
              <option value="permit_updated">Permit Updated</option>
              <option value="doc_updated">Document Updated</option>
              <option value="finding_added">Finding Added</option>
              <option value="finding_resolved">Finding Resolved</option>
              <option value="auth_login">User Login</option>
              <option value="auth_logout">User Logout</option>
            </select>
            <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Log table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <Table
          columns={columns}
          data={logs}
          loading={isLoading}
          emptyMessage="No system activity recorded yet."
        />
      </div>

      {meta.last_page > 1 && (
        <Pagination meta={meta} onPage={setPage} />
      )}
    </div>
  )
}
