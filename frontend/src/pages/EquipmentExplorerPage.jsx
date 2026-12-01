import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, MapPin, QrCode, Search } from 'lucide-react'
import { equipmentService, laboratoryService } from '../services/api'
import { ConditionBadge, EquipmentStatusBadge } from '../components/StatusBadge'
import { EmptyState, ErrorAlert, LoadingState } from '../components/StateFeedback'
import { getApiErrorMessage } from '../utils/formatters'

export default function EquipmentExplorerPage() {
  const [items, setItems] = useState([])
  const [labs, setLabs] = useState([])
  const [categories, setCategories] = useState([])
  const [filters, setFilters] = useState({
    search: '',
    laboratory_id: '',
    category: '',
    status: '',
    page: 1,
  })
  const [meta, setMeta] = useState({ total: 0, total_pages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([laboratoryService.list(), equipmentService.categories()])
      .then(([labsData, catsData]) => {
        setLabs(labsData)
        setCategories(catsData)
      })
      .catch(() => {})
  }, [])

  const fetchEquipment = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = {
        page: filters.page,
        page_size: 12,
      }
      if (filters.search.trim()) params.search = filters.search.trim()
      if (filters.laboratory_id) params.laboratory_id = filters.laboratory_id
      if (filters.category) params.category = filters.category
      if (filters.status) params.status = filters.status

      const data = await equipmentService.list(params)
      setItems(data.items)
      setMeta({ total: data.total, total_pages: data.total_pages })
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load equipment catalog.'))
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    fetchEquipment()
  }, [fetchEquipment])

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }))
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Equipment Explorer</h1>
        <p className="mt-1 text-sm text-slate-500">
          Search and inspect laboratory instruments across all campus departments.
        </p>
      </div>

      {/* Filters Bar */}
      <div className="card p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              placeholder="Search name, asset ID, model..."
              className="input-field pl-9"
            />
          </div>

          <select
            value={filters.laboratory_id}
            onChange={(e) => updateFilter('laboratory_id', e.target.value)}
            className="input-field"
          >
            <option value="">All Laboratories</option>
            {labs.map((lab) => (
              <option key={lab.id} value={lab.id}>
                {lab.name} ({lab.code})
              </option>
            ))}
          </select>

          <select
            value={filters.category}
            onChange={(e) => updateFilter('category', e.target.value)}
            className="input-field"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => updateFilter('status', e.target.value)}
            className="input-field"
          >
            <option value="">All Statuses</option>
            <option value="operational">Operational</option>
            <option value="under_maintenance">Under Maintenance</option>
            <option value="faulty">Faulty</option>
            <option value="decommissioned">Decommissioned</option>
          </select>
        </div>
      </div>

      <ErrorAlert message={error} onRetry={fetchEquipment} />

      {loading ? (
        <LoadingState message="Searching equipment..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No matching equipment"
          description="Try clearing or adjusting your search filters."
          action={
            <button
              type="button"
              onClick={() =>
                setFilters({ search: '', laboratory_id: '', category: '', status: '', page: 1 })
              }
              className="btn-secondary"
            >
              Reset filters
            </button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((eq) => (
              <Link
                key={eq.id}
                to={`/equipment/${eq.asset_id}`}
                className="card group flex flex-col justify-between p-5 transition-all hover:border-indigo-300 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
                      <QrCode className="h-3 w-3 text-slate-500" />
                      {eq.asset_id}
                    </span>
                    <EquipmentStatusBadge status={eq.status} />
                  </div>

                  <h3 className="mt-3 text-base font-semibold text-slate-900 group-hover:text-indigo-600">
                    {eq.name}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-slate-500">
                    {eq.category}
                    {eq.manufacturer ? ` • ${eq.manufacturer}` : ''}
                  </p>

                  <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 text-slate-400" />
                      <span className="truncate">{eq.laboratory?.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      <span className="truncate">{eq.location_detail}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <ConditionBadge condition={eq.condition} />
                  <span className="text-xs font-medium text-indigo-600 group-hover:underline">
                    View details →
                  </span>
                </div>
              </Link>
            ))}
          </div>

          {meta.total_pages > 1 && (
            <div className="flex items-center justify-between pt-2 text-sm text-slate-600">
              <span>
                Showing page {filters.page} of {meta.total_pages} ({meta.total} assets)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={filters.page <= 1}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={filters.page >= meta.total_pages}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
