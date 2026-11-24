import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Building2, FileText, AlertCircle, TriangleAlert, ArrowRight, TrendingUp, FileCheck, ShieldAlert } from 'lucide-react'
import StatCard from '../../components/ui/StatCard'
import Card from '../../components/ui/Card'
import { Table, Skeleton as TableSkeleton } from '../../components/ui/Table'
import { Skeleton, SkeletonGroup, BarsSkeleton } from '../../components/ui/Skeleton'
import { StatusBadge } from '../../components/ui/Badge'
import { formatDate } from '../../utils/formatters'
import { buildingService } from '../../services/buildings'
import { dashboardService } from '../../services/dashboard'
import BaseMap from '../../components/map/BaseMap'
import BuildingMarker from '../../components/map/BuildingMarker'

const COMPLIANCE_ITEMS = [
  { key: 'verified',  label: 'Verified',    color: '#059669', bg: '#D1FAE5' },
  { key: 'forReview', label: 'For Review',  color: '#D97706', bg: '#FEF3C7' },
  { key: 'expired',   label: 'Expired',     color: '#DC2626', bg: '#FEE2E2' },
  { key: 'revoked',   label: 'Revoked',     color: '#9CA3AF', bg: '#F3F4F6' },
]

function ComplianceBar({ label, count, total, color, bg }) {
  const pct = total ? Math.round((count / total) * 100) : 0
  return (
    <div className="flex items-center gap-3">
      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-center mb-1">
          <span className="text-xs font-medium text-gray-600">{label}</span>
          <span className="text-xs font-bold text-gray-700">{count} <span className="text-gray-400 font-normal">({pct}%)</span></span>
        </div>
        <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: bg }}>
          <div
            className="h-1.5 rounded-full transition-all duration-700 ease-out"
            style={{ width: `${pct}%`, backgroundColor: color }}
          />
        </div>
      </div>
    </div>
  )
}

