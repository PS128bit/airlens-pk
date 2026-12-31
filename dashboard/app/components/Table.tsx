/** The numbers behind a chart, for anyone who would rather read them. */
export function Table({ columns, rows }: { columns: string[]; rows: (string | number)[][] }) {
  return (
    <details>
      <summary>Show the numbers</summary>
      <div className="scroll">
        <table>
          <thead><tr>{columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((v, i) => <td key={columns[i]}>{v}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}
