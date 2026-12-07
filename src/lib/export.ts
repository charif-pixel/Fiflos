import "server-only";
import ExcelJS from "exceljs";

export type Column<T> = { header: string; value: (row: T) => string | number | null | undefined; width?: number };

function csvCell(v: unknown) {
  const s = v === null || v === undefined ? "" : String(v);
  // Neutralise les formules (injection CSV) et échappe les guillemets.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv<T>(rows: T[], columns: Column<T>[]) {
  const lines = [columns.map((c) => csvCell(c.header)).join(";"), ...rows.map((r) => columns.map((c) => csvCell(c.value(r))).join(";"))];
  return "﻿" + lines.join("\r\n");
}

export async function toXlsx(sheets: { name: string; rows: unknown[]; columns: Column<never>[] }[]) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "FILFOS";
  wb.created = new Date();
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name.slice(0, 31));
    ws.columns = s.columns.map((c) => ({ header: c.header, width: c.width ?? 22 }));
    for (const r of s.rows) ws.addRow(s.columns.map((c) => c.value(r as never) ?? ""));
    const header = ws.getRow(1);
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B1F3A" } };
    ws.views = [{ state: "frozen", ySplit: 1 }];
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function fileResponse(body: string | Buffer, filename: string, type: string) {
  return new Response(typeof body === "string" ? body : new Uint8Array(body), {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

export const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const CSV_TYPE = "text/csv; charset=utf-8";

export function slug(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
}
