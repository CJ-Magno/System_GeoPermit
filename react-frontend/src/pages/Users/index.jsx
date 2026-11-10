import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, UserX } from 'lucide-react'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { Table, Skeleton } from '../../components/ui/Table'
import { useToast } from '../../components/ui/Toast'
import { userService } from '../../services/users'
import { lookupService } from '../../services/lookups'
import { formatDate } from '../../utils/formatters'
import { initials } from '../../utils/formatters'

const inputCls = "w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"

function UserModal({ open, onClose, user, lookups }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const isEdit = !!user
  const [form, setForm] = useState(user ? { first_name: user.first_name, last_name: user.last_name, email: user.email, role_id: user.role_id, password: '', password_confirmation: '' } : { first_name: '', last_name: '', email: '', role_id: '', password: '', password_confirmation: '' })
  const [errors, setErrors] = useState({})

  const mutation = useMutation({
    mutationFn: (data) => isEdit ? userService.update(user.user_id, data) : userService.create(data),
    onSuccess: () => {
      toast({ message: isEdit ? 'User updated.' : 'User created.' })
      queryClient.invalidateQueries(['users'])
      onClose()
    },
    onError: (err) => {
      if (err?.response?.status === 422) setErrors(err.response.data.errors || {})
      else toast({ message: 'Failed to save user.', type: 'error' })
    },
  })

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = (e) => {
    e.preventDefault()
    setErrors({})
    const errs = {}
    if (!form.first_name) errs.first_name = ['Required.']
    if (!form.last_name) errs.last_name = ['Required.']
    if (!form.email) errs.email = ['Required.']
    if (!form.role_id) errs.role_id = ['Required.']
    if (!isEdit && !form.password) errs.password = ['Required.']
    if (form.password && form.password !== form.password_confirmation) errs.password_confirmation = ['Passwords do not match.']
    if (Object.keys(errs).length) { setErrors(errs); return }
    mutation.mutate(form)
  }

  if (!open) return null

  return (
    <Modal open title={isEdit ? 'Edit User' : 'Add User'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">First Name <span className="text-red-500">*</span></label>
            <input className={inputCls} value={form.first_name} onChange={e => set('first_name', e.target.value)} />
            {errors.first_name && <p className="text-xs text-red-500 mt-0.5">{errors.first_name[0]}</p>}
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Last Name <span className="text-red-500">*</span></label>
            <input className={inputCls} value={form.last_name} onChange={e => set('last_name', e.target.value)} />
            {errors.last_name && <p className="text-xs text-red-500 mt-0.5">{errors.last_name[0]}</p>}
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Email <span className="text-red-500">*</span></label>
          <input className={inputCls} type="email" value={form.email} onChange={e => set('email', e.target.value)} />
          {errors.email && <p className="text-xs text-red-500 mt-0.5">{errors.email[0]}</p>}
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Role <span className="text-red-500">*</span></label>
          <select className={inputCls} value={form.role_id} onChange={e => set('role_id', e.target.value)}>
            <option value="">Select role…</option>
            {lookups?.roles?.map(r => <option key={r.role_id} value={r.role_id}>{r.role_name}</option>)}
          </select>
          {errors.role_id && <p className="text-xs text-red-500 mt-0.5">{errors.role_id[0]}</p>}
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">{isEdit ? 'New Password (leave blank to keep current)' : 'Password'}{!isEdit && <span className="text-red-500 ml-0.5">*</span>}</label>
          <input className={inputCls} type="password" value={form.password} onChange={e => set('password', e.target.value)} placeholder="••••••••" />
          {errors.password && <p className="text-xs text-red-500 mt-0.5">{errors.password[0]}</p>}
        </div>
        {form.password && (
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Confirm Password</label>
            <input className={inputCls} type="password" value={form.password_confirmation} onChange={e => set('password_confirmation', e.target.value)} placeholder="••••••••" />
            {errors.password_confirmation && <p className="text-xs text-red-500 mt-0.5">{errors.password_confirmation[0]}</p>}
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : 'Save User'}</Button>
        </div>
      </form>
    </Modal>
  )
}

function DeactivateModal({ open, user, onClose, onConfirm, loading }) {
  if (!open) return null
  return (
    <Modal open title="Deactivate User" onClose={onClose} size="sm">
      <p className="text-sm text-gray-600 mb-4">Are you sure you want to deactivate <strong>{user?.first_name} {user?.last_name}</strong>? They will no longer be able to log in.</p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="danger" disabled={loading} onClick={onConfirm}>{loading ? 'Deactivating…' : 'Deactivate'}</Button>
      </div>
    </Modal>
  )
}

export default function UsersPage() {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [addOpen, setAddOpen] = useState(false)
  const [editUser, setEditUser] = useState(null)
  const [deactivateUser, setDeactivateUser] = useState(null)

  const { data: users, isLoading } = useQuery({ queryKey: ['users'], queryFn: () => userService.list() })
  const { data: lookups } = useQuery({ queryKey: ['lookups'], queryFn: lookupService.all })

  const deactivateMutation = useMutation({
    mutationFn: () => userService.deactivate(deactivateUser.user_id),
    onSuccess: () => { toast({ message: 'User deactivated.' }); queryClient.invalidateQueries(['users']); setDeactivateUser(null) },
    onError: () => toast({ message: 'Failed to deactivate user.', type: 'error' }),
  })

  const columns = [
    {
      key: 'name',
      label: 'Name',
      render: r => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[#14254A] text-white text-xs font-bold flex items-center justify-center flex-shrink-0">{initials(`${r.first_name} ${r.last_name}`)}</div>
          <div>
            <div className="text-sm font-medium">{r.first_name} {r.last_name}</div>
            <div className="text-xs text-gray-400">{r.email}</div>
          </div>
        </div>
      )
    },
    { key: 'role_name', label: 'Role' },
    {
      key: 'is_active',
      label: 'Status',
      render: r => <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${r.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>{r.is_active ? 'Active' : 'Inactive'}</span>
    },
    { key: 'created_at', label: 'Created', render: r => formatDate(r.created_at) },
    {
      key: 'actions', label: '',
      render: r => (
        <div className="flex items-center gap-2">
          <button onClick={() => setEditUser(r)} className="text-gray-400 hover:text-blue-600" title="Edit"><Pencil size={14} /></button>
          {r.is_active && <button onClick={() => setDeactivateUser(r)} className="text-gray-400 hover:text-red-500" title="Deactivate"><UserX size={14} /></button>}
        </div>
      )
    },
  ]

  return (
    <div className="space-y-4">
      <Card title="System Users" actions={<Button onClick={() => setAddOpen(true)}><Plus size={15} /> Add User</Button>}>
        {isLoading ? <Skeleton rows={5} cols={5} /> : (
          <Table columns={columns} data={users?.data || users || []} emptyMessage="No users found." />
        )}
      </Card>

      <UserModal open={addOpen} onClose={() => setAddOpen(false)} lookups={lookups} />
      <UserModal open={!!editUser} onClose={() => setEditUser(null)} user={editUser} lookups={lookups} />
      <DeactivateModal open={!!deactivateUser} user={deactivateUser} onClose={() => setDeactivateUser(null)} onConfirm={() => deactivateMutation.mutate()} loading={deactivateMutation.isPending} />
    </div>
  )
}
