import { num } from '../../lib/format'

const COLUMNS = [
  { key: 'auc', label: 'AUC' },
  { key: 'pr_auc', label: 'PR-AUC' },
  { key: 'ks', label: 'KS' },
  { key: 'precision', label: 'Prec@0.5' },
  { key: 'recall', label: 'Rec@0.5' },
  { key: 'f1', label: 'F1@0.5' },
]

export function ComparisonTable({ rows }) {
  if (!rows?.length) return null
  const champion = [...rows].sort((a, b) => b.auc - a.auc)[0]

  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Candidate</th>
            {COLUMNS.map((column) => (
              <th key={column.key} scope="col">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.model} className={row.model === champion.model ? 'is-champion' : ''}>
              <td>{row.model}</td>
              {COLUMNS.map((column) => (
                <td key={column.key}>{num(row[column.key], 3)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
