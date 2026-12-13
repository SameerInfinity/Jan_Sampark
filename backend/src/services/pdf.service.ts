import PDFDocument from 'pdfkit';

/**
 * PDF generation for certificates and printable reports. Uses PDFKit's
 * built-in fonts; text is English (names are printed as entered).
 */

const INK = '#1f3a8a';
const TEXT = '#171717';
const MUTED = '#5b5b5b';
const HAIRLINE = '#d9d9de';

const BRAND_LINE = 'Jan Sampark · Platform developed by NKSKILLEDGE Private Limited';

function toBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

const fmtDate = (d: Date) =>
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(d);

// ── Internship completion certificate ───────────────────────────────────────

export interface CertificateData {
  certificateNo: string;
  verificationCode: string;
  verifyUrl: string;
  studentName: string;
  institution: string;
  course: string;
  internshipTitle: string;
  department: string;
  startDate: Date;
  endDate: Date;
  issuedAt: Date;
  officeName: string;
  constituencyName: string;
}

export function generateCertificatePdf(d: CertificateData): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0, info: { Title: `Certificate ${d.certificateNo}`, Author: d.officeName, Creator: BRAND_LINE } });
  const W = doc.page.width;
  const H = doc.page.height;

  doc.rect(24, 24, W - 48, H - 48).lineWidth(1.5).strokeColor(INK).stroke();
  doc.rect(32, 32, W - 64, H - 64).lineWidth(0.5).strokeColor(HAIRLINE).stroke();

  doc.fillColor(INK).font('Helvetica-Bold').fontSize(11).text('JAN SAMPARK', 64, 64, { characterSpacing: 2 });
  doc.fillColor(MUTED).font('Helvetica').fontSize(10).text(`${d.officeName}, ${d.constituencyName}`, 64, 80);
  doc.fillColor(MUTED).fontSize(9).text(d.certificateNo, W - 264, 64, { width: 200, align: 'right' });

  doc.fillColor(TEXT).font('Times-Roman').fontSize(32).text('Certificate of Internship Completion', 0, 150, { width: W, align: 'center' });
  doc.moveTo(W / 2 - 60, 200).lineTo(W / 2 + 60, 200).lineWidth(1).strokeColor(INK).stroke();

  doc.fillColor(MUTED).font('Helvetica').fontSize(12).text('This is to certify that', 0, 228, { width: W, align: 'center' });
  doc.fillColor(TEXT).font('Times-Bold').fontSize(28).text(d.studentName, 0, 252, { width: W, align: 'center' });

  const body =
    `a student of ${d.course} at ${d.institution}, has successfully completed an internship as ` +
    `“${d.internshipTitle}” with the ${d.department}, ${d.officeName}, ${d.constituencyName}, ` +
    `from ${fmtDate(d.startDate)} to ${fmtDate(d.endDate)}.`;
  doc.fillColor(TEXT).font('Helvetica').fontSize(12.5).text(body, 140, 300, { width: W - 280, align: 'center', lineGap: 4 });

  const baseY = H - 150;
  doc.fillColor(MUTED).font('Helvetica').fontSize(9);
  doc.text('Issued on', 64, baseY);
  doc.text('Verification code', 64, baseY + 34);
  doc.fillColor(TEXT).font('Helvetica-Bold').fontSize(11);
  doc.text(fmtDate(d.issuedAt), 64, baseY + 12);
  doc.font('Courier-Bold').fontSize(12).text(d.verificationCode, 64, baseY + 46);
  doc.fillColor(MUTED).font('Helvetica').fontSize(8).text(`Verify at ${d.verifyUrl}`, 64, baseY + 64);

  doc.moveTo(W - 284, baseY + 40).lineTo(W - 64, baseY + 40).lineWidth(0.75).strokeColor(TEXT).stroke();
  doc.fillColor(TEXT).font('Helvetica-Bold').fontSize(10).text('Authorised signatory', W - 284, baseY + 48, { width: 220, align: 'center' });
  doc.fillColor(MUTED).font('Helvetica').fontSize(9).text(d.officeName, W - 284, baseY + 62, { width: 220, align: 'center' });

  doc.fillColor(MUTED).fontSize(7.5).text(BRAND_LINE, 0, H - 48, { width: W, align: 'center' });

  return toBuffer(doc);
}

