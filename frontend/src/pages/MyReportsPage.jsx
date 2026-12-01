import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Clock, MessageSquarePlus } from 'lucide-react'
import { maintenanceService, resolveAssetUrl } from '../services/api'
import Modal from '../components/Modal'
import { ReportStatusBadge, SeverityBadge } from '../components/StatusBadge'
import { EmptyState, ErrorAlert, LoadingState } from '../components/StateFeedback'
import { formatDateTime, getApiErrorMessage } from '../utils/formatters'

export default function MyReportsPage() {
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [noteText, setNoteText] = useState('')
  const [savingNote, setSavingNote] = useState(false)

  const loadReports = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await maintenanceService.listReports({ mine_only: true, page: 1, page_size: 50 })
      setReports(data.items || [])
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load your reports.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadReports()
  }, [loadReports])

  const handleAddNote = async (e) => {
    e.preventDefault()
    if (!noteText.trim() || !selected) return
    setSavingNote(true)
    try {
      const updated = await maintenanceService.addNote(selected.id, { comment: noteText.trim() })
      setSelected(updated)
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
      setNoteText('')
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to post note.'))
    } finally {
      setSavingNote(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Reported Issues</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track repair progress, staff comments, and resolution notes for your tickets.
          </p>
        </div>
        <Link to="/report-fault" className="btn-primary">
          <AlertTriangle className="h-4 w-4" />
          New Fault Report
        </Link>
      </div>

      <ErrorAlert message={error} onRetry={loadReports} />

      {loading ? (
        <LoadingState message="Loading your reports..." />
      ) : reports.length === 0 ? (
        <EmptyState
          title="No reports submitted yet"
          description="If you spot faulty laboratory equipment, submit a report to notify lab staff."
          action={
            <Link to="/report-fault" className="btn-primary">
              Report a Fault
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {reports.map((rep) => (
            <div key={rep.id} className="card p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-indigo-600">
                      {rep.ticket_id}
                    </span>
                    <SeverityBadge severity={rep.severity} />
                    <ReportStatusBadge status={rep.status} />
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-slate-900">{rep.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {rep.equipment?.name} ({rep.equipment?.asset_id}) •{' '}
                    {rep.equipment?.laboratory_name}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelected(rep)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    View Timeline ({rep.activities?.length || 0})
                  </button>
                </div>
              </div>

              <p className="mt-3 text-sm text-slate-700">{rep.description}</p>

              {rep.resolution_notes && (
                <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
                  <span className="font-semibold">Resolution Details:</span> {rep.resolution_notes}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  Submitted {formatDateTime(rep.created_at)}
                </span>
                {rep.assignee && <span>Assigned to: {rep.assignee.full_name}</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        title={selected ? `${selected.ticket_id} — Activity Timeline` : ''}
        onClose={() => setSelected(null)}
        maxWidth="max-w-2xl"
      >
        {selected && (
          <div className="space-y-5">
            {selected.image_url && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Attached Photograph
                </p>
                <img
                  src={resolveAssetUrl(selected.image_url)}
                  alt="Reported fault evidence"
                  className="mt-2 max-h-56 rounded-lg border border-slate-200 object-contain"
                />
              </div>
            )}

            <div className="space-y-3">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Status & Activity History
              </p>
              <div className="space-y-3 border-l-2 border-slate-200 pl-4">
                {(selected.activities || []).map((act) => (
                  <div key={act.id} className="text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-slate-900">
                        {act.action}
                        {act.to_status ? ` → ${act.to_status}` : ''}
                      </span>
                      <span className="text-xs text-slate-400">
                        {formatDateTime(act.created_at)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">by {act.actor?.full_name}</p>
                    {act.comment && <p className="mt-1 text-xs text-slate-700">{act.comment}</p>}
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleAddNote} className="border-t border-slate-200 pt-4 space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                Add Follow-up Comment
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Provide additional context for lab staff..."
                  className="input-field"
                />
                <button type="submit" disabled={savingNote} className="btn-primary shrink-0">
                  <MessageSquarePlus className="h-4 w-4" />
                  Post
                </button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  )
}
