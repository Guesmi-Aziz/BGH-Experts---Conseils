import { useMemo, useState } from 'react';
import { AlertTriangle, Search } from 'lucide-react';
import { RECORD_FIELDS } from '../../lib/labels';
import { formatDate, formatDateTime, formatNumber, formatTimestamp } from '../../lib/format';
import { EmptyState, ErrorState } from '../ui/States';
import { SkeletonRows } from '../ui/Skeleton';

/** Columns: from the backend `fields` when provided, else derived from the records. */
function columnsFor(records, fields) {
  if (fields?.length) return fields;
  const keys = new Set();
  records.forEach((r) => Object.keys(r).forEach((k) => keys.add(k)));
  const known = Object.keys(RECORD_FIELDS).filter((k) => keys.has(k));
  return [...known, ...[...keys].filter((k) => !RECORD_FIELDS[k])].map((key) => ({
    key,
    label: RECORD_FIELDS[key] ?? key,
    type: key === 'id' ? 'id' : 'text',
  }));
}

function renderValue(type, value) {
  if (value === null || value === undefined || value === '') return null;
  if (type === 'date') return formatDate(value) ?? String(value);
  if (type === 'datetime') return formatDateTime(value) ?? String(value);
  if (type === 'timestamp') return formatTimestamp(value) ?? String(value);
  if (type === 'time') return String(value).replace(':', 'h');
  if (type === 'number') return formatNumber(value);
  return String(value);
}

/**
 * Read-only view of the original source records. `activeId` gently highlights
 * one record (e.g. hovered in the reception timeline).
 * `highlights` maps a record id to { fields: string[] | null, anomalyIds: string[] }
 * — built from backend anomaly data (affectedRecords / highlightedFields).
 * Records are never hidden or altered; `onlyHighlighted` is a user-controlled filter.
 */
export function SourceDataTable({
  records,
  fields,
  highlights = {},
  loading,
  error,
  onRetry,
  searchable = false,
  allowFilter = false,
  caption,
  missingIsSuspicious = true,
  activeId,
}) {
  const [query, setQuery] = useState('');
  const [onlyHighlighted, setOnlyHighlighted] = useState(false);

  const columns = useMemo(() => columnsFor(records ?? [], fields), [records, fields]);
  const visible = useMemo(() => {
    let list = records ?? [];
    if (onlyHighlighted) list = list.filter((r) => highlights[r.id]);
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((r) => Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q)));
    return list;
  }, [records, highlights, onlyHighlighted, query]);

  if (error && !records) return <ErrorState error={error} onRetry={onRetry} />;
  if (loading && !records) return <SkeletonRows rows={4} columns={5} />;
  if (!records?.length) return <EmptyState title="Aucune session source" />;

  const suspiciousCount = records.filter((r) => highlights[r.id]).length;

  return (
    <div className="sources">
      {(searchable || allowFilter) && (
        <div className="toolbar">
          {searchable && (
            <label className="search">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Rechercher une session</span>
              <input
                type="search"
                placeholder="Rechercher (ex. inaki.z, SES-014…)"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          )}
          {allowFilter && (
            <label className="checkbox">
              <input type="checkbox" checked={onlyHighlighted} onChange={(e) => setOnlyHighlighted(e.target.checked)} />
              Afficher uniquement les sessions suspectes ({suspiciousCount})
            </label>
          )}
          <span className="toolbar__count">{visible.length} / {records.length} sessions</span>
        </div>
      )}

      <div className="table-wrap table-wrap--scroll">
        <table className="table table--data">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>
              {columns.map((c) => <th key={c.key} scope="col">{c.label}</th>)}
              <th scope="col">Contrôle</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr><td colSpan={columns.length + 1} className="cell-empty">Aucune session ne correspond à la recherche.</td></tr>
            )}
            {visible.map((record) => {
              const hl = highlights[record.id];
              const fieldFlagged = (key) => Boolean(hl && (!hl.fields || hl.fields.includes(key)));
              return (
                <tr
                  key={record.id}
                  className={[hl ? 'row-flagged' : '', activeId === record.id ? 'is-selected' : ''].join(' ').trim() || undefined}
                >
                  {columns.map(({ key, type }) => {
                    const display = renderValue(type, record[key]);
                    const missing = display === null;
                    // Whole-row mode (no field info): flag every value, and a missing value is shown as such.
                    const flagged = fieldFlagged(key);
                    return (
                      <td
                        key={key}
                        className={[type === 'id' ? 'mono' : '', flagged ? 'cell-flagged' : ''].join(' ')}
                      >
                        {missing ? (
                          flagged && missingIsSuspicious ? (
                            <span className="missing missing--flagged">
                              <AlertTriangle size={13} aria-hidden="true" /> Manquant
                            </span>
                          ) : (
                            <span className="missing">—</span>
                          )
                        ) : (
                          display
                        )}
                      </td>
                    );
                  })}
                  <td>
                    {hl ? (
                      <span className="flag">
                        <AlertTriangle size={14} aria-hidden="true" />
                        {hl.anomalyIds.join(', ')}
                      </span>
                    ) : (
                      <span className="ok-text">Conforme</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Build the highlight map from backend anomaly objects. */
export function buildHighlights(anomalies = []) {
  const map = {};
  anomalies.forEach((a) => {
    (a.affectedRecords ?? []).forEach((recordId) => {
      const entry = (map[recordId] ??= { fields: [], anomalyIds: [] });
      entry.anomalyIds.push(a.id);
      if (a.highlightedFields?.length && entry.fields) entry.fields.push(...a.highlightedFields);
      else entry.fields = null; // no field info from backend → highlight whole row
    });
  });
  return map;
}
