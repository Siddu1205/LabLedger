import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, ImagePlus } from 'lucide-react'
import { equipmentService, maintenanceService } from '../services/api'
import { ErrorAlert, LoadingState } from '../components/StateFeedback'
import { getApiErrorMessage } from '../utils/formatters'

export default function ReportFaultPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const preselectedId = searchParams.get('equipmentId') || ''

  const [equipmentList, setEquipmentList] = useState([])
  const [loadingList, setLoadingList] = useState(true)

  const [equipmentId, setEquipmentId] = useState(preselectedId)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [severity, setSeverity] = useState('medium')
  const [imageFile, setImageFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [createdReport, setCreatedReport] = useState(null)

  useEffect(() => {
    equipmentService
      .list({ page: 1, page_size: 100 })
      .then((data) => {
        setEquipmentList(data.items || [])
        if (preselectedId) setEquipmentId(preselectedId)
      })
      .catch((err) => setError(getApiErrorMessage(err, 'Failed to load equipment list.')))
      .finally(() => setLoadingList(false))
  }, [preselectedId])

  const handleImageChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) {
      setImageFile(null)
      setPreviewUrl(null)
      return
    }
    setImageFile(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!equipmentId) {
      setError('Please select the affected equipment.')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('equipment_id', equipmentId)
      formData.append('title', title)
      formData.append('description', description)
      formData.append('severity', severity)
      if (imageFile) {
        formData.append('image', imageFile)
      }
      const created = await maintenanceService.createReport(formData)
      setCreatedReport(created)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to submit maintenance report.'))
    } finally {
      setSubmitting(false)
    }
  }

  if (loadingList) return <LoadingState message="Loading equipment directory..." />

  if (createdReport) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">Fault Report Submitted</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your maintenance ticket has been logged and routed to laboratory staff.
          </p>
          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Ticket ID</p>
            <p className="mt-1 font-mono text-lg font-bold text-indigo-600">
              {createdReport.ticket_id}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {createdReport.equipment?.name} ({createdReport.equipment?.asset_id})
            </p>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/my-reports" className="btn-primary">
              Track My Reports
            </Link>
            <button
              type="button"
              onClick={() => {
                setCreatedReport(null)
                setTitle('')
                setDescription('')
                setImageFile(null)
                setPreviewUrl(null)
              }}
              className="btn-secondary"
            >
              Submit Another
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Report Equipment Fault</h1>
        <p className="mt-1 text-sm text-slate-500">
          Log an issue for malfunctioning or damaged laboratory equipment.
        </p>
      </div>

      <div className="card p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-5">
          <ErrorAlert message={error} />

          <div>
            <label className="block text-sm font-medium text-slate-700">Select Equipment</label>
            <select
              required
              value={equipmentId}
              onChange={(e) => setEquipmentId(e.target.value)}
              className="input-field mt-1.5"
            >
              <option value="">-- Choose an asset --</option>
              {equipmentList.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.asset_id} — {eq.name} ({eq.laboratory?.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Issue Summary</label>
            <input
              type="text"
              required
              minLength={4}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Channel 2 probe not calibrating / Power supply tripping"
              className="input-field mt-1.5"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Severity</label>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              className="input-field mt-1.5"
            >
              <option value="low">Low — Minor inconvenience, asset still usable</option>
              <option value="medium">Medium — Partial degradation</option>
              <option value="high">High — Prevents normal lab experiment</option>
              <option value="critical">Critical — Safety hazard or complete failure</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Detailed Description
            </label>
            <textarea
              required
              minLength={10}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe observed symptoms, error codes, or steps to reproduce..."
              className="input-field mt-1.5"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Supporting Photograph (Optional, JPG/PNG/WEBP, max 5 MB)
            </label>
            <label className="mt-1.5 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-600 hover:border-indigo-400 hover:bg-indigo-50/40 transition-colors">
              <ImagePlus className="h-5 w-5 text-slate-400" />
              <span>{imageFile ? imageFile.name : 'Click to upload supporting image'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleImageChange}
                className="hidden"
              />
            </label>
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Fault preview"
                className="mt-3 h-40 rounded-lg border border-slate-200 object-cover"
              />
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              <AlertTriangle className="h-4 w-4" />
              {submitting ? 'Submitting...' : 'Submit Fault Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
