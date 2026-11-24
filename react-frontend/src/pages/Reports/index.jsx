import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FileText, BarChart2, Map, Users, Download, Eye, Clock, TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts'
import Modal from '../../components/ui/Modal'
import { Table } from '../../components/ui/Table'
import { Skeleton, SkeletonGroup, ChartSkeleton, TableSkeleton } from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/Toast'
import { reportService } from '../../services/reports'
import { formatDateTime } from '../../utils/formatters'

const REPORT_TYPES = [
  {
    key: 'permit_compliance',
    label: 'Permit Compliance Summary',
    icon: FileText,
    desc: 'Overview of permit statuses across all public buildings.',
    accent: '#1D4ED8',
    iconBg: '#EFF6FF',
  },
  {
    key: 'hazard_exposure',
    label: 'Hazard Exposure Report',
    icon: Map,
    desc: 'Buildings grouped by flood and landslide risk levels.',
    accent: '#B45309',
    iconBg: '#FFFBEB',
  },
  {
    key: 'inventory_summary',
    label: 'Building Inventory Summary',
    icon: BarChart2,
    desc: 'Breakdown of public buildings by type and barangay.',
    accent: '#065F46',
    iconBg: '#ECFDF5',
  },
  {
    key: 'inspection_findings',
    label: 'Inspection Findings Log',
    icon: Users,
    desc: 'Summary of compliance findings and their resolution status.',
    accent: '#4C1D95',
    iconBg: '#F5F3FF',
  },
]

const COLORS = ['#2563EB', '#16A34A', '#CA8A04', '#DC2626', '#7C3AED', '#0891B2']

function TrendBadge({ trend, current, previous, label }) {
  const delta = current - previous
  if (trend === 'up') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 rounded-full px-2 py-0.5">
        <TrendingUp size={11} /> +{delta} {label}
      </span>
    )
  }
  if (trend === 'down') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 bg-red-50 rounded-full px-2 py-0.5">
        <TrendingDown size={11} /> {delta} {label}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-gray-500 bg-gray-100 rounded-full px-2 py-0.5">
      <Minus size={11} /> No change {label}
    </span>
  )
}

function CardStats({ reportKey, summary }) {
  if (!summary) {
    return (
      <div className="mt-3 flex flex-wrap gap-2">
        <Skeleton className="h-5 w-24 rounded-full" />
        <Skeleton className="h-5 w-32 rounded-full" />
      </div>
    )
  }

  const period = summary.period

  if (reportKey === 'permit_compliance') {
    const d = summary.permit_compliance
    return (
      <div className="mt-3 space-y-1.5">
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-[11px] font-semibold text-gray-700">{d.current} new in {period.current}</span>
          <TrendBadge trend={d.trend} current={d.current} previous={d.previous} label={`vs ${period.previous}`} />
        </div>
        <div className="text-[11px] text-gray-400">Total permits on record: <span className="font-semibold text-gray-600">{d.total}</span></div>
      </div>
    )
  }

  if (reportKey === 'hazard_exposure') {
    const d = summary.hazard_exposure
    return (
      <div className="mt-3 space-y-1.5">
        <div className="flex flex-wrap gap-1.5">
          <span className="text-[11px] font-medium text-red-700 bg-red-50 rounded-full px-2 py-0.5">High: {d.high}</span>
          <span className="text-[11px] font-medium text-orange-700 bg-orange-50 rounded-full px-2 py-0.5">Mod-High: {d.moderate_high}</span>
          <span className="text-[11px] font-medium text-yellow-700 bg-yellow-50 rounded-full px-2 py-0.5">Moderate: {d.moderate}</span>
          <span className="text-[11px] font-medium text-green-700 bg-green-50 rounded-full px-2 py-0.5">Low: {d.low}</span>
        </div>
        <div className="text-[11px] text-gray-400">Total buildings assessed: <span className="font-semibold text-gray-600">{d.total}</span></div>
      </div>
    )
  }

  if (reportKey === 'inventory_summary') {
    const d = summary.inventory_summary
    return (
      <div className="mt-3 space-y-1.5">
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-[11px] font-semibold text-gray-700">{d.current} added in {period.current}</span>
          <TrendBadge trend={d.trend} current={d.current} previous={d.previous} label={`vs ${period.previous}`} />
        </div>
        <div className="text-[11px] text-gray-400">Total buildings registered: <span className="font-semibold text-gray-600">{d.total}</span></div>
      </div>
    )
  }

  if (reportKey === 'inspection_findings') {
    const d = summary.inspection_findings
    return (
      <div className="mt-3 space-y-1.5">
        <div className="flex flex-wrap gap-1.5">
          <span className="text-[11px] font-medium text-red-700 bg-red-50 rounded-full px-2 py-0.5">Open: {d.open}</span>
          <span className="text-[11px] font-medium text-green-700 bg-green-50 rounded-full px-2 py-0.5">Resolved: {d.resolved}</span>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-[11px] text-gray-400">{d.current} recorded in {period.current}</span>
          <TrendBadge trend={d.trend} current={d.current} previous={d.previous} label={`vs ${period.previous}`} />
        </div>
      </div>
    )
  }

  return null
}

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
              <div className="rounded-lg border border-gray-200 overflow-x-auto">
                <table className="w-full text-sm min-w-[500px]">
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
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Close
            </button>
            <button
              onClick={onDownload}
              disabled={downloading}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors"
            >
              <Download size={14} /> {downloading ? 'Downloading…' : 'Download Report'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}

export default function ReportsPage() {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [preview, setPreview] = useState(null)
  const [previewType, setPreviewType] = useState(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [downloadingId, setDownloadingId] = useState(null)
  const [previewDownloading, setPreviewDownloading] = useState(false)
  const [loadingKey, setLoadingKey] = useState(null)

  const { data: reports, isLoading: reportsLoading } = useQuery({ queryKey: ['reports'], queryFn: reportService.list })
  const { data: summary } = useQuery({ queryKey: ['reports-auto-summary'], queryFn: reportService.autoSummary, refetchInterval: 60_000 })

  const handleGenerateDownload = async (reportType) => {
    setLoadingKey(reportType)
    try {
      const generated = await reportService.generate({ report_type: reportType })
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
      const data = await reportService.preview({ report_type: reportType })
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
      const generated = await reportService.generate({ report_type: previewType })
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
    { key: 'generated_by', label: 'Generated By', className: 'hidden sm:table-cell' },
    { key: 'generated_at', label: 'Generated At', className: 'hidden md:table-cell', render: r => formatDateTime(r.generated_at) },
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

  const periodLabel = summary?.period
    ? `${summary.period.current} vs ${summary.period.previous}`
    : null

  return (
    <div className="space-y-5">
      {/* Period label */}
      {periodLabel && (
        <p className="text-xs text-gray-400 font-medium">
          Auto-summary — comparing <span className="text-gray-600">{periodLabel}</span>
        </p>
      )}

      {/* Report type cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {REPORT_TYPES.map(rt => {
          const Icon = rt.icon
          const isLoading = loadingKey === rt.key
          return (
            <div key={rt.key} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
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
                    <div className="text-xs text-gray-500 mt-0.5 leading-relaxed">{rt.desc}</div>
                    <CardStats reportKey={rt.key} summary={summary} />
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
                    <Download size={13} /> {loadingKey === rt.key ? 'Downloading…' : 'Generate & Download'}
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* History */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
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
