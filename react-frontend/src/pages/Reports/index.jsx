import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FileText, BarChart2, Map, Users, Download, Eye, SlidersHorizontal, ChevronDown, Clock, Filter } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { Table } from '../../components/ui/Table'
import { Skeleton, SkeletonGroup, ChartSkeleton, TableSkeleton } from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/Toast'
import { reportService } from '../../services/reports'
import { lookupService } from '../../services/lookups'
import { buildingService } from '../../services/buildings'
import { formatDateTime } from '../../utils/formatters'

const REPORT_TYPES = [
  {
    key: 'permit_compliance',
    label: 'Permit Compliance Summary',
    icon: FileText,
    desc: 'Overview of permit statuses across all public buildings.',
    accent: '#1D4ED8',
    iconBg: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  {
    key: 'hazard_exposure',
    label: 'Hazard Exposure Report',
    icon: Map,
    desc: 'Buildings grouped by flood and landslide risk levels.',
    accent: '#B45309',
    iconBg: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  {
    key: 'inventory_summary',
    label: 'Building Inventory Summary',
    icon: BarChart2,
    desc: 'Breakdown of public buildings by type and barangay.',
    accent: '#065F46',
    iconBg: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  {
    key: 'inspection_findings',
    label: 'Inspection Findings Log',
    icon: Users,
    desc: 'Summary of compliance findings and their resolution status.',
    accent: '#4C1D95',
    iconBg: '#F5F3FF',
    borderColor: '#DDD6FE',
  },
]

const COLORS = ['#2563EB', '#16A34A', '#CA8A04', '#DC2626', '#7C3AED', '#0891B2']

function PreviewModal({ open, onClose, report, loading, onDownload, downloading }) {
  if (!open) return null
  const chartData = report?.chart_data || []
  const tableData = report?.table_data || []
  const tableColumns = Object.keys(tableData[0] || {}).map(k => ({
    key: k,
    label: k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
  }))

  return (
    <Modal open title={report?.title || 'Report Preview'} onClose={onClose} size="xl">
      {loading ? (
        <SkeletonGroup label="Loading preview…" className="space-y-6">
          <div className="bg-gray-50 rounded-xl p-4">
            <Skeleton className="h-2.5 w-20 mb-4" />
            <ChartSkeleton height={220} />
          </div>
          <div>
            <Skeleton className="h-2.5 w-16 mb-3" />
            <div className="rounded-xl border border-gray-200 overflow-hidden">
              <TableSkeleton rows={5} cols={4} />
            </div>
          </div>
        </SkeletonGroup>
      ) : (
        <div className="space-y-6">
          {chartData.length > 0 && (
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">
                {report?.chart_type === 'pie' ? 'Distribution' : 'Summary'}
              </p>
              <ResponsiveContainer width="100%" height={220}>
                {report?.chart_type === 'pie' ? (
                  <PieChart>
                    <Pie data={chartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} innerRadius={40} paddingAngle={2}>
                      {chartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v, n) => [v, n]} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                ) : (
                  <BarChart data={chartData} barCategoryGap="35%">
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: '#F3F4F6' }} />
                    <Bar dataKey="value" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          )}
          {tableData.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Records</p>
              <div className="rounded-lg border border-gray-200 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      {tableColumns.map(c => (
                        <th key={c.key} className="text-left px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">{c.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {tableData.map((row, i) => (
                      <tr key={i} className="hover:bg-gray-50 transition-colors">
                        {tableColumns.map(c => (
                          <td key={c.key} className="px-4 py-2.5 text-gray-700">{row[c.key] ?? '—'}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
            <Button variant="secondary" onClick={onClose}>Close</Button>
            <Button onClick={onDownload} disabled={downloading}>
              <Download size={14} /> {downloading ? 'Downloading…' : 'Download Report'}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}

export default function ReportsPage() {
  const toast = useToast()
  const queryClient = useQueryClient()
  const EMPTY_FILTERS = { barangay_id: '', date_from: '', date_to: '', building_id: '', building_type_id: '', permit_status_id: '', risk_level: '' }
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS)
  const [preview, setPreview] = useState(null)
  const [previewType, setPreviewType] = useState(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [downloadingId, setDownloadingId] = useState(null)
  const [previewDownloading, setPreviewDownloading] = useState(false)
  const [loadingKey, setLoadingKey] = useState(null)

  const { data: reports, isLoading: reportsLoading } = useQuery({ queryKey: ['reports'], queryFn: reportService.list })
  const { data: lookups } = useQuery({ queryKey: ['lookups'], queryFn: lookupService.all })
  const { data: buildingsData } = useQuery({ queryKey: ['buildings-all'], queryFn: () => buildingService.list({ per_page: 500 }) })

  const activeFilterCount = Object.values(appliedFilters).filter(Boolean).length

  const handleApplyFilters = () => setAppliedFilters({ ...filters })

  const handleReset = () => {
    setFilters(EMPTY_FILTERS)
    setAppliedFilters(EMPTY_FILTERS)
  }

  const handleGenerateDownload = async (reportType) => {
    setLoadingKey(reportType)
    try {
      const generated = await reportService.generate({ report_type: reportType, ...appliedFilters })
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      await reportService.download(generated)
      toast({ message: 'Report generated successfully.' })
    } catch {
      toast({ message: 'Failed to generate report.', type: 'error' })
    } finally {
      setLoadingKey(null)
    }
  }

  const handlePreview = async (reportType) => {
    setPreview(null); setPreviewType(reportType); setPreviewLoading(true)
    try {
      const data = await reportService.preview({ report_type: reportType, ...appliedFilters })
      setPreview(data)
    } catch {
      toast({ message: 'Failed to load preview.', type: 'error' })
    } finally {
      setPreviewLoading(false)
    }
  }

  const handlePreviewDownload = async () => {
    if (!previewType) return
    setPreviewDownloading(true)
    try {
      const generated = await reportService.generate({ report_type: previewType, ...appliedFilters })
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      await reportService.download(generated)
    } catch {
      toast({ message: 'Failed to download report.', type: 'error' })
    } finally {
      setPreviewDownloading(false)
    }
  }

  const handleDownload = async (report) => {
    setDownloadingId(report.report_id)
    try { await reportService.download(report) }
    catch { toast({ message: 'Failed to download report.', type: 'error' }) }
    finally { setDownloadingId(null) }
  }

  const historyColumns = [
    { key: 'report_title', label: 'Report Title', render: r => r.report_title || r.report_type?.replace(/_/g, ' ')?.replace(/\b\w/g, c => c.toUpperCase()) },
    { key: 'generated_by', label: 'Generated By' },
    { key: 'generated_at', label: 'Generated At', render: r => formatDateTime(r.generated_at) },
    {
      key: 'actions', label: '',
      render: r => (
        <button
          type="button"
          disabled={downloadingId === r.report_id}
          onClick={() => handleDownload(r)}
          className="flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 disabled:opacity-50"
        >
          <Download size={12} /> {downloadingId === r.report_id ? 'Downloading…' : 'Download'}
        </button>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      {/* Filters bar */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="flex items-center gap-3 px-5 py-3.5 border-b border-gray-100">
          <div className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center">
            <SlidersHorizontal size={14} className="text-gray-500" />
          </div>
          <h2 className="text-sm font-semibold text-gray-800">Report Filters</h2>
          <span className="text-xs text-gray-400 ml-1">— applied to all report types below</span>
        </div>
        <div className="px-5 py-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {/* Barangay */}
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Barangay</label>
            <div className="relative">
              <select
                className="w-full pl-3 pr-8 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 appearance-none bg-white"
                value={filters.barangay_id}
                onChange={e => setFilters(f => ({ ...f, barangay_id: e.target.value }))}
              >
                <option value="">All barangays</option>
                {lookups?.barangays?.map(b => <option key={b.barangay_id} value={b.barangay_id}>{b.barangay_name}</option>)}
              </select>
              <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>
          {/* Building Name */}
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Building Name</label>
            <div className="relative">
              <select
                className="w-full pl-3 pr-8 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 appearance-none bg-white"
                value={filters.building_id}
                onChange={e => setFilters(f => ({ ...f, building_id: e.target.value }))}
              >
                <option value="">All buildings</option>
                {(buildingsData?.data || []).map(b => (
                  <option key={b.building_id} value={b.building_id}>{b.building_name}</option>
                ))}
              </select>
              <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>
          {/* Building Type */}
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Building Type</label>
            <div className="relative">
              <select
                className="w-full pl-3 pr-8 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 appearance-none bg-white"
                value={filters.building_type_id}
                onChange={e => setFilters(f => ({ ...f, building_type_id: e.target.value }))}
              >
                <option value="">All types</option>
                {lookups?.building_types?.map(t => <option key={t.building_type_id} value={t.building_type_id}>{t.type_name}</option>)}
              </select>
              <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>
          {/* Permit Status */}
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Permit Status</label>
            <div className="relative">
              <select
                className="w-full pl-3 pr-8 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 appearance-none bg-white"
                value={filters.permit_status_id}
                onChange={e => setFilters(f => ({ ...f, permit_status_id: e.target.value }))}
              >
                <option value="">All statuses</option>
                {lookups?.permit_statuses?.map(s => <option key={s.permit_status_id} value={s.permit_status_id}>{s.status_name}</option>)}
              </select>
              <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>
          {/* Hazard Risk Level */}
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Hazard Risk Level</label>
            <div className="relative">
              <select
                className="w-full pl-3 pr-8 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 appearance-none bg-white"
                value={filters.risk_level}
                onChange={e => setFilters(f => ({ ...f, risk_level: e.target.value }))}
              >
                <option value="">All risk levels</option>
                <option value="High">High</option>
                <option value="Moderate-to-High">Moderate-to-High</option>
                <option value="Moderate">Moderate</option>
                <option value="Low">Low</option>
              </select>
              <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>
          {/* Date From */}
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Date From</label>
            <input
              type="date"
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400"
              value={filters.date_from}
              onChange={e => setFilters(f => ({ ...f, date_from: e.target.value }))}
            />
          </div>
          {/* Date To */}
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Date To</label>
            <input
              type="date"
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400"
              value={filters.date_to}
              onChange={e => setFilters(f => ({ ...f, date_to: e.target.value }))}
            />
          </div>
          {/* Apply / Reset */}
          <div className="flex items-end gap-2">
            <button
              onClick={handleApplyFilters}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              <Filter size={12} />
              Apply Filters
              {activeFilterCount > 0 && (
                <span className="ml-0.5 inline-flex items-center justify-center w-4 h-4 rounded-full bg-white text-blue-700 text-[10px] font-bold leading-none">
                  {activeFilterCount}
                </span>
              )}
            </button>
            <button
              onClick={handleReset}
              className="px-3 py-2 text-xs font-medium text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors whitespace-nowrap"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Report type cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {REPORT_TYPES.map(rt => {
          const Icon = rt.icon
          const isLoading = loadingKey === rt.key
          return (
            <div
              key={rt.key}
              className="bg-white rounded-lg border border-gray-200 overflow-hidden"
            >
              <div className="h-0.5" style={{ backgroundColor: rt.accent }} />
              <div className="p-5">
                <div className="flex items-start gap-4">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: rt.iconBg }}
                  >
                    <Icon size={18} style={{ color: rt.accent }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-gray-800 leading-snug">{rt.label}</div>
                    <div className="text-xs text-gray-500 mt-1 leading-relaxed">{rt.desc}</div>
                  </div>
                </div>

                <div className="flex gap-2 mt-4">
                  <button
                    onClick={() => handlePreview(rt.key)}
                    disabled={isLoading}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-gray-200 text-gray-600 bg-gray-50 hover:bg-gray-100 disabled:opacity-50 transition-colors"
                  >
                    <Eye size={13} /> Preview
                  </button>
                  <button
                    disabled={loadingKey !== null}
                    onClick={() => handleGenerateDownload(rt.key)}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 transition-colors"
                  >
                    <Download size={13} /> {loadingKey === rt.key ? 'Downloading…' : 'Generate'}
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* History */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="flex items-center gap-3 px-5 py-3.5 border-b border-gray-100">
          <div className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center">
            <Clock size={14} className="text-gray-500" />
          </div>
          <h2 className="text-sm font-semibold text-gray-800">Generated Reports History</h2>
        </div>
        <div className="p-5">
          <Table columns={historyColumns} data={reports || []} loading={reportsLoading} emptyMessage="No reports have been generated yet." />
        </div>
      </div>

      <PreviewModal
        open={!!preview || previewLoading}
        onClose={() => { setPreview(null); setPreviewType(null); setPreviewLoading(false) }}
        report={preview}
        loading={previewLoading && !preview}
        onDownload={handlePreviewDownload}
        downloading={previewDownloading}
      />
    </div>
  )
}
