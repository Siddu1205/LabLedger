import {
  EQUIPMENT_CONDITION_LABELS,
  EQUIPMENT_STATUS_LABELS,
  SEVERITY_LABELS,
} from '../utils/formatters'

const EQUIPMENT_STATUS_STYLES = {
  operational: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  under_maintenance: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  faulty: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  decommissioned: 'bg-slate-100 text-slate-600 ring-slate-500/20',
}

const CONDITION_STYLES = {
  excellent: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  good: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  fair: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  poor: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  damaged: 'bg-rose-50 text-rose-700 ring-rose-600/20',
}

const REPORT_STATUS_STYLES = {
  Reported: 'bg-slate-100 text-slate-700 ring-slate-600/20',
  'Under Review': 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  Assigned: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  'In Progress': 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Closed: 'bg-zinc-100 text-zinc-700 ring-zinc-600/20',
}

const SEVERITY_STYLES = {
  low: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  medium: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  high: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  critical: 'bg-rose-50 text-rose-700 ring-rose-600/20',
}

const ROLE_STYLES = {
  student: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  staff: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  admin: 'bg-purple-50 text-purple-700 ring-purple-600/20',
}

export function EquipmentStatusBadge({ status }) {
  const cls = EQUIPMENT_STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 ring-slate-500/20'
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}>
      {EQUIPMENT_STATUS_LABELS[status] || status}
    </span>
  )
}

export function ConditionBadge({ condition }) {
  const cls = CONDITION_STYLES[condition] || 'bg-slate-100 text-slate-700 ring-slate-500/20'
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}>
      {EQUIPMENT_CONDITION_LABELS[condition] || condition}
    </span>
  )
}

export function ReportStatusBadge({ status }) {
  const cls = REPORT_STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 ring-slate-500/20'
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}>
      {status}
    </span>
  )
}

export function SeverityBadge({ severity }) {
  const cls = SEVERITY_STYLES[severity] || 'bg-slate-100 text-slate-700 ring-slate-500/20'
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}>
      {SEVERITY_LABELS[severity] || severity}
    </span>
  )
}

export function RoleBadge({ role }) {
  const cls = ROLE_STYLES[role] || 'bg-slate-100 text-slate-700 ring-slate-500/20'
  const labels = { student: 'Student', staff: 'Lab Staff', admin: 'Administrator' }
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}>
      {labels[role] || role}
    </span>
  )
}