export default function OverviewPage() {
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => dashboardService.stats(),
  })

  const { data: geojson, isLoading: geojsonLoading } = useQuery({
    queryKey: ['buildings-geojson'],
    queryFn: () => buildingService.geojson(),
  })

  const publicBuildings  = stats?.totals?.public_buildings  || 0
  const privateBuildings = stats?.totals?.private_buildings || 0
  const totalPermits     = stats?.totals?.permits           || 0
  const highHazard       = stats?.totals?.high_hazard_buildings || 0

  const byStatus  = stats?.permits_by_status || {}
  const verified  = byStatus['Verified']  || 0
  const forReview = byStatus['For Review'] || 0
  const expired   = byStatus['Expired']   || 0
  const revoked   = byStatus['Revoked']   || 0

  const byBldgStatus       = stats?.buildings_by_status || {}
  const forReviewBuildings = byBldgStatus['For Review']  || 0

  const counts = { verified, forReview, expired, revoked }
  const recentBuildings    = stats?.recent_buildings   || []
  const highRiskBuildings  = stats?.high_risk_buildings || []
  const highRiskCount      = stats?.high_risk_count     ?? 0

  const tableColumns = [
    {
      key: 'building_name',
      label: 'Building',
      render: r => (
        <Link to={`/buildings/${r.building_id}`} className="text-blue-600 hover:underline font-medium">
          {r.building_name}
        </Link>
      ),
    },
    { key: 'barangay_name', label: 'Barangay', className: 'hidden sm:table-cell' },
    { key: 'building_status', label: 'Status', render: r => <StatusBadge status={r.building_status} /> },
    { key: 'updated_at', label: 'Last Updated', render: r => formatDate(r.updated_at), className: 'hidden md:table-cell' },
  ]

  return (
    <div className="space-y-6">
      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard loading={statsLoading} title="Public Buildings"      value={publicBuildings}   subtitle="Government-owned"          icon={Building2}     color="blue"    />
        <StatCard loading={statsLoading} title="Private Buildings"     value={privateBuildings}  subtitle="Privately-owned"           icon={Building2}     color="gray"    />
        <StatCard loading={statsLoading} title="Verified Permits"      value={verified}          subtitle="All requirements met"      icon={FileCheck}     color="emerald" />
        <StatCard loading={statsLoading} title="Permits For Review"    value={forReview}         subtitle="Needs staff attention"     icon={FileText}      color="amber"   />
        <StatCard loading={statsLoading} title="Buildings For Review"  value={forReviewBuildings} subtitle="Pending verification"    icon={AlertCircle}   color="orange"  />
        <StatCard loading={statsLoading} title="High Hazard Exposure"  value={highHazard}        subtitle="Based on available data"   icon={TriangleAlert} color="red"     />
      </div>

      {/* Map + compliance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card
          title="Public Building Locations"
          className="lg:col-span-2"
          actions={
            <Link to="/map" className="flex items-center gap-1 text-xs text-blue-700 hover:text-blue-800 font-medium">
              View full map <ArrowRight size={12} />
            </Link>
          }
        >
          <div style={{ height: 300, borderRadius: 8, overflow: 'hidden' }}>
            {geojsonLoading ? (
              <SkeletonGroup label="Loading map…" className="h-full">
                <Skeleton className="h-full w-full rounded-xl" />
              </SkeletonGroup>
            ) : (
              <BaseMap zoom={11}>
                {geojson?.features?.map((f, i) => (
                  <BuildingMarker key={i} building={f} />
                ))}
              </BaseMap>
            )}
          </div>
        </Card>

        <Card
          title="Permit Compliance"
          actions={
            <span className="text-xs text-gray-400">{totalPermits} total</span>
          }
        >
          {statsLoading ? <BarsSkeleton rows={4} /> : (
            <div className="space-y-5">
              {COMPLIANCE_ITEMS.map(item => (
                <ComplianceBar
                  key={item.key}
                  label={item.label}
                  count={counts[item.key]}
                  total={totalPermits}
                  color={item.color}
                  bg={item.bg}
                />
              ))}
            </div>
          )}
          <div className="mt-5 pt-4 border-t border-gray-100">
            <Link to="/permits" className="flex items-center gap-1.5 text-xs text-blue-700 hover:text-blue-800 font-medium">
              <TrendingUp size={12} /> View all permits <ArrowRight size={12} />
            </Link>
          </div>
        </Card>
      </div>

      {/* Compliance Risk Alert */}
      {!statsLoading && highRiskCount > 0 && (
        <Card
          title="High Compliance Risk"
          actions={
            <Link to="/buildings" className="flex items-center gap-1 text-xs text-red-700 hover:text-red-800 font-medium">
              View all <ArrowRight size={12} />
            </Link>
          }
        >
          <div className="flex items-center gap-3 mb-4 p-3 bg-red-50 rounded-lg border border-red-100">
            <ShieldAlert size={16} className="text-red-600 flex-shrink-0" />
            <p className="text-xs text-red-700">
              <span className="font-semibold">{highRiskCount} building{highRiskCount !== 1 ? 's' : ''}</span> need attention — expired permits, missing permits, or pending review.
            </p>
          </div>
          <div className="space-y-2">
            {highRiskBuildings.map(b => (
              <div key={b.building_id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                <div className="min-w-0">
                  <Link to={`/buildings/${b.building_id}`} className="text-sm font-medium text-blue-700 hover:underline truncate block">
                    {b.building_name}
                  </Link>
                  <div className="text-[11px] text-gray-400 mt-0.5">{b.barangay_name}</div>
                </div>
                <span className="text-[11px] font-medium text-red-600 bg-red-50 border border-red-100 px-2 py-0.5 rounded-full ml-3 flex-shrink-0 whitespace-nowrap">
                  {b.risk_reason}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Recently updated */}
      <Card
        title="Recently Updated Buildings"
        actions={
          <Link to="/buildings" className="flex items-center gap-1 text-xs text-blue-700 hover:text-blue-800 font-medium">
            View all <ArrowRight size={12} />
          </Link>
        }
      >
        {statsLoading ? <TableSkeleton rows={5} cols={4} /> : (
          <Table columns={tableColumns} data={recentBuildings} emptyMessage="No buildings found." />
        )}
      </Card>
    </div>
  )
}
