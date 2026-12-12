import type { ReportRow } from "./stats";

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const HEAD = ["Period", "Total", "Completed", "Confirmed", "Pending", "Cancelled"];

function toCells(r: ReportRow) {
  return [r.label, r.total, r.completed, r.confirmed, r.pending, r.cancelled];
}

function csvCell(value: string | number) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function reportToCsv(rows: ReportRow[]) {
  return [HEAD, ...rows.map(toCells)].map((line) => line.map(csvCell).join(",")).join("\n");
}

export function exportReportCsv(rows: ReportRow[], filename: string) {
  downloadBlob(new Blob([reportToCsv(rows)], { type: "text/csv;charset=utf-8" }), filename);
}

export async function exportReportPdf(rows: ReportRow[], title: string, filename: string) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text("MediCare", 14, 18);
  doc.setFontSize(11);
  doc.setTextColor(90);
  doc.text(title, 14, 26);
  autoTable(doc, {
    startY: 32,
    head: [HEAD],
    body: rows.map(toCells),
    headStyles: { fillColor: [43, 108, 196] },
    styles: { fontSize: 10 },
  });
  downloadBlob(doc.output("blob"), filename);
}
