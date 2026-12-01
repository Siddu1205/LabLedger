import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Edit3, Plus, QrCode } from 'lucide-react'
import { equipmentService, laboratoryService } from '../services/api'
import Modal from '../components/Modal'
import { ConditionBadge, EquipmentStatusBadge } from '../components/StatusBadge'
import { ErrorAlert, LoadingState } from '../components/StateFeedback'
import { getApiErrorMessage } from '../utils/formatters'

const EMPTY_FORM = {
  asset_id: '',
  name: '',
  category: '',
  manufacturer: '',
  model_number: '',
  serial_number: '',
  laboratory_id: '',
  location_detail: '',
  condition: 'good',
  status: 'operational',
  specifications: '',
}

export default function ManageEquipmentPage() {
  const [items, setItems] = useState([])
  const [labs, setLabs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [qrAsset, setQrAsset] = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [eqData, labData] = await Promise.all([
        equipmentService.list({ page: 1, page_size: 100 }),
        laboratoryService.list(),
      ])
      setItems(eqData.items || [])
      setLabs(labData || [])
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load equipment inventory.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const openCreate = () => {
    setEditingItem(null)
    setForm({
      ...EMPTY_FORM,
      laboratory_id: labs[0]?.id ? String(labs[0].id) : '',
    })
    setFormError('')
    setModalOpen(true)
  }

  const openEdit = (item) => {
    setEditingItem(item)
    setForm({
      asset_id: item.asset_id,
      name: item.name,
      category: item.category,
      manufacturer: item.manufacturer || '',
      model_number: item.model_number || '',
      serial_number: item.serial_number || '',
      laboratory_id: String(item.laboratory_id),
      location_detail: item.location_detail,
      condition: item.condition,
      status: item.status,
      specifications: item.specifications || '',
    })
    setFormError('')
    setModalOpen(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      const payload = {
        ...form,
        laboratory_id: Number(form.laboratory_id),
      }
      if (editingItem) {
        const { asset_id, ...updatePayload } = payload
        await equipmentService.update(editingItem.id, updatePayload)
      } else {
        await equipmentService.create(payload)
      }
      setModalOpen(false)
      await loadData()
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Failed to save equipment.'))
    } finally {
      setSaving(false)
    }
  }

  const handleQuickStatus = async (item, statusValue) => {
    try {
      const updated = await equipmentService.updateStatus(item.id, { status: statusValue })
      setItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update equipment status.'))
    }
  }

  if (loading) return <LoadingState message="Loading equipment inventory..." />

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Manage Equipment</h1>
          <p className="mt-1 text-sm text-slate-500">
            Add new assets, update availability status, and generate printable QR labels.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Equipment
        </button>
      </div>

      <ErrorAlert message={error} onRetry={loadData} />

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Asset ID</th>
                <th className="px-5 py-3">Equipment</th>
                <th className="px-5 py-3">Laboratory</th>
                <th className="px-5 py-3">Condition</th>
                <th className="px-5 py-3">Availability</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {items.map((eq) => (
                <tr key={eq.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs font-semibold text-indigo-600">
                    <Link to={`/equipment/${eq.asset_id}`} className="hover:underline">
                      {eq.asset_id}
                    </Link>
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-slate-900">{eq.name}</p>
                    <p className="text-xs text-slate-500">
                      {eq.category} • {eq.location_detail}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-600">
                    {eq.laboratory?.code}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5">
                    <ConditionBadge condition={eq.condition} />
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5">
                    <select
                      value={eq.status}
                      onChange={(e) => handleQuickStatus(eq, e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="operational">Operational</option>
                      <option value="under_maintenance">Under Maintenance</option>
                      <option value="faulty">Faulty</option>
                      <option value="decommissioned">Decommissioned</option>
                    </select>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setQrAsset(eq)}
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                        title="Generate QR Code"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        QR
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(eq)}
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Equipment Modal */}
      <Modal
        open={modalOpen}
        title={editingItem ? `Edit ${editingItem.asset_id}` : 'Register New Equipment'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <ErrorAlert message={formError} />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Asset ID</label>
              <input
                required
                disabled={Boolean(editingItem)}
                value={form.asset_id}
                onChange={(e) => setForm((p) => ({ ...p, asset_id: e.target.value }))}
                placeholder="ASSET-1023"
                className="input-field mt-1 disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Category</label>
              <input
                required
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                placeholder="Oscilloscope / Workstation"
                className="input-field mt-1"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Equipment Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Tektronix TBS1052C Digital Oscilloscope"
              className="input-field mt-1"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Laboratory</label>
              <select
                required
                value={form.laboratory_id}
                onChange={(e) => setForm((p) => ({ ...p, laboratory_id: e.target.value }))}
                className="input-field mt-1"
              >
                <option value="">-- Select Lab --</option>
                {labs.map((lab) => (
                  <option key={lab.id} value={lab.id}>
                    {lab.name} ({lab.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Bench / Location</label>
              <input
                required
                value={form.location_detail}
                onChange={(e) => setForm((p) => ({ ...p, location_detail: e.target.value }))}
                placeholder="Bench 04, North Row"
                className="input-field mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Manufacturer</label>
              <input
                value={form.manufacturer}
                onChange={(e) => setForm((p) => ({ ...p, manufacturer: e.target.value }))}
                className="input-field mt-1"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Model Number</label>
              <input
                value={form.model_number}
                onChange={(e) => setForm((p) => ({ ...p, model_number: e.target.value }))}
                className="input-field mt-1"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Serial Number</label>
              <input
                value={form.serial_number}
                onChange={(e) => setForm((p) => ({ ...p, serial_number: e.target.value }))}
                className="input-field mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Condition</label>
              <select
                value={form.condition}
                onChange={(e) => setForm((p) => ({ ...p, condition: e.target.value }))}
                className="input-field mt-1"
              >
                <option value="excellent">Excellent</option>
                <option value="good">Good</option>
                <option value="fair">Fair</option>
                <option value="poor">Poor</option>
                <option value="damaged">Damaged</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="input-field mt-1"
              >
                <option value="operational">Operational</option>
                <option value="under_maintenance">Under Maintenance</option>
                <option value="faulty">Faulty</option>
                <option value="decommissioned">Decommissioned</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Specifications</label>
            <textarea
              rows={2}
              value={form.specifications}
              onChange={(e) => setForm((p) => ({ ...p, specifications: e.target.value }))}
              className="input-field mt-1"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Create Equipment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* QR Preview Modal */}
      <Modal
        open={Boolean(qrAsset)}
        title={qrAsset ? `QR Label — ${qrAsset.asset_id}` : ''}
        onClose={() => setQrAsset(null)}
        maxWidth="max-w-sm"
      >
        {qrAsset && (
          <div className="flex flex-col items-center text-center space-y-4">
            <p className="text-sm font-medium text-slate-900">{qrAsset.name}</p>
            <div className="rounded-xl border border-slate-200 p-3">
              <img
                src={equipmentService.qrImageUrl(qrAsset.asset_id, false)}
                alt={`QR for ${qrAsset.asset_id}`}
                className="h-48 w-48"
              />
            </div>
            <EquipmentStatusBadge status={qrAsset.status} />
            <a
              href={equipmentService.qrImageUrl(qrAsset.asset_id, true)}
              download={`${qrAsset.asset_id}-qr.png`}
              className="btn-primary w-full"
            >
              <Download className="h-4 w-4" />
              Download PNG
            </a>
          </div>
        )}
      </Modal>
    </div>
  )
}
