import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FileText, BarChart2, Map, Users, Download, Eye, SlidersHorizontal, ChevronDown, Clock } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { Skeleton, SkeletonGroup, ChartSkeleton, TableSkeleton } from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/Toast'
import { reportService } from '../../services/reports'
import { lookupService } from '../../services/lookups'
import { formatDateTime } from '../../utils/formatters'

const REPORT_TYPES = [
  {
    key: 'permit_compliance',
    label: 'Permit Compliance Summary',
    short: 'Compliance',
    icon: FileText,
    desc: 'Overview of permit statuses across all public buildings.',
    accent: '#1D4ED8',
    iconBg: '#EFF6FF',
    badgeBg: '#DBEAFE',
    badgeText: '#1D4ED8',
  },
  {
    key: 'hazard_exposure',
    label: 'Hazard Exposure Report',
    short: 'Hazard',
    icon: Map,
    desc: 'Buildings grouped by flood and landslide risk levels.',
    accent: '#B45309',
    iconBg: '#FFFBEB',
    badgeBg: '#FEF3C7',
    badgeText: '#92400E',
  },
  {
    key: 'inventory_summary',
    label: 'Building Inventory Summary',
    short: 'Inventory',
    icon: BarChart2,
    desc: 'Breakdown of public buildings by type and barangay.',
    accent: '#065F46',
    iconBg: '#ECFDF5',
    badgeBg: '#D1FAE5',
    badgeText: '#065F46',
  },
  {
    key: 'inspection_findings',
    label: 'Inspection Findings Log',
    short: 'Findings',
    icon: Users,
    desc: 'Summary of compliance findings and their resolution status.',
    accent: '#4C1D95',
    iconBg: '#F5F3FF',
    badgeBg: '#EDE9FE',
    badgeText: '#4C1D95',
  },
]

