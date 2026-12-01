import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Download,
  History,
  LogIn,
  MapPin,
  QrCode,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { equipmentService, maintenanceService } from '../services/api'
import {
  ConditionBadge,
  EquipmentStatusBadge,
  ReportStatusBadge,
  SeverityBadge,
} from '../components/StatusBadge'
import { ErrorAlert, LoadingState } from '../components/StateFeedback'
import { formatDateTime, getApiErrorMessage } from '../utils/formatters'

export default function EquipmentDetailPage() {
  const { assetId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [equipment, setEquipment] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDetail = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      if (user) {
        const eq = await equipmentService.get(assetId)
        setEquipment(eq)
        const hist = await maintenanceService.equipmentHistory(eq.id)
        setHistory(hist)
      } else {
        const pub = await equipmentService.getPublic(assetId)
        setEquipment(pub)
        setHistory(pub.recent_maintenance || [])
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Equipment asset not found.'))
    } finally {
      setLoading(false)
    }
  }, [assetId, user])

  useEffect(() => {
    loadDetail()
  }, [loadDetail])

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <LoadingState message="Loading equipment profile..." />
      </div>
    )
  }

  if (error || !equipment) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 space-y-4">
        <ErrorAlert message={error || 'Equipment not found.'} onRetry={loadDetail} />
        <Link to={user ? '/equipment' : '/login'} className="btn-secondary">
          <ArrowLeft className="h-4 w-4" />
          {user ? 'Back to Equipment Explorer' : 'Go to Sign In'}
        </Link>
      </div>
    )
  }

  const qrImgSrc = equipmentService.qrImageUrl(equipment.asset_id, false)
  const qrDownloadUrl = equipmentService.qrImageUrl(equipment.asset_id, true)

  return (
    <div className={user ? 'space-y-6' : 'mx-auto max-w-5xl px-4 py-8 space-y-6'}>
      {!user && (
        <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
              LL
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">LabLedger QR Asset View</p>
              <p className="text-xs text-slate-600">
                Sign in with your college account to report a fault on this equipment.
              </p>
            </div>
          </div>
          <Link to="/login" className="btn-primary text-xs">
            <LogIn className="h-3.5 w-3.5" />
            Sign in
          </Link>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          {user && (
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
              aria-label="Go back"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-200/70 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                {equipment.asset_id}
              </span>
              <EquipmentStatusBadge status={equipment.status} />
              <ConditionBadge condition={equipment.condition} />
            </div>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
              {equipment.name}
            </h1>
          </div>
        </div>

        {user ? (
          <Link
            to={`/report-fault?equipmentId=${equipment.id}`}
            className="btn-primary"
          >
            <AlertTriangle className="h-4 w-4" />
            Report Fault
          </Link>
        ) : (
          <Link
            to="/login"
            state={{ from: { pathname: `/equipment/${equipment.asset_id}` } }}
            className="btn-primary"
          >
            <AlertTriangle className="h-4 w-4" />
            Sign in to Report Fault
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Specifications & Location */}
        <div className="card p-6 lg:col-span-2 space-y-5">
          <h2 className="text-base font-semibold text-slate-900">Asset Specifications</h2>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Category</dt>
              <dd className="mt-1 font-medium text-slate-900">{equipment.category}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Manufacturer / Model
              </dt>
              <dd className="mt-1 font-medium text-slate-900">
                {[equipment.manufacturer, equipment.model_number].filter(Boolean).join(' • ') || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">Laboratory</dt>
              <dd className="mt-1 flex items-center gap-1.5 font-medium text-slate-900">
                <Building2 className="h-4 w-4 text-slate-400" />
                {equipment.laboratory?.name} ({equipment.laboratory?.code})
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Bench / Location
              </dt>
              <dd className="mt-1 flex items-center gap-1.5 font-medium text-slate-900">
                <MapPin className="h-4 w-4 text-slate-400" />
                {equipment.location_detail}
                {equipment.laboratory?.room_number ? ` • Room ${equipment.laboratory.room_number}` : ''}
              </dd>
            </div>
            {equipment.serial_number && (
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Serial Number
                </dt>
                <dd className="mt-1 font-mono text-xs text-slate-800">{equipment.serial_number}</dd>
              </div>
            )}
            {equipment.warranty_expiry && (
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Warranty Expiry
                </dt>
                <dd className="mt-1 text-slate-800">{equipment.warranty_expiry}</dd>
              </div>
            )}
          </dl>

          {equipment.specifications && (
            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Technical Notes
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                {equipment.specifications}
              </p>
            </div>
          )}
        </div>

        {/* QR Code Card */}
        <div className="card flex flex-col items-center justify-between p-6 text-center">
          <div className="w-full">
            <div className="flex items-center justify-center gap-1.5 text-sm font-semibold text-slate-900">
              <QrCode className="h-4 w-4 text-indigo-600" />
              Asset QR Tag
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Scan to inspect status or report faults
            </p>
          </div>

          <div className="my-4 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <img
              src={qrImgSrc}
              alt={`QR code for ${equipment.asset_id}`}
              className="h-44 w-44 object-contain"
            />
          </div>

          <div className="w-full space-y-2">
            <a
              href={qrDownloadUrl}
              download={`${equipment.asset_id}-qr.png`}
              className="btn-secondary w-full text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Download QR PNG
            </a>
            <p className="truncate font-mono text-[11px] text-slate-400">
              /equipment/{equipment.asset_id}
            </p>
          </div>
        </div>
      </div>

      {/* Maintenance History */}
      <div className="card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200 px-6 py-4">
          <History className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">Maintenance & Service History</h2>
        </div>

        {history.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No maintenance reports recorded for this asset yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {history.map((item) => (
              <div key={item.ticket_id} className="p-5 hover:bg-slate-50/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold text-indigo-600">
                      {item.ticket_id}
                    </span>
                    <SeverityBadge severity={item.severity} />
                    <ReportStatusBadge status={item.status} />
                  </div>
                  <span className="text-xs text-slate-500">
                    Reported {formatDateTime(item.created_at)}
                  </span>
                </div>
                <p className="mt-2 text-sm font-medium text-slate-900">{item.title}</p>
                {user && item.resolution_notes && (
                  <p className="mt-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    <span className="font-semibold">Resolution:</span> {item.resolution_notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
