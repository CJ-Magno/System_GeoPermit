import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { X, Layers, ChevronDown } from 'lucide-react'
import { MapContainer, TileLayer, LayersControl } from 'react-leaflet'
import { StatusBadge, RiskBadge } from '../../components/ui/Badge'
import BuildingMarker from '../../components/map/BuildingMarker'
import HazardLayer from '../../components/map/HazardLayer'
import BarangayLayer from '../../components/map/BarangayLayer'
import RiskLegend from '../../components/map/RiskLegend'
import { buildingService } from '../../services/buildings'
import { hazardService } from '../../services/hazards'
import { lookupService } from '../../services/lookups'
import { BONGABONG_CENTER, BONGABONG_ZOOM } from '../../components/map/BaseMap'

function SelectedPanel({ building, onClose }) {
  if (!building) return null
  const b = building.properties || building
  return (
    <div className="absolute bottom-4 left-4 z-[1000] bg-white rounded-xl shadow-lg border border-gray-200 w-72 p-4">
      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <div className="text-xs text-gray-400">{b.building_code}</div>
          <div className="text-sm font-semibold text-[#0F1E3D]">{b.building_name}</div>
          <div className="text-xs text-gray-500">{b.barangay_name}</div>
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-700 mt-0.5"><X size={15} /></button>
      </div>
      <div className="flex items-center gap-2 mb-3">
        <RiskBadge level={b.risk_level} />
        <StatusBadge status={b.building_status} />
      </div>
      <Link to={`/buildings/${b.building_id}`} className="block w-full text-center text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg py-2 transition-colors">
        View building record →
      </Link>
    </div>
  )
}

function FilterPanel({ barangayId, setBarangayId, riskLevel, setRiskLevel, showFlood, setShowFlood, showLandslide, setShowLandslide, showBoundaries, setShowBoundaries, barangays }) {
  const [open, setOpen] = useState(true)
  return (
    <div className="absolute top-4 left-4 z-[1000] bg-white rounded-xl shadow-lg border border-gray-200 w-56">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center justify-between w-full px-4 py-3 text-sm font-semibold text-[#0F1E3D]"
      >
        <span className="flex items-center gap-2"><Layers size={14} />Layers & Filters</span>
        <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-3 border-t border-gray-100">
          <div className="pt-3">
            <label className="block text-xs font-medium text-gray-600 mb-1">Barangay</label>
            <select className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded-lg" value={barangayId} onChange={e => setBarangayId(e.target.value)}>
              <option value="">All barangays</option>
              {barangays?.map(b => <option key={b.barangay_id} value={b.barangay_id}>{b.barangay_name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Risk Level</label>
            <select className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded-lg" value={riskLevel} onChange={e => setRiskLevel(e.target.value)}>
              <option value="">All risk levels</option>
              <option value="High">High</option>
              <option value="Moderate-to-High">Moderate-to-High</option>
              <option value="Moderate">Moderate</option>
              <option value="Low">Low</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-gray-600">Hazard Layers</label>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={showFlood} onChange={e => setShowFlood(e.target.checked)} className="accent-blue-600" />
              <span className="w-3 h-3 rounded-sm inline-block" style={{ background: '#3B82F6', opacity: 0.6 }} />
              Flood Hazard
            </label>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={showLandslide} onChange={e => setShowLandslide(e.target.checked)} className="accent-orange-600" />
              <span className="w-3 h-3 rounded-sm inline-block" style={{ background: '#EA580C', opacity: 0.6 }} />
              Landslide Hazard
            </label>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={showBoundaries} onChange={e => setShowBoundaries(e.target.checked)} className="accent-gray-600" />
              <span className="w-3 h-3 rounded-sm inline-block border border-blue-400" style={{ background: 'transparent' }} />
              Barangay Boundaries
            </label>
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
        zoomControl={true}
      >
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap contributors" />

        {showFlood && floodLayer && <HazardLayer geojson={floodLayer} />}
        {showLandslide && landslideLayer && <HazardLayer geojson={landslideLayer} />}
        {showBoundaries && boundaries && <BarangayLayer geojson={boundaries} />}

        {filteredFeatures.map((f, i) => (
          <BuildingMarker
            key={i}
            building={f}
            onClick={() => setSelectedBuilding(f)}
          />
        ))}
      </MapContainer>

      <FilterPanel
        barangayId={barangayId} setBarangayId={setBarangayId}
        riskLevel={riskLevel} setRiskLevel={setRiskLevel}
        showFlood={showFlood} setShowFlood={setShowFlood}
        showLandslide={showLandslide} setShowLandslide={setShowLandslide}
        showBoundaries={showBoundaries} setShowBoundaries={setShowBoundaries}
        barangays={lookups?.barangays}
      />

      <div className="absolute bottom-4 right-4 z-[1000]">
        <RiskLegend />
      </div>

      <SelectedPanel building={selectedBuilding} onClose={() => setSelectedBuilding(null)} />
    </div>
  )
}
