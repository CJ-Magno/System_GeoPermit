import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Building2, FileText, Map, ShieldCheck, ArrowRight } from 'lucide-react'

const FEATURES = [
  {
    icon: Building2,
    title: 'Building Inventory',
    desc: 'Centralized database of all public buildings owned or managed by the government, organized by barangay.',
  },
  {
    icon: FileText,
    title: 'Permit Monitoring',
    desc: 'Track and monitor building permit records on file. Quickly identify compliance status across all structures.',
  },
  {
    icon: Map,
    title: 'Hazard Risk Map',
    desc: 'Geospatial view of public buildings overlaid with natural hazard areas — flood, landslide, and storm surge zones.',
  },
  {
    icon: ShieldCheck,
    title: 'Compliance Reports',
    desc: 'Generate and download inventory, compliance, and hazard exposure reports for planning and decision-making.',
  },
]

export default function Landing() {
  const { user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (user) navigate('/overview', { replace: true })
  }, [user, navigate])

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Nav */}
      <header className="border-b border-gray-100 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-700 flex items-center justify-center text-white font-bold text-sm">G</div>
          <span className="font-semibold text-gray-900 text-sm">GeoPermit</span>
        </div>
        <button
          onClick={() => navigate('/login')}
          className="flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-800 transition-colors"
        >
          Sign In <ArrowRight size={14} />
        </button>
      </header>

      {/* Hero */}
      <section className="flex-1 flex flex-col items-center justify-center text-center px-6 py-20 bg-gradient-to-b from-blue-50 to-white">
        {/* MEO Logo placeholder — replace src when logo is provided */}
        <div className="mb-6 flex flex-col items-center gap-3">
          <div className="w-20 h-20 rounded-2xl bg-blue-700 flex items-center justify-center shadow-lg">
            <span className="text-white text-4xl font-bold">G</span>
          </div>
          <div className="text-xs font-semibold uppercase tracking-widest text-blue-600">
            Municipal Engineering Office
          </div>
          <div className="text-xs text-gray-500">Bongabong, Oriental Mindoro</div>
        </div>

        <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 leading-tight max-w-2xl">
          Building & Permit<br />Monitoring System
        </h1>
        <p className="mt-4 text-gray-500 text-base max-w-xl leading-relaxed">
          GeoPermit is the official digital platform of the Bongabong Municipal Engineering Office for managing public building inventories, permit records, and geospatial hazard risk data.
        </p>
        <button
          onClick={() => navigate('/login')}
          className="mt-8 inline-flex items-center gap-2 bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm px-6 py-3 rounded-xl shadow-md transition-colors"
        >
          Access the System <ArrowRight size={16} />
        </button>
      </section>

      {/* Features */}
      <section className="py-16 px-6 bg-white">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-center text-xl font-semibold text-gray-800 mb-10">What GeoPermit does</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex gap-4 p-5 rounded-xl border border-gray-100 hover:border-blue-100 hover:bg-blue-50/30 transition-colors">
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                  <Icon size={18} className="text-blue-700" />
                </div>
                <div>
                  <div className="font-semibold text-gray-800 text-sm">{title}</div>
                  <div className="text-gray-500 text-xs mt-1 leading-relaxed">{desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100 py-6 px-6 text-center text-xs text-gray-400">
        © {new Date().getFullYear()} Municipal Engineering Office, Bongabong, Oriental Mindoro. All rights reserved.
      </footer>
    </div>
  )
}
