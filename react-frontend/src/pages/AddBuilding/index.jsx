import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, TriangleAlert, Layers } from 'lucide-react'
import { emptyHazardRow, hazardsPayload } from '../../components/HazardRiskFields'
import { RiskBadge } from '../../components/ui/Badge'
import { hazardService } from '../../services/hazards'
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { buildingService } from '../../services/buildings'
import { lookupService } from '../../services/lookups'
import { FormSkeleton } from '../../components/ui/Skeleton'
import { BONGABONG_CENTER } from '../../components/map/BaseMap'
import { isInsideBongabong, RESTRICT_PROPS } from '../../components/map/BongabongBoundary'

// Mirrors the Basic Information / Location / Coordinates / Other cards below
const BUILDING_FORM_SKELETON = [{ fields: 3 }, { fields: 3 }, { fields: 4, map: true }, { fields: 1, textarea: true }]

const TILES = {
  street:    { url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: '&copy; OpenStreetMap contributors' },
  satellite: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attribution: 'Tiles &copy; Esri' },
}

const PIN_ICON = L.divIcon({
  className: '',
  iconSize: [28, 40],
  iconAnchor: [14, 40],
  html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 40" width="28" height="40">
    <path d="M14 0C6.27 0 0 6.27 0 14c0 9.63 14 26 14 26S28 23.63 28 14C28 6.27 21.73 0 14 0z" fill="#3B82F6" stroke="#fff" stroke-width="2"/>
    <circle cx="14" cy="14" r="5" fill="#fff"/>
  </svg>`,
})

function LocationPicker({ lat, lng, onChange }) {
  const [outside, setOutside] = useState(false)
  const [satellite, setSatellite] = useState(false)
  const tile = TILES[satellite ? 'satellite' : 'street']

  function MapClicker() {
    useMapEvents({
      click: (e) => {
        // Only accept points inside the Bongabong municipal boundary
        if (!isInsideBongabong(e.latlng.lat, e.latlng.lng)) { setOutside(true); return }
        setOutside(false)
        onChange(+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6))
      },
    })
    return null
  }
  return (
    <div>
      <div style={{ height: 260, borderRadius: 8, overflow: 'hidden', position: 'relative' }}>
        <MapContainer center={lat ? [lat, lng] : BONGABONG_CENTER} zoom={13} {...RESTRICT_PROPS} style={{ height: '100%', width: '100%' }}>
          <TileLayer url={tile.url} attribution={tile.attribution} />
          <MapClicker />
          {lat && <Marker position={[lat, lng]} icon={PIN_ICON} />}
        </MapContainer>
        <button
          type="button"
          onClick={() => setSatellite(s => !s)}
          style={{ position: 'absolute', bottom: 24, right: 8, zIndex: 1000 }}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium bg-white border-gray-200 text-gray-700 hover:bg-gray-50 shadow transition-colors"
        >
          <Layers size={12} /> {satellite ? 'Street' : 'Satellite'}
        </button>
      </div>
      <p className={outside ? 'text-[11px] mt-1 text-red-500' : 'text-[11px] mt-1 text-gray-400'}>
        {outside ? 'That point is outside Bongabong. Pick a point within Bongabong.' : 'Click on the map to set the location (must be within Bongabong).'}
      </p>
    </div>
  )
}

function Field({ label, required, children, error }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}{required && <span className="text-red-500 ml-0.5">*</span>}</label>
      {children}
      {error && <p className="text-xs text-red-500 mt-0.5">{error}</p>}
    </div>
  )
}

const inputCls = "w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"

const today = () => new Date().toISOString().slice(0, 10)

/** Turn a /hazards/assess result into editable hazard rows */
function rowsFromAssessment(result, lookups) {
  return Object.entries(result?.hazards || {})
    .filter(([, h]) => h.level)
    .map(([name, h]) => {
      const inp = h.inputs
      const detail = inp ? ` Elevation ${inp.elevation_m} m, max slope ${inp.max_slope_pct}%, coast ${inp.coast_distance_m ?? '—'} m, river ${inp.river_distance_m ?? '—'} m.` : ''
      return {
        ...emptyHazardRow(),
        hazard_type_id: String(lookups?.hazard_types?.find(t => t.hazard_name === name)?.hazard_type_id ?? ''),
        hazard_level: h.level,
        dataset_name: h.dataset?.dataset_name || '',
        assessment_date: today(),
        assessment_notes: ((h.dataset?.notes || `Detected from ${h.dataset?.dataset_name || 'hazard map'}.`) + detail).trim(),
      }
    })
}

/** Status strip above the hazard rows: what was detected at the chosen location */
function DetectionStatus({ coords, query, touched, onApply }) {
  if (!coords) {
    return <div className="mb-3 p-3 rounded-lg bg-gray-50 text-xs text-gray-500">Set the building location (map, GPS or coordinates) to detect its hazard risk automatically.</div>
  }
  if (query.isLoading) {
    return <div className="mb-3 p-3 rounded-lg bg-blue-50 text-xs text-blue-700 flex items-center gap-2"><Loader2 size={13} className="animate-spin" /> Detecting hazard risk at this location…</div>
  }
  if (query.isError) {
    return <div className="mb-3 p-3 rounded-lg bg-red-50 text-xs text-red-600">Could not check hazard data for this location. You can still add hazards manually.</div>
  }
  const hazards = Object.entries(query.data?.hazards || {})
  const detected = hazards.filter(([, h]) => h.level)
  if (!detected.length) {
    return <div className="mb-3 p-3 rounded-lg bg-gray-50 text-xs text-gray-600"><b>No Available Hazard Data</b> for this location. Add hazards manually if you have an assessment.</div>
  }
  const overall = query.data.overall
  const highish = ['High', 'Moderate-to-High'].includes(overall?.level)
  return (
    <div className={`mb-3 p-3 rounded-lg border text-xs ${highish ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200'}`}>
      <div className="flex items-center gap-1.5 font-semibold text-gray-800 mb-2">
        <TriangleAlert size={13} className={highish ? 'text-red-600' : 'text-amber-600'} />
        Hazard risk detected at this location
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {hazards.filter(([, h]) => h.level).map(([name, h]) => (
          <span key={name} className="flex items-center gap-1.5 text-gray-600">
            {name}: <RiskBadge level={h.level} />
          </span>
        ))}
        {overall?.level && (
          <span className="flex items-center gap-1.5 text-gray-700 font-medium">
            Overall: <RiskBadge level={overall.level} />
          </span>
        )}
      </div>
      {touched && (
        <button type="button" onClick={onApply} className="mt-2 text-[11px] font-semibold text-blue-700 hover:underline">
          Re-apply detected values
        </button>
      )}
    </div>
  )
}

export default function AddBuildingPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [form, setForm] = useState({ building_name: '', ownership_type: '', building_type_id: '', building_status_id: '', barangay_id: '', street_address: '', managing_office: '', year_built: '', description: '', latitude: '', longitude: '', elevation_m: '', coordinate_source: 'GPS' })
  const [errors, setErrors] = useState({})
  const [coords, setCoords] = useState(null)

  const { data: lookups, isLoading: lookupsLoading } = useQuery({ queryKey: ['lookups'], queryFn: lookupService.all })

  // Default building status to "For Review" once lookups are available
  useEffect(() => {
    if (lookups && !form.building_status_id) {
      const forReview = lookups.building_statuses?.find(s => s.status_name === 'For Review')
      if (forReview) set('building_status_id', String(forReview.building_status_id))
    }
  }, [lookups])

  // Detect hazards shortly after the location stops changing (only for points inside Bongabong)
  useEffect(() => {
    const lat = Number(form.latitude), lng = Number(form.longitude)
    if (form.latitude === '' || form.longitude === '' || !isInsideBongabong(lat, lng)) { setCoords(null); return }
    const t = setTimeout(() => setCoords({ lat: +lat.toFixed(6), lng: +lng.toFixed(6) }), 500)
    return () => clearTimeout(t)
  }, [form.latitude, form.longitude])

  const assess = useQuery({
    queryKey: ['hazard-assess', coords?.lat, coords?.lng],
    queryFn: () => hazardService.assess(coords.lat, coords.lng),
    enabled: !!coords && !!lookups,
    staleTime: Infinity,
  })

  // Auto-fill elevation from SRTM when hazard detection completes
  useEffect(() => {
    if (assess.data?.hazards?.Flood?.inputs) {
      setForm(f => ({
        ...f,
        elevation_m: f.elevation_m === '' ? assess.data.hazards.Flood.inputs.elevation_m : f.elevation_m,
      }))
    }
  }, [assess.data])

  const mutation = useMutation({
    mutationFn: buildingService.create,
    onSuccess: (data) => {
      // New building must appear in the list and on the map (with its hazard color) right away
      queryClient.invalidateQueries({ queryKey: ['buildings'] })
      queryClient.invalidateQueries({ queryKey: ['buildings-geojson'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      toast({ message: 'Building record created successfully.' })
      navigate(`/buildings/${data.building_id}`)
    },
    onError: (err) => {
      if (err?.response?.status === 422) setErrors(err.response.data.errors || {})
      else toast({ message: 'Failed to save building record.', type: 'error' })
    },
  })

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }))

  const handleGPS = () => {
    navigator.geolocation?.getCurrentPosition(
      pos => { set('latitude', pos.coords.latitude); set('longitude', pos.coords.longitude); set('coordinate_source', 'Device GPS') },
      () => toast({ message: 'Could not get device location.', type: 'error' })
    )
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    setErrors({})
    const errs = {}
    if (!form.building_name) errs.building_name = ['Building name is required.']
    if (!form.ownership_type) errs.ownership_type = ['Ownership type is required.']
    if (!form.building_type_id) errs.building_type_id = ['Building type is required.']
    if (!form.barangay_id) errs.barangay_id = ['Barangay is required.']
    if (form.latitude && (isNaN(form.latitude) || Number(form.latitude) < -90 || Number(form.latitude) > 90)) errs.latitude = ['Invalid latitude.']
    if ((form.latitude || form.longitude) && !isInsideBongabong(form.latitude, form.longitude)) errs.latitude = ['Location must be inside Bongabong, Oriental Mindoro.']
    if (form.year_built && (isNaN(form.year_built) || String(form.year_built).length !== 4)) errs.year_built = ['Enter a 4-digit year.']
    if (Object.keys(errs).length) { setErrors(errs); return }
    const detectedHazards = hazardsPayload(rowsFromAssessment(assess.data, lookups))
    mutation.mutate({ ...form, hazards: detectedHazards })
  }

  const E = (key) => errors[key]?.[0] ? <p className="text-xs text-red-500 mt-0.5">{errors[key][0]}</p> : null

  if (lookupsLoading) return <FormSkeleton sections={BUILDING_FORM_SKELETON} />

  return (
    <>
    <form onSubmit={handleSubmit} className="space-y-4 max-w-3xl">
      <Card title="Basic Information">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Building Name" required error={errors.building_name?.[0]}>
            <input className={inputCls} value={form.building_name} onChange={e => set('building_name', e.target.value)} />
          </Field>
          <Field label="Ownership Type" required error={errors.ownership_type?.[0]}>
            <select className={inputCls} value={form.ownership_type} onChange={e => { set('ownership_type', e.target.value); set('building_type_id', '') }}>
              <option value="">Select ownership…</option>
              <option value="Public">Public</option>
              <option value="Private">Private</option>
            </select>
          </Field>
          <Field label="Building Type" required error={errors.building_type_id?.[0]}>
            <select className={inputCls} value={form.building_type_id} onChange={e => set('building_type_id', e.target.value)} disabled={!form.ownership_type}>
              <option value="">{form.ownership_type ? 'Select type…' : 'Select ownership first…'}</option>
              {lookups?.building_types?.filter(t => t.ownership_type === form.ownership_type).map(t => (
                <option key={t.building_type_id} value={t.building_type_id}>{t.type_name}</option>
              ))}
            </select>
          </Field>
          <Field label="Record Status" error={errors.building_status_id?.[0]}>
            <select className={inputCls} value={form.building_status_id} onChange={e => set('building_status_id', e.target.value)}>
              {lookups?.building_statuses?.filter(s => s.status_name !== 'Condemned').map(s => <option key={s.building_status_id} value={s.building_status_id}>{s.status_name}</option>)}
            </select>
          </Field>
        </div>
      </Card>

      <Card title="Location">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Barangay" required error={errors.barangay_id?.[0]}>
            <select className={inputCls} value={form.barangay_id} onChange={e => set('barangay_id', e.target.value)}>
              <option value="">Select barangay…</option>
              {lookups?.barangays?.map(b => <option key={b.barangay_id} value={b.barangay_id}>{b.barangay_name}</option>)}
            </select>
          </Field>
          <Field label="Street Address" error={errors.street_address?.[0]}>
            <input className={inputCls} value={form.street_address} onChange={e => set('street_address', e.target.value)} />
          </Field>
          <Field label="Managing Office" error={errors.managing_office?.[0]}>
            <input className={inputCls} value={form.managing_office} onChange={e => set('managing_office', e.target.value)} />
          </Field>
        </div>
      </Card>

      <Card title="Coordinates" actions={<Button type="button" variant="secondary" size="sm" onClick={handleGPS}>Use Device GPS</Button>}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <Field label="Latitude" error={errors.latitude?.[0]}>
            <input className={inputCls} type="number" step="0.000001" value={form.latitude} onChange={e => set('latitude', e.target.value)} placeholder="12.7520" />
          </Field>
          <Field label="Longitude" error={errors.longitude?.[0]}>
            <input className={inputCls} type="number" step="0.000001" value={form.longitude} onChange={e => set('longitude', e.target.value)} placeholder="121.4880" />
          </Field>
          <Field label="Elevation (m)" error={errors.elevation_m?.[0]}>
            <input className={inputCls} type="number" value={form.elevation_m} onChange={e => set('elevation_m', e.target.value)} />
          </Field>
          <Field label="Coordinate Source" error={errors.coordinate_source?.[0]}>
            <input className={inputCls} value={form.coordinate_source} onChange={e => set('coordinate_source', e.target.value)} />
          </Field>
        </div>
        <p className="text-xs text-gray-400 mb-2">Click on the map to place the building marker.</p>
        <LocationPicker lat={Number(form.latitude) || null} lng={Number(form.longitude) || null} onChange={(lat, lng) => { set('latitude', lat); set('longitude', lng) }} />
      </Card>

      <Card title="Hazard Risk">
        <DetectionStatus coords={coords} query={assess} touched={false} onApply={null} />
      </Card>

      <Card title="Other">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Year Built" error={errors.year_built?.[0]}>
            <input className={inputCls} type="number" min="1900" max="2099" value={form.year_built} onChange={e => set('year_built', e.target.value)} placeholder="2020" />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Description" error={errors.description?.[0]}>
              <textarea className={inputCls} rows={3} value={form.description} onChange={e => set('description', e.target.value)} />
            </Field>
          </div>
        </div>
      </Card>

      <div className="flex gap-3">
        <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : 'Save Building'}</Button>
        <Button type="button" variant="secondary" onClick={() => navigate('/buildings')}>Cancel</Button>
      </div>
    </form>

    </>
  )
}
