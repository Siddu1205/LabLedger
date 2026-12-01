import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { analyticsService } from '../services/api'
import { EquipmentStatusBadge } from '../components/StatusBadge'
import { ErrorAlert, LoadingState } from '../components/StateFeedback'
import { getApiErrorMessage } from '../utils/formatters'

const PIE_COLORS = ['#6366f1', '#0ea5e9', '#f59e0b', '#10b981', '#ef4444', '#64748b']

export default function AnalyticsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadAnalytics = async () => {
    setLoading(true)
    setError('')
    try {
      const overview = await analyticsService.overview()
      setData(overview)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load analytics data.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAnalytics()
  }, [])

  if (loading) return <LoadingState message="Computing laboratory analytics..." />
  if (error) return <ErrorAlert message={error} onRetry={loadAnalytics} />
  if (!data) return null

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Maintenance & Reliability Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Failure frequency, category distribution, repair throughput, and laboratory downtime.
        </p>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="text-base font-semibold text-slate-900">Monthly Repair Statistics</h2>
          <p className="text-xs text-slate-500">Reported vs. resolved maintenance tickets</p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthly_repair_stats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="reported" name="Reported" fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="text-base font-semibold text-slate-900">Reports by Equipment Category</h2>
          <p className="text-xs text-slate-500">Failure distribution across asset types</p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.reports_by_category} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis
                  dataKey="category"
                  type="category"
                  width={120}
                  tick={{ fontSize: 12, fill: '#475569' }}
                />
                <Tooltip />
                <Bar dataKey="count" name="Reports" fill="#0ea5e9" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="text-base font-semibold text-slate-900">Ticket Status Breakdown</h2>
          <p className="text-xs text-slate-500">Current workflow distribution</p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.reports_by_status.filter((s) => s.count > 0)}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                  label
                >
                  {data.reports_by_status.map((entry, idx) => (
                    <Cell key={entry.status} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="text-base font-semibold text-slate-900">Laboratory Downtime & SLA</h2>
          <p className="text-xs text-slate-500">Average resolution time and open issues per lab</p>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-medium uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Laboratory</th>
                  <th className="px-4 py-2.5">Total Reports</th>
                  <th className="px-4 py-2.5">Open Issues</th>
                  <th className="px-4 py-2.5">Avg Resolution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.equipment_downtime.map((row) => (
                  <tr key={row.laboratory_name}>
                    <td className="px-4 py-3 font-medium text-slate-900">{row.laboratory_name}</td>
                    <td className="px-4 py-3 text-slate-600">{row.total_reports}</td>
                    <td className="px-4 py-3 text-amber-700 font-medium">{row.open_issues}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {row.avg_resolution_hours > 0 ? `${row.avg_resolution_hours} hrs` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Most Frequently Failing Assets */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Most Frequently Failing Assets</h2>
          <p className="text-xs text-slate-500">Equipment with highest cumulative fault reports</p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-medium uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3">Asset ID</th>
                <th className="px-6 py-3">Equipment Name</th>
                <th className="px-6 py-3">Category</th>
                <th className="px-6 py-3">Laboratory</th>
                <th className="px-6 py-3">Reports</th>
                <th className="px-6 py-3">Current Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {data.most_failing_assets.map((asset) => (
                <tr key={asset.asset_id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3 font-mono text-xs font-semibold text-indigo-600">
                    <Link to={`/equipment/${asset.asset_id}`} className="hover:underline">
                      {asset.asset_id}
                    </Link>
                  </td>
                  <td className="px-6 py-3 font-medium text-slate-900">{asset.name}</td>
                  <td className="px-6 py-3 text-slate-600">{asset.category}</td>
                  <td className="px-6 py-3 text-slate-600">{asset.laboratory_name}</td>
                  <td className="px-6 py-3 font-semibold text-rose-600">{asset.report_count}</td>
                  <td className="px-6 py-3">
                    <EquipmentStatusBadge status={asset.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
