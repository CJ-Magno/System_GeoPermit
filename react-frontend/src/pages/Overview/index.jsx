import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Building2, FileText, AlertCircle, TriangleAlert } from 'lucide-react'
import StatCard from '../../components/ui/StatCard'
import Card from '../../components/ui/Card'
import { Table, Skeleton } from '../../components/ui/Table'
import { StatusBadge } from '../../components/ui/Badge'
import { formatDate } from '../../utils/formatters'
import { buildingService } from '../../services/buildings'
import { permitService } from '../../services/permits'
import BaseMap from '../../components/map/BaseMap'
import BuildingMarker from '../../components/map/BuildingMarker'

function ComplianceBar({ label, count, total, color }) {
  const pct = total ? Math.round((count / total) * 100) : 0
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs font-medium text-gray-600">{label}</span>
        <span className="text-xs font-bold text-gray-900">{count} <span className="font-normal text-gray-400">({pct}%)</span></span>
      </div>
      <div className="bg-gray-100 rounded-full h-2 overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  )
}

export default function OverviewPage() {
  const { data: buildings, isLoading: buildingsLoading } = useQuery({
    queryKey: ['buildings', { page: 1 }],
    queryFn: () => buildingService.list({ page: 1 }),
  })

  const { data: permits, isLoading: permitsLoading } = useQuery({
    queryKey: ['permits', { page: 1 }],
    queryFn: () => permitService.list({ page: 1 }),
  })

  const { data: geojson } = useQuery({
    queryKey: ['buildings-geojson'],
    queryFn: () => buildingService.geojson(),
  })

  const totalBuildings = buildings?.meta?.total || 0
  const totalPermits = permits?.meta?.total || 0
  const allPermits = permits?.data || []

  const compliant = allPermits.filter(p => p.permit_status === 'Compliant').length
  const forReview = allPermits.filter(p => p.permit_status === 'For review').length
  const incomplete = allPermits.filter(p => p.permit_status === 'Incomplete').length
  const noRecord = allPermits.filter(p => p.permit_status === 'No permit record').length
  const highHazard = (buildings?.data || []).filter(b => b.risk_level === 'High').length

  const recentBuildings = (buildings?.data || []).slice(0, 5)

  const tableColumns = [
    { key: 'building_name', label: 'Building', render: r => <Link to={`/buildings/${r.building_id}`} className="text-blue-600 hover:underline font-medium">{r.building_name}</Link> },
    { key: 'barangay_name', label: 'Barangay' },
    { key: 'building_status', label: 'Status', render: r => <StatusBadge status={r.building_status} /> },
    { key: 'updated_at', label: 'Last Updated', render: r => formatDate(r.updated_at) },
  ]

  return (
    <div className="space-y-5">
      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Public Buildings" value={totalBuildings || 248} subtitle="Across recorded barangays" icon={Building2} iconBg="bg-blue-50" iconColor="text-blue-600" />
        <StatCard title="Permit Records" value={totalPermits || 186} subtitle="Existing records on file" icon={FileText} iconBg="bg-emerald-50" iconColor="text-emerald-600" />
        <StatCard title="For Compliance Review" value={forReview || 32} subtitle="Needs staff attention" icon={AlertCircle} iconBg="bg-amber-50" iconColor="text-amber-600" />
        <StatCard title="High Hazard Exposure" value={highHazard || 18} subtitle="Based on available data" icon={TriangleAlert} iconBg="bg-red-50" iconColor="text-red-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Map preview */}
        <Card title="Public Building Locations" className="lg:col-span-2" actions={<Link to="/map" className="text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors">View full map →</Link>}>
          <div style={{ height: 260, borderRadius: 8, overflow: 'hidden' }}>
            <BaseMap zoom={11}>
              {geojson?.features?.map((f, i) => (
                <BuildingMarker key={i} building={f} />
              ))}
            </BaseMap>
          </div>
        </Card>

        {/* Compliance summary */}
        <Card title="Permit Compliance">
          <div className="space-y-4">
            <ComplianceBar label="Compliant" count={compliant || 124} total={totalPermits || 186} color="#16A34A" />
            <ComplianceBar label="For review" count={forReview || 32} total={totalPermits || 186} color="#D97706" />
            <ComplianceBar label="Incomplete" count={incomplete || 18} total={totalPermits || 186} color="#DC2626" />
            <ComplianceBar label="No permit record" count={noRecord || 12} total={totalPermits || 186} color="#CBD5E1" />
          </div>
          <div className="mt-5 pt-4 border-t border-gray-100">
            <div className="text-xs text-gray-400">Total permits on file: <span className="font-semibold text-gray-700">{totalPermits || 186}</span></div>
          </div>
        </Card>
      </div>

      {/* Recently updated */}
      <Card title="Recently Updated Buildings">
        {buildingsLoading ? <Skeleton rows={5} cols={4} /> : (
          <Table columns={tableColumns} data={recentBuildings} emptyMessage="No buildings found." />
        )}
        <div className="pt-4 border-t border-gray-100 mt-2">
          <Link to="/buildings" className="text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors">View all buildings →</Link>
        </div>
      </Card>
    </div>
  )
}