const TYPE_MAP = Object.fromEntries(REPORT_TYPES.map(r => [r.key, r]))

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
              <Download size={14} /> {downloading ? 'Downloading…' : 'Download CSV'}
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
  const [filters, setFilters] = useState({ barangay_id: '', date_from: '', date_to: '' })
  const [preview, setPreview] = useState(null)
  const [previewType, setPreviewType] = useState(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [downloadingId, setDownloadingId] = useState(null)
  const [previewDownloading, setPreviewDownloading] = useState(false)
  const [loadingKey, setLoadingKey] = useState(null)

  const { data: reports, isLoading: reportsLoading } = useQuery({ queryKey: ['reports'], queryFn: reportService.list })
  const { data: lookups } = useQuery({ queryKey: ['lookups'], queryFn: lookupService.all })

  const handleGenerateDownload = async (reportType) => {
    setLoadingKey(reportType)
    try {
      const generated = await reportService.generate({ report_type: reportType, ...filters })
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      await reportService.download(generated)
      toast({ message: 'Report downloaded successfully.' })
    } catch {
      toast({ message: 'Failed to generate report.', type: 'error' })
    } finally {
      setLoadingKey(null)
    }
  }

  const handlePreview = async (reportType) => {
    setPreview(null); setPreviewType(reportType); setPreviewLoading(true)
    try {
      const data = await reportService.preview({ report_type: reportType, ...filters })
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
      const generated = await reportService.generate({ report_type: previewType, ...filters })
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      await reportService.download(generated)
      toast({ message: 'Report downloaded successfully.' })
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

  const hasFilters = filters.barangay_id || filters.date_from || filters.date_to

  return (
    <div className="space-y-5">

      {/* Filters bar */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center">
              <SlidersHorizontal size={14} className="text-blue-600" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-800">Report Filters</h2>
              <p className="text-[11px] text-gray-400 leading-none mt-0.5">Applied to all reports below</p>
            </div>
          </div>
          {hasFilters && (
            <button
              onClick={() => setFilters({ barangay_id: '', date_from: '', date_to: '' })}
              className="text-xs text-blue-600 hover:text-blue-800 font-medium transition-colors"
            >
              Clear filters
            </button>
          )}
        </div>
        <div className="px-5 py-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Barangay</label>
            <div className="relative">
              <select
                className="w-full pl-3 pr-8 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 appearance-none bg-white"
                value={filters.barangay_id}
                onChange={e => setFilters(f => ({ ...f, barangay_id: e.target.value }))}
              >
                <option value="">All barangays</option>
                {lookups?.barangays?.map(b => <option key={b.barangay_id} value={b.barangay_id}>{b.barangay_name}</option>)}
              </select>
              <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Date From</label>
            <input
              type="date"
              className="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white"
              value={filters.date_from}
              onChange={e => setFilters(f => ({ ...f, date_from: e.target.value }))}
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Date To</label>
            <input
              type="date"
              className="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white"
              value={filters.date_to}
              onChange={e => setFilters(f => ({ ...f, date_to: e.target.value }))}
            />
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
              className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col"
            >
              <div className="h-1 w-full" style={{ backgroundColor: rt.accent }} />
              <div className="p-5 flex flex-col flex-1">
                <div className="flex items-start gap-3.5">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5"
                    style={{ backgroundColor: rt.iconBg }}
                  >
                    <Icon size={18} style={{ color: rt.accent }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-gray-800 leading-snug">{rt.label}</div>
                    <div className="text-xs text-gray-500 mt-1 leading-relaxed">{rt.desc}</div>
                  </div>
                </div>

                <div className="flex gap-2 mt-4 pt-4 border-t border-gray-100">
                  <button
                    onClick={() => handlePreview(rt.key)}
                    disabled={isLoading}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-gray-200 text-gray-600 bg-gray-50 hover:bg-gray-100 disabled:opacity-40 transition-colors"
                  >
                    <Eye size={13} /> Preview
                  </button>
                  <button
                    disabled={isLoading}
                    onClick={() => handleGenerateDownload(rt.key)}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg text-white transition-colors disabled:opacity-60"
                    style={{ backgroundColor: isLoading ? '#94A3B8' : rt.accent }}
                  >
                    <Download size={13} />
                    {isLoading ? 'Downloading…' : 'Download CSV'}
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* History */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-gray-100">
          <div className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center">
            <Clock size={14} className="text-gray-500" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-gray-800">Generated Reports History</h2>
            <p className="text-[11px] text-gray-400 leading-none mt-0.5">Previously generated CSV files</p>
          </div>
          {reports?.length > 0 && (
            <span className="ml-auto text-xs font-medium bg-gray-100 text-gray-600 px-2.5 py-0.5 rounded-full">
              {reports.length} {reports.length === 1 ? 'report' : 'reports'}
            </span>
          )}
        </div>

        {reportsLoading ? (
          <div className="p-5">
            <div className="space-y-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="flex items-center gap-3 py-2">
                  <div className="h-5 w-20 bg-gray-100 rounded-full animate-pulse" />
                  <div className="h-4 flex-1 bg-gray-100 rounded animate-pulse" />
                  <div className="h-4 w-28 bg-gray-100 rounded animate-pulse" />
                  <div className="h-4 w-20 bg-gray-100 rounded animate-pulse" />
                </div>
              ))}
            </div>
          </div>
        ) : reports?.length === 0 || !reports ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center mb-3">
              <Clock size={20} className="text-gray-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">No reports generated yet</p>
            <p className="text-xs text-gray-400 mt-1">Download a CSV above to get started</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Type</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Report</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Generated By</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Date &amp; Time</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {reports.map(r => {
                  const rt = TYPE_MAP[r.report_type]
                  const title = r.report_title || r.report_type?.replace(/_/g, ' ')?.replace(/\b\w/g, c => c.toUpperCase())
                  return (
                    <tr key={r.report_id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-3.5">
                        {rt ? (
                          <span
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
                            style={{ backgroundColor: rt.badgeBg, color: rt.badgeText }}
                          >
                            {rt.short}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                            {r.report_type}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-gray-800 font-medium">{title}</td>
                      <td className="px-5 py-3.5 text-gray-500">{r.generated_by || '—'}</td>
                      <td className="px-5 py-3.5 text-gray-500 text-xs">{formatDateTime(r.generated_at)}</td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={downloadingId === r.report_id}
                          onClick={() => handleDownload(r)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300 disabled:opacity-50 transition-colors"
                        >
                          <Download size={12} />
                          {downloadingId === r.report_id ? 'Downloading…' : 'Download'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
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
