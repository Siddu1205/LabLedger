import { useCallback, useEffect, useState } from 'react'
import { Building2, Edit3, MapPin, Plus } from 'lucide-react'
import { laboratoryService } from '../services/api'
import Modal from '../components/Modal'
import { ErrorAlert, LoadingState } from '../components/StateFeedback'
import { getApiErrorMessage } from '../utils/formatters'

const EMPTY_LAB = {
  name: '',
  code: '',
  department: '',
  building: '',
  floor: '',
  room_number: '',
  in_charge_name: '',
  description: '',
}

export default function LaboratoriesPage() {
  const [labs, setLabs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_LAB)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const loadLabs = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await laboratoryService.list()
      setLabs(data || [])
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load laboratories.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadLabs()
  }, [loadLabs])

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_LAB)
    setFormError('')
    setModalOpen(true)
  }

  const openEdit = (lab) => {
    setEditing(lab)
    setForm({
      name: lab.name,
      code: lab.code,
      department: lab.department,
      building: lab.building,
      floor: lab.floor,
      room_number: lab.room_number,
      in_charge_name: lab.in_charge_name || '',
      description: lab.description || '',
    })
    setFormError('')
    setModalOpen(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      if (editing) {
        await laboratoryService.update(editing.id, form)
      } else {
        await laboratoryService.create(form)
      }
      setModalOpen(false)
      await loadLabs()
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Failed to save laboratory.'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState message="Loading laboratories..." />

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Laboratory Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure campus engineering laboratories, locations, and faculty in-charge.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Laboratory
        </button>
      </div>

      <ErrorAlert message={error} onRetry={loadLabs} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {labs.map((lab) => (
          <div key={lab.id} className="card flex flex-col justify-between p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-700">
                  {lab.code}
                </span>
                <button
                  type="button"
                  onClick={() => openEdit(lab)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  title="Edit laboratory"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
              </div>
              <h3 className="mt-3 text-base font-semibold text-slate-900">{lab.name}</h3>
              <p className="mt-0.5 text-xs font-medium text-slate-500">{lab.department}</p>

              <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span>
                    {lab.building}, {lab.floor} • Room {lab.room_number}
                  </span>
                </div>
                {lab.in_charge_name && (
                  <div className="flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-slate-400" />
                    <span>In-charge: {lab.in_charge_name}</span>
                  </div>
                )}
              </div>
              {lab.description && (
                <p className="mt-3 text-xs leading-relaxed text-slate-500">{lab.description}</p>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
              <span className="font-medium text-slate-700">
                {lab.equipment_count} registered assets
              </span>
              <span className="font-medium text-emerald-600">
                {lab.operational_count} operational
              </span>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={modalOpen}
        title={editing ? `Edit ${editing.code}` : 'Create Laboratory'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <ErrorAlert message={formError} />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Lab Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="input-field mt-1"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Lab Code</label>
              <input
                required
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                placeholder="CSE-LAB-04"
                className="input-field mt-1"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Department</label>
            <input
              required
              value={form.department}
              onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
              className="input-field mt-1"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Building</label>
              <input
                required
                value={form.building}
                onChange={(e) => setForm((p) => ({ ...p, building: e.target.value }))}
                className="input-field mt-1"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Floor</label>
              <input
                required
                value={form.floor}
                onChange={(e) => setForm((p) => ({ ...p, floor: e.target.value }))}
                className="input-field mt-1"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Room Number</label>
              <input
                required
                value={form.room_number}
                onChange={(e) => setForm((p) => ({ ...p, room_number: e.target.value }))}
                className="input-field mt-1"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Lab In-Charge</label>
            <input
              value={form.in_charge_name}
              onChange={(e) => setForm((p) => ({ ...p, in_charge_name: e.target.value }))}
              className="input-field mt-1"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="input-field mt-1"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Laboratory'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
