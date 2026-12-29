/** Build CSV text. Every cell is quoted; formula-like text is neutralised for spreadsheets. */
export function toCsv(rows: (string | number | null)[][]): string {
  return (
    rows
      .map((row) =>
        row
          .map((cell) => {
            let s = cell === null ? "" : String(cell);
            if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
            return `"${s.replace(/"/g, '""')}"`;
          })
          .join(","),
      )
      .join("\r\n") + "\r\n"
  );
}

export function csvResponse(name: string, body: string) {
  return new Response("\uFEFF" + body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
