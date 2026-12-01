import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardList,
  Cpu,
  Wrench,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { analyticsService, maintenanceService } from '../services/api'
import StatCard from '../components/StatCard'
import { ErrorAlert, LoadingState } from '../components/StateFeedback'
import { ReportStatusBadge, SeverityBadge } from '../components/StatusBadge'
import { formatDateTime, getApiErrorMessage } from '../utils/formatters'

export default function DashboardPage() {
  const { user } = useAuth()
  const [summary, setSummary] = useState(null)
  const [recentReports, setRecentReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDashboard = async () => {
    setLoading(true)
    setError('')
    try {
      const [sumData, repData] = await Promise.all([
        analyticsService.summary(),
        maintenanceService.listReports({ page: 1, page_size: 6 }),
      ])
      setSummary(sumData)
      setRecentReports(repData.items || [])
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dashboard summary.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  if (loading) return <LoadingState message="Loading dashboard..." />
  if (error) return <ErrorAlert message={error} onRetry={loadDashboard} />

  const isStudent = user?.role === 'student'
  const isStaff = user?.role === 'staff'

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.full_name?.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isStudent && 'Browse laboratory assets, scan QR tags, and track your fault reports.'}
            {isStaff && 'Monitor assigned repairs, update maintenance tickets, and manage equipment status.'}
            {!isStudent && !isStaff && 'Campus-wide overview of laboratories, equipment health, and maintenance operations.'}
          </p>
        </div>
        <div className="flex gap-2.5">
          <Link to="/equipment" className="btn-secondary">
            Explore Equipment
          </Link>
          {isStudent && (
            <Link to="/report-fault" className="btn-primary">
              <AlertTriangle className="h-4 w-4" />
              Report Fault
            </Link>
          )}
          {!isStudent && (
            <Link to="/maintenance" className="btn-primary">
              <Wrench className="h-4 w-4" />
              Maintenance Queue
            </Link>
          )}
        </div>
      </div>

      {/* Role-tailored KPI cards */}
      {isStudent && summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Available Equipment"
            value={summary.operational_equipment}
            subtitle={`Out of ${summary.total_equipment} total assets`}
            icon={CheckCircle2}
            tone="emerald"
          />
          <StatCard
            title="Under Maintenance"
            value={summary.under_maintenance_equipment + summary.faulty_equipment}
            subtitle="Currently being serviced"
            icon={Wrench}
            tone="amber"
          />
          <StatCard
            title="My Reported Issues"
            value={summary.my_reports_count}
            subtitle="Total tickets submitted by you"
            icon={ClipboardList}
            tone="indigo"
          />
          <StatCard
            title="Active Laboratories"
            value={summary.total_laboratories}
            subtitle="Registered campus labs"
            icon={Building2}
            tone="sky"
          />
        </div>
      )}

      {isStaff && summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Assigned To Me"
            value={summary.assigned_to_me_count}
            subtitle="Reports under your ownership"
            icon={Wrench}
            tone="indigo"
          />
          <StatCard
            title="Pending Reports"
            value={summary.open_reports}
            subtitle="Reported, Under Review & Assigned"
            icon={AlertTriangle}
            tone="rose"
          />
          <StatCard
            title="In Progress"
            value={summary.in_progress_reports}
            subtitle="Active repair jobs"
            icon={Cpu}
            tone="amber"
          />
          <StatCard
            title="Resolved Issues"
            value={summary.resolved_reports}
            subtitle="Completed & closed tickets"
            icon={CheckCircle2}
            tone="emerald"
          />
        </div>
      )}

      {!isStudent && !isStaff && summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            title="Total Laboratories"
            value={summary.total_laboratories}
            subtitle="Active engineering labs"
            icon={Building2}
            tone="indigo"
          />
          <StatCard
            title="Total Equipment"
            value={summary.total_equipment}
            subtitle={`${summary.operational_equipment} operational`}
            icon={Cpu}
            tone="sky"
          />
          <StatCard
            title="Operational Assets"
            value={summary.operational_equipment}
            subtitle="Ready for lab sessions"
            icon={CheckCircle2}
            tone="emerald"
          />
          <StatCard
            title="Under Maintenance / Faulty"
            value={summary.under_maintenance_equipment + summary.faulty_equipment}
            subtitle={`${summary.faulty_equipment} marked faulty`}
            icon={Wrench}
            tone="amber"
          />
          <StatCard
            title="Open Maintenance Reports"
            value={summary.open_reports + summary.in_progress_reports}
            subtitle={`${summary.in_progress_reports} currently in progress`}
            icon={AlertTriangle}
            tone="rose"
          />
          <StatCard
            title="Resolved Reports"
            value={summary.resolved_reports}
            subtitle="Verified & closed tickets"
            icon={ClipboardList}
            tone="emerald"
          />
        </div>
      )}

      {/* Recent Activity Table */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {isStudent ? 'My Recent Fault Reports' : 'Recent Maintenance Activity'}
            </h2>
            <p className="text-xs text-slate-500">Latest updates across laboratory assets</p>
          </div>
          <Link
            to={isStudent ? '/my-reports' : '/maintenance'}
            className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            View all
          </Link>
        </div>

        {recentReports.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No maintenance reports recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Ticket</th>
                  <th className="px-6 py-3">Equipment</th>
                  <th className="px-6 py-3">Issue</th>
                  <th className="px-6 py-3">Severity</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {recentReports.map((rep) => (
                  <tr key={rep.id} className="hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-6 py-3.5 font-mono text-xs font-medium text-indigo-600">
                      {rep.ticket_id}
                    </td>
                    <td className="px-6 py-3.5">
                      <Link
                        to={`/equipment/${rep.equipment.asset_id}`}
                        className="font-medium text-slate-900 hover:text-indigo-600"
                      >
                        {rep.equipment.name}
                      </Link>
                      <div className="text-xs text-slate-500">{rep.equipment.asset_id}</div>
                    </td>
                    <td className="max-w-xs truncate px-6 py-3.5 text-slate-700">{rep.title}</td>
                    <td className="whitespace-nowrap px-6 py-3.5">
                      <SeverityBadge severity={rep.severity} />
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5">
                      <ReportStatusBadge status={rep.status} />
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-xs text-slate-500">
                      {formatDateTime(rep.updated_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
