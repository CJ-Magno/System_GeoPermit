import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import { useToast } from '../../components/ui/Toast'
import { buildingService } from '../../services/buildings'
import { lookupService } from '../../services/lookups'
import { BONGABONG_CENTER } from '../../components/map/BaseMap'

function LocationPicker({ lat, lng, onChange }) {
  function MapClicker() {
    useMapEvents({ click: (e) => onChange(e.latlng.lat, e.latlng.lng) })
    return null
  }
  const icon = L.circleMarker ? undefined : L.icon({ iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png', iconSize: [25, 41], iconAnchor: [12, 41] })
  return (
    <div style={{ height: 220, borderRadius: 8, overflow: 'hidden' }}>
      <MapContainer center={lat ? [lat, lng] : BONGABONG_CENTER} zoom={13} style={{ height: '100%', width: '100%' }}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <MapClicker />
        {lat && <Marker position={[lat, lng]} />}
      </MapContainer>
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

export default function AddBuildingPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [form, setForm] = useState({ building_name: '', building_type_id: '', building_status_id: '2', barangay_id: '', street_address: '', managing_office: '', year_built: '', description: '', latitude: '', longitude: '', elevation_m: '', coordinate_source: 'GPS' })
  const [errors, setErrors] = useState({})

  const { data: lookups } = useQuery({ queryKey: ['lookups'], queryFn: lookupService.all })

  const mutation = useMutation({
    mutationFn: buildingService.create,
    onSuccess: (data) => { toast({ message: 'Building record created successfully.' }); navigate(`/buildings/${data.building_id}`) },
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
    if (!form.building_type_id) errs.building_type_id = ['Building type is required.']
    if (!form.barangay_id) errs.barangay_id = ['Barangay is required.']
    if (form.latitude && (isNaN(form.latitude) || Number(form.latitude) < -90 || Number(form.latitude) > 90)) errs.latitude = ['Invalid latitude.']
    if (form.year_built && (isNaN(form.year_built) || String(form.year_built).length !== 4)) errs.year_built = ['Enter a 4-digit year.']
    if (Object.keys(errs).length) { setErrors(errs); return }
    mutation.mutate(form)
  }

  const E = (key) => errors[key]?.[0] ? <p className="text-xs text-red-500 mt-0.5">{errors[key][0]}</p> : null

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-3xl">
      <Card title="Basic Information">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Building Name" required error={errors.building_name?.[0]}>
            <input className={inputCls} value={form.building_name} onChange={e => set('building_name', e.target.value)} />
          </Field>
          <Field label="Building Type" required error={errors.building_type_id?.[0]}>
            <select className={inputCls} value={form.building_type_id} onChange={e => set('building_type_id', e.target.value)}>
              <option value="">Select type…</option>
              {lookups?.building_types?.map(t => <option key={t.building_type_id} value={t.building_type_id}>{t.type_name}</option>)}
            </select>
          </Field>
          <Field label="Record Status" error={errors.building_status_id?.[0]}>
            <select className={inputCls} value={form.building_status_id} onChange={e => set('building_status_id', e.target.value)}>
              {lookups?.building_statuses?.map(s => <option key={s.building_status_id} value={s.building_status_id}>{s.status_name}</option>)}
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
  )
}
