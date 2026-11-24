import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Pencil, MapPin, FileText, TriangleAlert, TreePine, Activity, Building2, Plus, ChevronDown, X, ShieldAlert, Sparkles, CheckCircle } from 'lucide-react'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import { StatusBadge, RiskBadge } from '../../components/ui/Badge'
import { DetailSkeleton } from '../../components/ui/Skeleton'
import { formatDate, formatDateTime } from '../../utils/formatters'
import { buildingService } from '../../services/buildings'
import { lookupService } from '../../services/lookups'
import { permitService } from '../../services/permits'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../components/ui/Toast'
import BaseMap from '../../components/map/BaseMap'
import BuildingMarker from '../../components/map/BuildingMarker'

const TABS = [
  { key: 'details', label: 'Details', icon: FileText },
  { key: 'location', label: 'Location', icon: MapPin },
  { key: 'permits', label: 'Permits', icon: FileText },
  { key: 'hazard', label: 'Hazard Exposure', icon: TriangleAlert },
  { key: 'landscape', label: 'Landscape', icon: TreePine },
  { key: 'activity', label: 'Activity', icon: Activity },
]

function Field({ label, value }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-widest text-gray-500 mb-1">{label}</dt>
      <dd className="text-sm text-gray-800">{value || <span className="text-gray-400">—</span>}</dd>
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

export default function BuildingDetailPage() {
  const { id } = useParams()
  const { canEdit, isManagement, isPersonnel } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState('details')
  const [statusModal, setStatusModal] = useState(false)
  const [selectedStatusId, setSelectedStatusId] = useState('')

  const { data: building, isLoading } = useQuery({
    queryKey: ['building', id],
    queryFn: () => buildingService.get(id),
  })

  const { data: lookups } = useQuery({ queryKey: ['lookups'], queryFn: lookupService.all })

  const statusMutation = useMutation({
    mutationFn: (building_status_id) => buildingService.update(id, { building_status_id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['building', id] })
      queryClient.invalidateQueries({ queryKey: ['buildings'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      toast({ message: 'Building status updated.' })
      setStatusModal(false)
    },
    onError: () => toast({ message: 'Failed to update status.', type: 'error' }),
  })

  const openStatusModal = () => {
    setSelectedStatusId(String(building.building_status_id ?? ''))
    setStatusModal(true)
  }

  const TYPE_MAP = {
    water: ['Water Body', 'Natural Water'], riverbank: ['River Bank', 'Waterway'],
    wetland: ['Wetland', 'Wetland Area'], wood: ['Woodland', 'Vegetation'],
    forest: ['Forest', 'Vegetation'], beach: ['Beach', 'Coastal Feature'],
    coastline: ['Coastline', 'Coastal Feature'], mangrove: ['Mangrove', 'Coastal Vegetation'],
    scrub: ['Scrubland', 'Vegetation'], grassland: ['Grassland', 'Vegetation'],
    cliff: ['Cliff', 'Terrain'], bay: ['Bay', 'Coastal Feature'],
    farmland: ['Farmland', 'Agricultural Land'], orchard: ['Orchard', 'Agricultural Land'],
    aquaculture: ['Aquaculture Area', 'Water Body'], meadow: ['Meadow', 'Vegetation'],
    reservoir: ['Reservoir', 'Water Body'], river: ['River', 'Waterway'],
    stream: ['Stream', 'Waterway'], canal: ['Canal', 'Waterway'],
    drain: ['Drainage Canal', 'Waterway'],
  }

  function haversine(lat1, lng1, lat2, lng2) {
    const R = 6371000, dLat = (lat2 - lat1) * Math.PI / 180, dLng = (lng2 - lng1) * Math.PI / 180
    const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180) * Math.cos(lat2*Math.PI/180) * Math.sin(dLng/2)**2
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)))
  }

  async function fetchOverpass(query) {
    const body = `data=${encodeURIComponent(query)}`
    const opts = { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body }
    const mirrors = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']
    for (const url of mirrors) {
      try {
        const r = await fetch(url, opts)
        if (r.ok) return r.json()
      } catch { /* try next */ }
    }
    return null
  }

  // Philippine context fallback when OSM returns nothing
  function philippineFallback(lat, lng) {
    const isCoastal = lng > 121.5  // eastern Mindoro coast
    const features = [
      { feature_name: 'Agricultural / Rice Field', feature_type: 'Agricultural Land', distance_m: null, assessment_notes: 'Context-based estimate — verify on-site.' },
      { feature_name: 'Coconut / Tropical Vegetation', feature_type: 'Vegetation', distance_m: null, assessment_notes: 'Context-based estimate — verify on-site.' },
    ]
    if (isCoastal) {
      features.push({ feature_name: 'Coastal Area / Shoreline', feature_type: 'Coastal Feature', distance_m: null, assessment_notes: 'Context-based estimate — verify on-site.' })
      features.push({ feature_name: 'Mangrove / Estuary', feature_type: 'Coastal Vegetation', distance_m: null, assessment_notes: 'Context-based estimate — verify on-site.' })
    } else {
      features.push({ feature_name: 'Creek / Drainage Channel', feature_type: 'Waterway', distance_m: null, assessment_notes: 'Context-based estimate — verify on-site.' })
    }
    return features
  }

  const autoDetectMutation = useMutation({
    mutationFn: async () => {
      if (!building?.latitude || !building?.longitude) throw new Error('No coordinates')
      const lat = building.latitude, lng = building.longitude, r = 500
      const q = `[out:json][timeout:20];(way(around:${r},${lat},${lng})[natural];way(around:${r},${lat},${lng})[landuse];way(around:${r},${lat},${lng})[waterway];node(around:200,${lat},${lng})[natural];);out center tags;`
      const json = await fetchOverpass(q)
      const seen = {}, features = []
      for (const el of (json?.elements || [])) {
        const tags = el.tags || {}
        const key = tags.natural || tags.landuse || tags.waterway
        if (!key || !TYPE_MAP[key] || seen[key]) continue
        seen[key] = true
        const [featureName, featureType] = TYPE_MAP[key]
        const name = tags.name ? `${tags.name} (${featureName})` : featureName
        const dist = el.center ? haversine(lat, lng, el.center.lat, el.center.lon) : null
        features.push({ feature_name: name, feature_type: featureType, distance_m: dist, assessment_notes: 'Auto-detected from OpenStreetMap.' })
      }
      const toSave = features.length ? features : philippineFallback(lat, lng)
      return buildingService.importLandscapeFeatures(id, toSave)
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['building', id] })
      const count = Array.isArray(data) ? data.length : 0
      toast({ message: count ? `${count} landscape feature(s) detected.` : 'No features found nearby.' })
    },
    onError: () => toast({ message: 'Detection failed. No coordinates set.', type: 'error' }),
  })

  const [hazardPrediction, setHazardPrediction] = useState(null)

  const predictHazardMutation = useMutation({
    mutationFn: () => buildingService.predictHazardKnn(building.latitude, building.longitude),
    onSuccess: (data) => setHazardPrediction(data),
    onError: () => toast({ message: 'Prediction failed. Try again later.', type: 'error' }),
  })

  const applyHazardMutation = useMutation({
    mutationFn: (assessments) => buildingService.importHazardAssessments(id, assessments),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['building', id] })
      setHazardPrediction(null)
      toast({ message: 'Hazard assessments saved.' })
    },
    onError: () => toast({ message: 'Failed to save assessments.', type: 'error' }),
  })

  // Live permits query — always fresh, independent of building cache
  const { data: permitsData, isLoading: permitsLoading } = useQuery({
    queryKey: ['permits', { buildingId: id }],
    queryFn: () => permitService.list({ building_id: id }),
    enabled: tab === 'permits',
  })
  const permits = permitsData?.data || []

  if (isLoading) return <DetailSkeleton tabs={6} fields={12} action={canEdit} />
  if (!building) return <div className="text-center py-16 text-gray-400">Building not found.</div>

  return (
    <>
    <div className="space-y-4">
      {/* Header card */}
      <Card>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
              <Building2 size={20} className="text-blue-700" />
            </div>
            <div>
              <div className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-0.5">{building.building_code}</div>
              <h2 className="text-lg font-semibold text-gray-900">{building.building_name}</h2>
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                <StatusBadge status={building.building_status} />
                {building.ownership_type && (
                  <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${building.ownership_type === 'Public' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>
                    {building.ownership_type} Building
                  </span>
                )}
                {building.building_type && <span className="text-xs text-gray-600 bg-gray-100 px-2.5 py-0.5 rounded-full">{building.building_type}</span>}
                {building.barangay_name && (
                  <span className="flex items-center gap-1 text-xs text-gray-500">
                    <MapPin size={11} />{building.barangay_name}
                  </span>
                )}
                {building.compliance_score && (() => {
                  const s = building.compliance_score
                  const styles = { Low: 'bg-green-50 text-green-700', Medium: 'bg-amber-50 text-amber-700', High: 'bg-red-50 text-red-700 border border-red-200' }
                  return (
                    <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${styles[s.level]}`}>
                      <ShieldAlert size={11} /> {s.level} Risk ({s.score})
                    </span>
                  )
                })()}
              </div>
            </div>
          </div>
          {canEdit && (
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={openStatusModal}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-200 text-gray-700 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-700 transition-colors"
              >
                <Pencil size={13} /> Change Status
              </button>
              <button
                onClick={openStatusModal}
                className="sm:hidden p-2 rounded-lg border border-gray-200 text-gray-700 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-700 transition-colors"
                title="Change Status"
              >
                <Pencil size={14} />
              </button>
              <Link to={`/buildings/${id}/edit`}>
                <Button variant="secondary" size="sm"><Pencil size={14} /> <span className="hidden sm:inline">Edit</span></Button>
              </Link>
            </div>
          )}
        </div>
      </Card>

      <TabBar tabs={isPersonnel ? TABS.filter(t => t.key !== 'activity') : TABS} active={tab} onSelect={(key) => {
        setTab(key)
        if (key === 'landscape' && building && !(building.landscape_features?.length) && building.latitude && !autoDetectMutation.isPending) {
          autoDetectMutation.mutate()
        }
      }} />

      {tab === 'details' && (
        <Card title="Building Information">
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5">
            <Field label="Building Code" value={building.building_code} />
            <Field label="Building Name" value={building.building_name} />
            <Field label="Ownership Type" value={building.ownership_type ? `${building.ownership_type} Building` : null} />
            <Field label="Type" value={building.building_type} />
            <Field label="Status" value={<StatusBadge status={building.building_status} />} />
            <Field label="Barangay" value={building.barangay_name} />
            <Field label="Street Address" value={building.street_address} />
            <Field label="Managing Office" value={building.managing_office} />
            <Field label="Year Built" value={building.year_built} />
            <Field label="Risk Level" value={building.risk_level ? <RiskBadge level={building.risk_level} /> : null} />
            <Field label="Description" value={building.description} />
            <Field label="Created At" value={formatDateTime(building.created_at)} />
            <Field label="Last Updated" value={formatDateTime(building.updated_at)} />
          </dl>
        </Card>
      )}

      {tab === 'location' && (
        <Card title="Location & Coordinates">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div style={{ height: 300, borderRadius: 8, overflow: 'hidden' }}>
              {building.latitude ? (
                <BaseMap center={[building.latitude, building.longitude]} zoom={15}>
                  <BuildingMarker building={building} />
                </BaseMap>
              ) : (
                <div className="h-full bg-gray-50 rounded-xl flex items-center justify-center text-sm text-gray-400">
                  No coordinates recorded
                </div>
              )}
            </div>
            <dl className="space-y-4">
              <Field label="Latitude" value={building.latitude} />
              <Field label="Longitude" value={building.longitude} />
              <Field label="Elevation (m)" value={building.elevation_m} />
              <Field label="Coordinate Source" value={building.coordinate_source} />
              <Field label="Verified At" value={formatDateTime(building.verified_at)} />
            </dl>
          </div>
        </Card>
      )}

      {tab === 'permits' && (
        <Card title="Linked Permits">
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs text-gray-500">
              {permitsLoading ? 'Loading…' : `${permits.length} permit record${permits.length !== 1 ? 's' : ''} on file`}
            </p>
            {canEdit && (
              <Link
                to={`/permits/new?building_id=${id}`}
                className="flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
              >
                <Plus size={12} /> Add Permit
              </Link>
            )}
          </div>
          {permitsLoading ? (
            <div className="space-y-2">
              {[1,2,3].map(i => <div key={i} className="h-14 rounded-lg bg-gray-100 animate-pulse" />)}
            </div>
          ) : permits.length ? (
            <div className="space-y-2">
              {permits.map(p => (
                <div key={p.permit_id} className="flex items-center justify-between p-3.5 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                  <div>
                    <Link to={`/permits/${p.permit_id}`} className="text-sm font-medium text-blue-700 hover:underline">{p.permit_number}</Link>
                    <div className="text-xs text-gray-500 mt-0.5">{p.permit_type} · Issued {formatDate(p.issue_date)}</div>
                  </div>
                  <StatusBadge status={p.permit_status} />
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <FileText size={32} className="text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-400">No permit records linked to this building.</p>
              {canEdit && (
                <Link
                  to={`/permits/new?building_id=${id}`}
                  className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg text-white bg-blue-700 hover:bg-blue-800 transition-colors"
                >
                  <Plus size={14} /> Add Permit
                </Link>
              )}
            </div>
          )}
        </Card>
      )}

      {tab === 'hazard' && (
        <Card title="Hazard Exposure Assessment">
          <div className="flex items-center justify-between mb-4 pb-4 border-b border-gray-100">
            <p className="text-xs text-gray-500">
              Based on PAGASA/MGB data and ML prediction. Not a structural safety assessment.
            </p>
            {building.latitude && (
              <button
                onClick={() => { setHazardPrediction(null); predictHazardMutation.mutate() }}
                disabled={predictHazardMutation.isPending}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 disabled:opacity-50 transition-colors flex-shrink-0 ml-3"
              >
                <Sparkles size={12} />
                {predictHazardMutation.isPending ? 'Predicting…' : 'Hazard Prediction'}
              </button>
            )}
          </div>

          {/* ML Prediction result */}
          {hazardPrediction && hazardPrediction.predictions?.length > 0 && (
            <div className="mb-4 p-4 bg-blue-50 rounded-xl border border-blue-100">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Sparkles size={14} className="text-blue-600" />
                  <span className="text-xs font-semibold text-blue-800">
                    GeoPermit Prediction ({hazardPrediction.neighbors_used} nearby buildings, avg {hazardPrediction.avg_distance_m} m)
                  </span>
                </div>
                {canEdit && (
                  <button
                    onClick={() => applyHazardMutation.mutate(hazardPrediction.predictions.map(p => ({
                      hazard_type_id:   p.hazard_type_id,
                      hazard_level:     p.hazard_level,
                      dataset_name:     p.dataset_name,
                      assessment_notes: p.assessment_notes,
                    })))}
                    disabled={applyHazardMutation.isPending}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 transition-colors"
                  >
                    <CheckCircle size={12} />
                    {applyHazardMutation.isPending ? 'Saving…' : 'Apply Prediction'}
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {hazardPrediction.predictions.map((p, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-white rounded-lg border border-blue-100">
                    <div>
                      <div className="text-sm font-medium text-gray-800">{p.hazard_type}</div>
                      <div className="text-xs text-gray-400 mt-0.5">{p.confidence}% confidence</div>
                    </div>
                    <RiskBadge level={p.hazard_level} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {hazardPrediction && hazardPrediction.predictions?.length === 0 && (
            <div className="mb-4 p-3 bg-amber-50 rounded-lg border border-amber-100 text-xs text-amber-700">
              No nearby buildings with hazard data found. Add hazard data to other buildings first to enable KNN prediction.
            </div>
          )}

          {/* Existing assessments */}
          {building.hazard_assessments?.length ? (
            <div className="space-y-3">
              {building.hazard_assessments.map(h => (
                <div key={h.hazard_assessment_id} className="flex items-start justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <div className="text-sm font-semibold text-gray-800">{h.hazard_type}</div>
                    <div className="text-xs text-gray-500 mt-0.5">{h.dataset_name}{h.assessment_date ? ` · ${formatDate(h.assessment_date)}` : ''}</div>
                    {h.assessment_notes && <div className="text-xs text-gray-400 mt-0.5 italic">{h.assessment_notes}</div>}
                  </div>
                  <RiskBadge level={h.hazard_level} />
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <TriangleAlert size={32} className="text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-400">
                {building.latitude
                  ? 'No hazard assessment data yet. Click "Predict with ML" to generate one.'
                  : 'No hazard assessment data. Add coordinates on the Location tab to enable ML prediction.'}
              </p>
            </div>
          )}
        </Card>
      )}

      {tab === 'landscape' && (
        <Card title="Landscape Features">
          <p className="text-xs text-gray-500 mb-4">
            {autoDetectMutation.isPending ? 'Detecting…' : `${building.landscape_features?.length ?? 0} feature${(building.landscape_features?.length ?? 0) !== 1 ? 's' : ''} detected`}
          </p>
          {autoDetectMutation.isPending ? (
            <div className="space-y-2">
              {[1,2,3].map(i => <div key={i} className="h-14 rounded-lg bg-gray-100 animate-pulse" />)}
              <p className="text-xs text-center text-gray-400 mt-2">Auto-detecting landscape features from map data…</p>
            </div>
          ) : building.landscape_features?.length ? (
            <div className="space-y-3">
              {building.landscape_features.map(l => (
                <div key={l.assessment_id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <div className="text-sm font-semibold text-gray-800">{l.feature_name}</div>
                    <div className="text-xs text-gray-500">{l.feature_type}</div>
                    {l.assessment_notes && <div className="text-xs text-gray-400 mt-0.5 italic">{l.assessment_notes}</div>}
                  </div>
                  {l.distance_m != null && (
                    <span className="text-xs font-medium text-gray-600 bg-gray-100 px-2.5 py-1 rounded">{l.distance_m} m</span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <TreePine size={32} className="text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-400">
                {building.latitude ? 'No features found nearby.' : 'No coordinates set — add them on the Location tab to enable auto-detection.'}
              </p>
            </div>
          )}
        </Card>
      )}

      {tab === 'activity' && (
        <Card title="Activity Log">
          {building.activity_logs?.length ? (
            <div className="space-y-3">
              {building.activity_logs.map(log => (
                <div key={log.log_id} className="flex items-start gap-3 text-sm">
                  <div className="w-2 h-2 rounded-full bg-blue-600 mt-1.5 flex-shrink-0" />
                  <div>
                    <span className="font-medium text-gray-800">{log.user_name || 'System'}</span>
                    <span className="text-gray-500"> — {log.action}</span>
                    <div className="text-xs text-gray-400 mt-0.5">{formatDateTime(log.created_at)}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Activity size={32} className="text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-400">No activity log entries found.</p>
            </div>
          )}
        </Card>
      )}
    </div>

    {/* Change Building Status Modal */}
    {statusModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
        <div className="bg-white rounded-xl shadow-xl border border-gray-100 w-full max-w-sm mx-4 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-800">Change Building Status</h3>
            <button onClick={() => setStatusModal(false)} className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100">
              <X size={15} />
            </button>
          </div>
          <p className="text-xs text-gray-500 mb-4">
            <span className="font-medium text-gray-700">{building.building_name}</span>
            {building.building_code && <span className="ml-1 font-mono text-gray-400">({building.building_code})</span>}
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
            <button onClick={() => setStatusModal(false)} className="px-4 py-2 text-sm rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 font-medium">
              Cancel
            </button>
            <button
              disabled={!selectedStatusId || statusMutation.isPending}
              onClick={() => statusMutation.mutate(Number(selectedStatusId))}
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
