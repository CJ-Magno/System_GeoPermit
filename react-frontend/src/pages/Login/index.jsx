import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { authService } from '../../services/auth'

const inputCls = 'w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500'

function Logo() {
  return (
    <div className="text-center mb-8">
      <div className="w-14 h-14 rounded-xl bg-[#14254A] flex items-center justify-center text-white font-bold text-2xl mx-auto mb-3">G</div>
      <h1 className="text-2xl font-bold text-[#0F1E3D]">GeoPermit</h1>
      <p className="text-xs text-gray-500 mt-1 uppercase tracking-wider">Building & Permit Monitoring</p>
      <p className="text-xs text-gray-400 mt-0.5">Municipal Engineering Office — Bongabong, Oriental Mindoro</p>
    </div>
  )
}

function LoginView({ onForgot, onRegister }) {
  const { login, loading } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await login(email, password)
      navigate('/')
    } catch (err) {
      setError(err?.response?.data?.message || 'Invalid email or password.')
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
      <h2 className="text-base font-semibold text-[#0F1E3D] mb-4">Sign in to your account</h2>

      {error && (
        <div className="mb-4 px-3 py-2.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-600">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Email address</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} required className={inputCls} placeholder="you@example.com" autoComplete="email" />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-medium text-gray-600">Password</label>
            <button type="button" onClick={onForgot} className="text-xs text-blue-600 hover:underline">Forgot password?</button>
          </div>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} required className={inputCls} placeholder="••••••••" autoComplete="current-password" />
        </div>
        <button type="submit" disabled={loading} className="w-full py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
          {loading ? 'Signing in…' : 'Log in'}
        </button>
      </form>

      <div className="mt-4 pt-4 border-t border-gray-100 text-center">
        <span className="text-xs text-gray-500">Don't have an account? </span>
        <button onClick={onRegister} className="text-xs text-blue-600 font-medium hover:underline">Create account</button>
      </div>
    </div>
  )
}

function ForgotPasswordView({ onBack }) {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await authService.forgotPassword(email)
      setSent(true)
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
      <h2 className="text-base font-semibold text-[#0F1E3D] mb-1">Reset your password</h2>
      <p className="text-xs text-gray-400 mb-5">Enter your email and we'll send you a reset link.</p>

      {sent ? (
        <div className="space-y-4">
          <div className="px-4 py-4 rounded-lg bg-green-50 border border-green-200 text-center">
            <div className="text-2xl mb-1">✉️</div>
            <p className="text-sm font-medium text-green-800">Reset link sent!</p>
            <p className="text-xs text-green-600 mt-0.5">Check your inbox at <strong>{email}</strong></p>
          </div>
          <button onClick={onBack} className="w-full py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors">
            Back to sign in
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div className="px-3 py-2.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-600">{error}</div>}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Email address</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required className={inputCls} placeholder="you@example.com" autoComplete="email" />
          </div>
          <button type="submit" disabled={loading} className="w-full py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
            {loading ? 'Sending…' : 'Send reset link'}
          </button>
          <button type="button" onClick={onBack} className="w-full py-2 text-sm text-gray-500 hover:text-gray-700 transition-colors">
            ← Back to sign in
          </button>
        </form>
      )}
    </div>
  )
}

function CreateAccountView({ onBack, onSuccess }) {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', role_id: '2', password: '', password_confirmation: '' })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrors({})
    const errs = {}
    if (!form.first_name) errs.first_name = 'Required.'
    if (!form.last_name) errs.last_name = 'Required.'
    if (!form.email) errs.email = 'Required.'
    if (!form.password) errs.password = 'Required.'
    if (form.password.length < 8) errs.password = 'Password must be at least 8 characters.'
    if (form.password !== form.password_confirmation) errs.password_confirmation = 'Passwords do not match.'
    if (Object.keys(errs).length) { setErrors(errs); return }

    setLoading(true)
    try {
      const data = await authService.register(form)
      localStorage.setItem('geopermit_token', data.token)
      localStorage.setItem('geopermit_user', JSON.stringify(data.user))
      navigate('/')
    } catch (err) {
      if (err?.response?.status === 422) {
        const apiErrors = err.response.data.errors || {}
        setErrors(Object.fromEntries(Object.entries(apiErrors).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])))
      } else {
        setErrors({ general: 'Failed to create account. Please try again.' })
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
      <h2 className="text-base font-semibold text-[#0F1E3D] mb-1">Create an account</h2>
      <p className="text-xs text-gray-400 mb-5">Fill in your details to register.</p>

      {errors.general && <div className="mb-4 px-3 py-2.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-600">{errors.general}</div>}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">First Name <span className="text-red-500">*</span></label>
            <input className={inputCls} value={form.first_name} onChange={e => set('first_name', e.target.value)} />
            {errors.first_name && <p className="text-xs text-red-500 mt-0.5">{errors.first_name}</p>}
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Last Name <span className="text-red-500">*</span></label>
            <input className={inputCls} value={form.last_name} onChange={e => set('last_name', e.target.value)} />
            {errors.last_name && <p className="text-xs text-red-500 mt-0.5">{errors.last_name}</p>}
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Email address <span className="text-red-500">*</span></label>
          <input type="email" className={inputCls} value={form.email} onChange={e => set('email', e.target.value)} placeholder="you@example.com" />
          {errors.email && <p className="text-xs text-red-500 mt-0.5">{errors.email}</p>}
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Role</label>
          <select className={inputCls} value={form.role_id} onChange={e => set('role_id', e.target.value)}>
            <option value="2">MEO Personnel</option>
            <option value="3">MEO Management</option>
            <option value="1">System Administrator</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Password <span className="text-red-500">*</span></label>
          <input type="password" className={inputCls} value={form.password} onChange={e => set('password', e.target.value)} placeholder="Min. 8 characters" autoComplete="new-password" />
          {errors.password && <p className="text-xs text-red-500 mt-0.5">{errors.password}</p>}
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Confirm Password <span className="text-red-500">*</span></label>
          <input type="password" className={inputCls} value={form.password_confirmation} onChange={e => set('password_confirmation', e.target.value)} placeholder="••••••••" autoComplete="new-password" />
          {errors.password_confirmation && <p className="text-xs text-red-500 mt-0.5">{errors.password_confirmation}</p>}
        </div>
        <button type="submit" disabled={loading} className="w-full py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors mt-1">
          {loading ? 'Creating account…' : 'Create account'}
        </button>
        <button type="button" onClick={onBack} className="w-full py-2 text-sm text-gray-500 hover:text-gray-700 transition-colors">
          ← Back to sign in
        </button>
      </form>
    </div>
  )
}

export default function LoginPage() {
  const [view, setView] = useState('login')

  return (
    <div className="min-h-screen bg-[#F3F6FA] flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <Logo />

        {view === 'login' && (
          <LoginView onForgot={() => setView('forgot')} onRegister={() => setView('register')} />
        )}
        {view === 'forgot' && (
          <ForgotPasswordView onBack={() => setView('login')} />
        )}
        {view === 'register' && (
          <CreateAccountView onBack={() => setView('login')} />
        )}

        {view === 'login' && (
          <div className="text-center mt-4 text-xs text-gray-400">
            Demo: admin@geopermit.test / personnel@geopermit.test / management@geopermit.test — password: <strong>password</strong>
          </div>
        )}
      </div>
    </div>
  )
}
