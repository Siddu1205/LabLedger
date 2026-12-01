import { useCallback, useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { userService } from '../services/api'
import { useAuth } from '../hooks/useAuth'
import { RoleBadge } from '../components/StatusBadge'
import { ErrorAlert, LoadingState } from '../components/StateFeedback'
import { formatDate, getApiErrorMessage } from '../utils/formatters'

export default function UsersManagementPage() {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState([])
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadUsers = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = {}
      if (search.trim()) params.search = search.trim()
      if (roleFilter) params.role = roleFilter
      const data = await userService.list(params)
      setUsers(data || [])
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load users.'))
    } finally {
      setLoading(false)
    }
  }, [search, roleFilter])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  const handleRoleChange = async (userId, newRole) => {
    try {
      const updated = await userService.updateRole(userId, newRole)
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)))
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update role.'))
    }
  }

  const handleStatusToggle = async (targetUser) => {
    try {
      const updated = await userService.updateStatus(targetUser.id, !targetUser.is_active)
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)))
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update account status.'))
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">User & Role Management</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage student, lab staff, and administrator permissions across the platform.
        </p>
      </div>

      <div className="card p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, department, or ID..."
              className="input-field pl-9"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="input-field"
          >
            <option value="">All Roles</option>
            <option value="student">Students</option>
            <option value="staff">Lab Staff</option>
            <option value="admin">Administrators</option>
          </select>
        </div>
      </div>

      <ErrorAlert message={error} onRetry={loadUsers} />

      {loading ? (
        <LoadingState message="Loading users..." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">User</th>
                  <th className="px-5 py-3">Department / ID</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Access</th>
                  <th className="px-5 py-3">Joined</th>
                  <th className="px-5 py-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.id
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{u.full_name}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        <p>{u.department || '—'}</p>
                        <p className="font-mono text-slate-400">{u.roll_or_employee_id || '—'}</p>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <RoleBadge role={u.role} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            u.is_active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">
                        {formatDate(u.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <select
                            disabled={isSelf}
                            value={u.role}
                            onChange={(e) => handleRoleChange(u.id, e.target.value)}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 disabled:opacity-50"
                          >
                            <option value="student">Student</option>
                            <option value="staff">Lab Staff</option>
                            <option value="admin">Admin</option>
                          </select>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleStatusToggle(u)}
                            className="btn-secondary px-2.5 py-1 text-xs"
                          >
                            {u.is_active ? 'Disable' : 'Enable'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
