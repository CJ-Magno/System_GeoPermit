import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { X, Layers, ChevronDown, Building2 } from 'lucide-react'
import { MapContainer, TileLayer, ZoomControl } from 'react-leaflet'
import { StatusBadge, RiskBadge } from '../../components/ui/Badge'
import BuildingMarker from '../../components/map/BuildingMarker'
import HazardLayer from '../../components/map/HazardLayer'
import BarangayLayer from '../../components/map/BarangayLayer'
import RiskLegend from '../../components/map/RiskLegend'
import { buildingService } from '../../services/buildings'
import { hazardService } from '../../services/hazards'
import { lookupService } from '../../services/lookups'
import { riskHex } from '../../utils/riskColors'
import { BONGABONG_CENTER, BONGABONG_ZOOM } from '../../components/map/BaseMap'

function Toggle({ checked, onChange }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative w-9 h-5 rounded-full transition-colors flex-shrink-0 ${checked ? 'bg-blue-500' : 'bg-gray-300'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform duration-150 ${checked ? 'translate-x-4' : ''}`} />
    </button>
  )
}

function SelectedPanel({ building, onClose }) {
  if (!building) return null
  const b = building.properties || building
  const color = riskHex(b.risk_level)
  return (
    <div className="absolute bottom-6 left-4 z-[1000] bg-white rounded-2xl shadow-2xl border border-gray-100 w-72 overflow-hidden">
      <div className="h-1" style={{ background: color }} />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2.5">
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-0.5">{b.building_code}</div>
            <div className="text-sm font-bold text-gray-900 leading-snug">{b.building_name}</div>
            <div className="text-xs text-gray-500 mt-0.5">{b.barangay_name}{b.building_type ? ` · ${b.building_type}` : ''}</div>
          </div>
          <button onClick={onClose} className="flex-shrink-0 w-7 h-7 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors mt-0.5">
            <X size={13} className="text-gray-500" />
          </button>
        </div>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <RiskBadge level={b.risk_level} />
          <StatusBadge status={b.building_status} />
        </div>
        <Link to={`/buildings/${b.building_id}`} className="flex items-center justify-center gap-1.5 w-full py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors">
          <Building2 size={12} />
          View Building Record
        </Link>
      </div>
    </div>
  )
}

function FilterPanel({ barangayId, setBarangayId, riskLevel, setRiskLevel, showFlood, setShowFlood, showLandslide, setShowLandslide, showBoundaries, setShowBoundaries, barangays, buildingCount }) {
  const [open, setOpen] = useState(true)
  return (
    <div className="absolute top-4 left-4 z-[1000] w-60">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 bg-white rounded-2xl shadow-lg border border-gray-100 px-3.5 py-2.5 w-full mb-2 hover:shadow-xl transition-shadow"
      >
        <Layers size={15} className="text-blue-600 flex-shrink-0" />
        <span className="text-sm font-semibold text-gray-800 flex-1 text-left">Filters & Layers</span>
        {buildingCount != null && (
          <span className="text-[10px] font-bold text-blue-600 bg-blue-50 rounded-full px-1.5 py-0.5">{buildingCount}</span>
        )}
        <ChevronDown size={13} className={`text-gray-400 flex-shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-4 space-y-4">
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Barangay</label>
            <select
              className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={barangayId} onChange={e => setBarangayId(e.target.value)}
            >
              <option value="">All barangays</option>
              {barangays?.map(b => <option key={b.barangay_id} value={b.barangay_id}>{b.barangay_name}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Risk Level</label>
            <select
              className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={riskLevel} onChange={e => setRiskLevel(e.target.value)}
            >
              <option value="">All levels</option>
              <option value="High">High</option>
              <option value="Moderate-to-High">Moderate-to-High</option>
              <option value="Moderate">Moderate</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div className="border-t border-gray-100 pt-4">
            <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">Overlay Layers</div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded flex-shrink-0" style={{ background: '#3B82F6', opacity: 0.75 }} />
                  <span className="text-xs text-gray-700">Flood Hazard</span>
                </div>
                <Toggle checked={showFlood} onChange={setShowFlood} />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded flex-shrink-0" style={{ background: '#EA580C', opacity: 0.75 }} />
                  <span className="text-xs text-gray-700">Landslide</span>
                </div>
                <Toggle checked={showLandslide} onChange={setShowLandslide} />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded border border-blue-400 flex-shrink-0" style={{ background: 'transparent' }} />
                  <span className="text-xs text-gray-700">Barangay Bounds</span>
                </div>
                <Toggle checked={showBoundaries} onChange={setShowBoundaries} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function MapPage() {
  const [selectedBuilding, setSelectedBuilding] = useState(null)
  const [barangayId, setBarangayId] = useState('')
  const [riskLevel, setRiskLevel] = useState('')
  const [showFlood, setShowFlood] = useState(true)
  const [showLandslide, setShowLandslide] = useState(true)
  const [showBoundaries, setShowBoundaries] = useState(true)

  const { data: geojson } = useQuery({ queryKey: ['buildings-geojson'], queryFn: () => buildingService.geojson() })
  const { data: floodLayer } = useQuery({ queryKey: ['hazard-flood'], queryFn: () => hazardService.layers('flood'), enabled: showFlood })
  const { data: landslideLayer } = useQuery({ queryKey: ['hazard-landslide'], queryFn: () => hazardService.layers('landslide'), enabled: showLandslide })
  const { data: boundaries } = useQuery({ queryKey: ['barangay-boundaries'], queryFn: () => hazardService.barangayBoundaries(), enabled: showBoundaries })
  const { data: lookups } = useQuery({ queryKey: ['lookups'], queryFn: lookupService.all })

  const filteredFeatures = (geojson?.features || []).filter(f => {
    const p = f.properties
    if (barangayId && String(p.barangay_id) !== String(barangayId)) return false
    if (riskLevel && p.risk_level !== riskLevel) return false
    return true
  })

  return (
    <div className="relative" style={{ height: 'calc(100vh - 64px)', marginLeft: -24, marginRight: -24, marginBottom: -24 }}>
      <MapContainer
        center={BONGABONG_CENTER}
        zoom={BONGABONG_ZOOM}
        style={{ height: '100%', width: '100%' }}
        zoomControl={false}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />

        {showFlood && floodLayer && <HazardLayer data={floodLayer} />}
        {showLandslide && landslideLayer && <HazardLayer data={landslideLayer} />}
        {showBoundaries && boundaries && <BarangayLayer data={boundaries} />}

        {filteredFeatures.map((f, i) => (
          <BuildingMarker
            key={i}
            building={f}
            onClick={() => setSelectedBuilding(f)}
          />
        ))}

        <ZoomControl position="bottomright" />
      </MapContainer>

      <FilterPanel
        barangayId={barangayId} setBarangayId={setBarangayId}
        riskLevel={riskLevel} setRiskLevel={setRiskLevel}
        showFlood={showFlood} setShowFlood={setShowFlood}
        showLandslide={showLandslide} setShowLandslide={setShowLandslide}
        showBoundaries={showBoundaries} setShowBoundaries={setShowBoundaries}
        barangays={lookups?.barangays}
        buildingCount={filteredFeatures.length}
      />

      <div className="absolute bottom-24 right-4 z-[1000]">
        <RiskLegend />
      </div>

      <SelectedPanel building={selectedBuilding} onClose={() => setSelectedBuilding(null)} />
    </div>
  )
}
