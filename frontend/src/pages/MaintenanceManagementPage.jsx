import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, UserCheck, Wrench } from 'lucide-react'
import { maintenanceService, resolveAssetUrl, userService } from '../services/api'
import Modal from '../components/Modal'
import { ReportStatusBadge, SeverityBadge } from '../components/StatusBadge'
import { EmptyState, ErrorAlert, LoadingState } from '../components/StateFeedback'
import { REPORT_STATUS_FLOW, formatDateTime, getApiErrorMessage } from '../utils/formatters'

export default function MaintenanceManagementPage() {
  const [reports, setReports] = useState([])
  const [staffList, setStaffList] = useState([])
  const [filters, setFilters] = useState({ status: '', severity: '', search: '', assigned_to_me: false })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [activeReport, setActiveReport] = useState(null)
  const [assignToId, setAssignToId] = useState('')
  const [newStatus, setNewStatus] = useState('In Progress')
  const [comment, setComment] = useState('')
  const [resolutionNotes, setResolutionNotes] = useState('')
  const [repairCost, setRepairCost] = useState('')
  const [saving, setSaving] = useState(false)
  const [modalError, setModalError] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = { page: 1, page_size: 50 }
      if (filters.status) params.status = filters.status
      if (filters.severity) params.severity = filters.severity
      if (filters.search.trim()) params.search = filters.search.trim()
      if (filters.assigned_to_me) params.assigned_to_me = true

      const [repData, staffData] = await Promise.all([
        maintenanceService.listReports(params),
        userService.listStaff(),
      ])
      setReports(repData.items || [])
      setStaffList(staffData || [])
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load maintenance queue.'))
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    loadData()
  }, [loadData])

  const openManageModal = (report) => {
    setActiveReport(report)
    setAssignToId(report.assigned_to_id ? String(report.assigned_to_id) : '')
    setNewStatus(report.status)
    setComment('')
    setResolutionNotes(report.resolution_notes || '')
    setRepairCost(report.repair_cost || '')
    setModalError('')
  }

  const handleAssign = async () => {
    if (!activeReport || !assignToId) return
    setSaving(true)
    setModalError('')
    try {
      const updated = await maintenanceService.assignReport(activeReport.id, {
        assigned_to_id: Number(assignToId),
        comment: comment.trim() || undefined,
      })
      setActiveReport(updated)
      setNewStatus(updated.status)
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
      setComment('')
    } catch (err) {
      setModalError(getApiErrorMessage(err, 'Failed to assign report.'))
    } finally {
      setSaving(false)
    }
  }

  const handleStatusUpdate = async (e) => {
    e.preventDefault()
    if (!activeReport) return
    setSaving(true)
    setModalError('')
    try {
      const updated = await maintenanceService.updateStatus(activeReport.id, {
        status: newStatus,
        comment: comment.trim() || undefined,
        resolution_notes: resolutionNotes.trim() || undefined,
        repair_cost: repairCost.trim() || undefined,
      })
      setActiveReport(updated)
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
      setComment('')
    } catch (err) {
      setModalError(getApiErrorMessage(err, 'Failed to update report status.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Maintenance Queue</h1>
        <p className="mt-1 text-sm text-slate-500">
          Review incoming fault reports, assign technicians, and track repair progress.
        </p>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              placeholder="Search ticket ID or issue..."
              className="input-field pl-9"
            />
          </div>

          <select
            value={filters.status}
            onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
            className="input-field"
          >
            <option value="">All Statuses</option>
            {REPORT_STATUS_FLOW.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={filters.severity}
            onChange={(e) => setFilters((p) => ({ ...p, severity: e.target.value }))}
            className="input-field"
          >
            <option value="">All Severities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>

          <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={filters.assigned_to_me}
              onChange={(e) => setFilters((p) => ({ ...p, assigned_to_me: e.target.checked }))}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Assigned to me only
          </label>
        </div>
      </div>

      <ErrorAlert message={error} onRetry={loadData} />

      {loading ? (
        <LoadingState message="Loading maintenance reports..." />
      ) : reports.length === 0 ? (
        <EmptyState
          title="No reports match your filters"
          description="All matching maintenance tickets have been cleared."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Ticket</th>
                  <th className="px-5 py-3">Equipment</th>
                  <th className="px-5 py-3">Issue</th>
                  <th className="px-5 py-3">Severity</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Assignee</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {reports.map((rep) => (
                  <tr key={rep.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <span className="font-mono text-xs font-semibold text-indigo-600">
                        {rep.ticket_id}
                      </span>
                      <div className="text-[11px] text-slate-400">
                        {formatDateTime(rep.created_at)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/equipment/${rep.equipment.asset_id}`}
                        className="font-medium text-slate-900 hover:text-indigo-600"
                      >
                        {rep.equipment.name}
                      </Link>
                      <div className="text-xs text-slate-500">
                        {rep.equipment.asset_id} • {rep.equipment.laboratory_name}
                      </div>
                    </td>
                    <td className="max-w-xs px-5 py-3.5">
                      <p className="truncate font-medium text-slate-800">{rep.title}</p>
                      <p className="text-xs text-slate-500">by {rep.reporter?.full_name}</p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <SeverityBadge severity={rep.severity} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <ReportStatusBadge status={rep.status} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-700">
                      {rep.assignee ? rep.assignee.full_name : <span className="text-slate-400">Unassigned</span>}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openManageModal(rep)}
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        <Wrench className="h-3.5 w-3.5" />
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manage Ticket Modal */}
      <Modal
        open={Boolean(activeReport)}
        title={activeReport ? `Manage ${activeReport.ticket_id}` : ''}
        onClose={() => setActiveReport(null)}
        maxWidth="max-w-2xl"
      >
        {activeReport && (
          <div className="space-y-5">
            <ErrorAlert message={modalError} />

            <div className="rounded-xl bg-slate-50 p-4 text-sm space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <SeverityBadge severity={activeReport.severity} />
                <ReportStatusBadge status={activeReport.status} />
              </div>
              <p className="font-semibold text-slate-900">{activeReport.title}</p>
              <p className="text-slate-600">{activeReport.description}</p>
              {activeReport.image_url && (
                <img
                  src={resolveAssetUrl(activeReport.image_url)}
                  alt="Fault evidence"
                  className="mt-2 max-h-48 rounded-lg border border-slate-200 object-contain"
                />
              )}
            </div>

            {/* Assign Technician */}
            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Assign Lab Staff
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  value={assignToId}
                  onChange={(e) => setAssignToId(e.target.value)}
                  className="input-field"
                >
                  <option value="">-- Select staff member --</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.role})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!assignToId || saving}
                  onClick={handleAssign}
                  className="btn-secondary shrink-0"
                >
                  <UserCheck className="h-4 w-4" />
                  Assign
                </button>
              </div>
            </div>

            {/* Update Status & Resolution */}
            <form onSubmit={handleStatusUpdate} className="rounded-xl border border-slate-200 p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Update Workflow & Repair Details
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">New Status</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="input-field mt-1"
                  >
                    {REPORT_STATUS_FLOW.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Repair Cost (Optional)
                  </label>
                  <input
                    type="text"
                    value={repairCost}
                    onChange={(e) => setRepairCost(e.target.value)}
                    placeholder="e.g., ₹1,450"
                    className="input-field mt-1"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Maintenance Note / Activity Comment
                </label>
                <input
                  type="text"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Describe inspection findings or parts replaced..."
                  className="input-field mt-1"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Resolution Notes (Visible when resolved)
                </label>
                <textarea
                  rows={2}
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Root cause and final verification summary..."
                  className="input-field mt-1"
                />
              </div>

              <div className="flex justify-end">
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Saving...' : 'Save Status Update'}
                </button>
              </div>
            </form>

            {/* Activity Timeline */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Activity History
              </p>
              <div className="max-h-48 overflow-y-auto space-y-2.5 border-l-2 border-slate-200 pl-4">
                {(activeReport.activities || []).map((act) => (
                  <div key={act.id} className="text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-slate-800">
                        {act.action}
                        {act.to_status ? ` → ${act.to_status}` : ''}
                      </span>
                      <span className="text-slate-400">{formatDateTime(act.created_at)}</span>
                    </div>
                    <p className="text-slate-500">by {act.actor?.full_name}</p>
                    {act.comment && <p className="mt-0.5 text-slate-700">{act.comment}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