// ── Grievance summary report ────────────────────────────────────────────────

export interface SummaryReportData {
  officeName: string;
  constituencyName: string;
  periodLabel: string;
  generatedBy: string;
  generatedAt: Date;
  kpis: { label: string; value: string }[];
  sections: { title: string; columns: string[]; rows: (string | number)[][]; align?: ('left' | 'right')[] }[];
}

export function generateSummaryPdf(r: SummaryReportData): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true, info: { Title: 'Grievance summary report', Author: r.officeName, Creator: BRAND_LINE } });
  const left = doc.page.margins.left;
  const width = doc.page.width - left - doc.page.margins.right;

  doc.fillColor(INK).font('Helvetica-Bold').fontSize(10).text('JAN SAMPARK', left, 48, { characterSpacing: 2 });
  doc.fillColor(TEXT).font('Helvetica-Bold').fontSize(20).text('Grievance summary report', left, 66);
  doc.fillColor(MUTED).font('Helvetica').fontSize(10)
    .text(`${r.officeName}, ${r.constituencyName}`, left, 94)
    .text(`Period: ${r.periodLabel}`, left, 108)
    .text(`Generated ${fmtDate(r.generatedAt)} by ${r.generatedBy}`, left, 122);

  // KPI strip
  let y = 152;
  const cols = Math.min(r.kpis.length, 4);
  const cellW = width / cols;
  r.kpis.forEach((k, i) => {
    const cx = left + (i % cols) * cellW;
    const cy = y + Math.floor(i / cols) * 54;
    doc.rect(cx, cy, cellW - 8, 46).fillColor('#f4f4f5').fill();
    doc.fillColor(MUTED).font('Helvetica').fontSize(8.5).text(k.label, cx + 10, cy + 8, { width: cellW - 28 });
    doc.fillColor(TEXT).font('Helvetica-Bold').fontSize(16).text(k.value, cx + 10, cy + 22, { width: cellW - 28 });
  });
  y += Math.ceil(r.kpis.length / cols) * 54 + 16;

  for (const section of r.sections) {
    const rowH = 18;
    const needed = 40 + rowH * Math.min(section.rows.length + 1, 6);
    if (y + needed > doc.page.height - 72) {
      doc.addPage();
      y = 48;
    }
    doc.fillColor(TEXT).font('Helvetica-Bold').fontSize(12).text(section.title, left, y);
    y += 22;

    const colW = section.columns.map((_, i) => (i === 0 ? width * 0.4 : (width * 0.6) / (section.columns.length - 1)));
    const align = section.align ?? section.columns.map((_, i) => (i === 0 ? 'left' : 'right'));
    const drawRow = (cells: (string | number)[], header: boolean) => {
      let x = left;
      doc.font(header ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).fillColor(header ? MUTED : TEXT);
      cells.forEach((cell, i) => {
        doc.text(String(cell), x + 4, y + 5, { width: colW[i] - 8, align: align[i], lineBreak: false, ellipsis: true });
        x += colW[i];
      });
      y += rowH;
      doc.moveTo(left, y).lineTo(left + width, y).lineWidth(0.5).strokeColor(HAIRLINE).stroke();
    };

    drawRow(section.columns, true);
    for (const row of section.rows) {
      if (y + rowH > doc.page.height - 72) {
        doc.addPage();
        y = 48;
        drawRow(section.columns, true);
      }
      drawRow(row, false);
    }
    if (section.rows.length === 0) {
      doc.fillColor(MUTED).font('Helvetica').fontSize(9).text('No data for this period', left + 4, y + 5);
      y += rowH;
    }
    y += 20;
  }

  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    // Footer sits inside the bottom margin; lift the margin so PDFKit doesn't add a page.
    doc.page.margins.bottom = 0;
    const bottom = doc.page.height - 36;
    doc.fillColor(MUTED).font('Helvetica').fontSize(7.5);
    doc.text(BRAND_LINE, left, bottom, { width: width / 2, lineBreak: false });
    doc.text(`Page ${i + 1} of ${range.count}`, left + width / 2, bottom, { width: width / 2, align: 'right', lineBreak: false });
  }

  return toBuffer(doc);
}
