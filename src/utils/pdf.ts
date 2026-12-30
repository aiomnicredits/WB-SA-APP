import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import wbLogoUrl from '../assets/wb-logo.png';
import type { Employee, AttendanceRecord, OfficeLocation } from '../types';
import { formatDateShort, formatHours, formatMonthLabel, formatTime12h, numberToWordsINR } from './format';
import { assertCompanyPayrollAccess, assertFinancialAccess } from './rbac';

// Preload logo image so jsPDF can embed it synchronously
let cachedLogoImg: HTMLImageElement | null = null;
if (typeof Image !== 'undefined') {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    cachedLogoImg = img;
  };
  img.src = wbLogoUrl;
}

export interface PayrollSummaryRow {
  employee: Employee;
  workingDays: number;
  presentDays: number;
  lateCount: number;
  halfDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  absentDays: number;
  payableDays: number;
  basic: number;
  hra: number;
  incentives: number;
  grossEarnings: number;
  pf: number;
  pt: number;
  leaveDeduction: number;
  otherDeductions: number;
  totalDeductions: number;
  netPay: number;
  finalized: boolean;
  paidAt?: string;
}

function drawBrandMark(doc: jsPDF, x: number, y: number, size: number) {
  // Crisp white circular badge hosting the official WB logo
  const r = size / 2;
  doc.setFillColor(255, 255, 255);
  doc.circle(x + r, y + r, r, 'F');
  if (cachedLogoImg && cachedLogoImg.complete && cachedLogoImg.naturalWidth > 0) {
    doc.addImage(cachedLogoImg, 'PNG', x + 0.5, y + 0.5, size - 1, size - 1);
  } else {
    doc.setDrawColor(17, 24, 39);
    doc.setLineWidth(size * 0.08);
    doc.circle(x + r, y + r, r * 0.8, 'S');
    doc.setTextColor(17, 24, 39);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(size * 0.42);
    doc.text('WB', x + r, y + r + size * 0.14, { align: 'center' });
  }
}

function fmtRs(val: number): string {
  return `Rs. ${Math.round(val).toLocaleString('en-IN')}`;
}

export function generatePaySlipPDF(
  row: PayrollSummaryRow,
  month: string,
  office?: OfficeLocation,
  actor?: Employee | null
) {
  if (actor !== undefined) {
    assertFinancialAccess(actor, row.employee.id);
  }
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();

  // Outer subtle border
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.4);
  doc.roundedRect(10, 10, pageW - 20, 277, 3, 3);

  // Header band (Obsidian Black)
  doc.setFillColor(13, 13, 16);
  doc.roundedRect(10, 10, pageW - 20, 34, 3, 3, 'F');
  doc.rect(10, 34, pageW - 20, 10, 'F');
  // Subtle Royal Gold bottom accent line
  doc.setFillColor(212, 160, 23);
  doc.rect(10, 42.5, pageW - 20, 1.5, 'F');

  drawBrandMark(doc, 18, 17, 18);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('WORLD BUILDING', 41, 25);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(240, 192, 64);
  doc.text('Staff Attendance, HRM & Payroll Suite  |  Ongole, Andhra Pradesh', 41, 31);
  doc.setTextColor(212, 212, 216);
  doc.text(office ? `Branch: ${office.name}  •  ${office.address}` : 'Corporate Headquarters, Ongole', 41, 36.5);

  doc.setFillColor(212, 160, 23);
  doc.roundedRect(pageW - 62, 19, 44, 15, 2, 2, 'F');
  doc.setTextColor(13, 13, 16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('SALARY SLIP', pageW - 40, 25, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.text(formatMonthLabel(month).toUpperCase(), pageW - 40, 30.5, { align: 'center' });

  // Employee Details box
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('EMPLOYEE INFORMATION', 18, 54);

  autoTable(doc, {
    startY: 57,
    margin: { left: 18, right: 18 },
    theme: 'grid',
    styles: { fontSize: 8.8, cellPadding: 3, lineColor: [226, 232, 240], textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 34 },
      1: { cellWidth: 53 },
      2: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 34 },
      3: { cellWidth: 53 },
    },
    body: [
      ['Employee Name', row.employee.name, 'Employee Code', row.employee.empCode],
      ['Designation', row.employee.title, 'Division', row.employee.division],
      ['Department', row.employee.department, 'Date of Joining', formatDateShort(row.employee.joinDate)],
      ['Email ID', row.employee.email, 'Pay Status', row.finalized ? 'FINALIZED / PAID' : 'DRAFT PREVIEW'],
    ],
  });

  // Attendance Summary band
  const attY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('ATTENDANCE SUMMARY', 18, attY);

  autoTable(doc, {
    startY: attY + 3,
    margin: { left: 18, right: 18 },
    theme: 'grid',
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8.2, halign: 'center' },
    bodyStyles: { fontSize: 9.5, fontStyle: 'bold', halign: 'center', textColor: [11, 31, 58] },
    head: [['Working Days', 'Present', 'Late Marks', 'Half Days', 'Paid Leave', 'Unpaid / Absent', 'Payable Days']],
    body: [[
      String(row.workingDays),
      String(row.presentDays),
      String(row.lateCount),
      String(row.halfDays),
      String(row.paidLeaveDays),
      String(row.unpaidLeaveDays + row.absentDays),
      String(row.payableDays),
    ]],
  });

  // Earnings & Deductions side-by-side table
  const edY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('EARNINGS & DEDUCTIONS BREAKDOWN', 18, edY);

  autoTable(doc, {
    startY: edY + 3,
    margin: { left: 18, right: 18 },
    theme: 'grid',
    headStyles: { fillColor: [13, 13, 16], textColor: [240, 192, 64], fontSize: 9, fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 3.8, lineColor: [226, 232, 240] },
    columnStyles: {
      0: { cellWidth: 55 },
      1: { halign: 'right', cellWidth: 32 },
      2: { cellWidth: 55 },
      3: { halign: 'right', cellWidth: 32 },
    },
    head: [['Earnings', 'Amount', 'Deductions', 'Amount']],
    body: [
      ['Basic Pay', fmtRs(row.basic), 'Provident Fund (PF)', fmtRs(row.pf)],
      ['House Rent Allowance (HRA)', fmtRs(row.hra), 'Professional Tax (PT)', fmtRs(row.pt)],
      ['Incentives / Bonus', fmtRs(row.incentives), 'Leave / Absent Deduction', fmtRs(row.leaveDeduction)],
      ['', '', 'Other Deductions', fmtRs(row.otherDeductions)],
      [
        { content: 'Gross Earnings', styles: { fontStyle: 'bold', fillColor: [254, 249, 231] } },
        { content: fmtRs(row.grossEarnings), styles: { fontStyle: 'bold', halign: 'right', fillColor: [254, 249, 231] } },
        { content: 'Total Deductions', styles: { fontStyle: 'bold', fillColor: [254, 242, 242], textColor: [153, 27, 27] } },
        { content: fmtRs(row.totalDeductions), styles: { fontStyle: 'bold', halign: 'right', fillColor: [254, 242, 242], textColor: [153, 27, 27] } },
      ],
    ],
  });

  // Net Pay Highlight Box
  const netY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(16, 185, 129);
  doc.setLineWidth(0.6);
  doc.roundedRect(18, netY, pageW - 36, 24, 3, 3, 'FD');

  doc.setTextColor(6, 95, 70);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('NET PAYABLE SALARY', 25, netY + 9);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`In Words: ${numberToWordsINR(row.netPay)}`, 25, netY + 17);

  doc.setTextColor(4, 120, 87);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(fmtRs(row.netPay), pageW - 25, netY + 14.5, { align: 'right' });

  // Signature block
  const sigY = netY + 48;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(22, sigY, 82, sigY);
  doc.line(pageW - 82, sigY, pageW - 22, sigY);

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('Employee Signature', 52, sigY + 5, { align: 'center' });
  doc.text('Authorized Signatory (CEO / HR)', pageW - 52, sigY + 5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text('World Building Pvt. Ltd.', pageW - 52, sigY + 9.5, { align: 'center' });

  // Footer
  doc.setFontSize(7.8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `This is a computer-generated salary slip issued by World Building HRM on ${new Date().toLocaleDateString('en-IN')}.`,
    pageW / 2,
    278,
    { align: 'center' }
  );

  const safeName = row.employee.name.replace(/[^a-z0-9]+/gi, '_');
  doc.save(`WorldBuilding_Payslip_${safeName}_${month}.pdf`);
}

export function generateAttendanceReportPDF(
  title: string,
  subtitle: string,
  records: AttendanceRecord[],
  employeeMap: Map<string, Employee>
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();

  doc.setFillColor(13, 13, 16);
  doc.rect(0, 0, pageW, 24, 'F');
  doc.setFillColor(212, 160, 23);
  doc.rect(0, 23, pageW, 1.2, 'F');
  drawBrandMark(doc, 12, 5, 14);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(`WORLD BUILDING — ${title.toUpperCase()}`, 30, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(240, 192, 64);
  doc.text(`${subtitle}  |  Generated: ${new Date().toLocaleString('en-IN')}`, 30, 18);

  autoTable(doc, {
    startY: 30,
    margin: { left: 12, right: 12 },
    styles: { fontSize: 8, cellPadding: 2.6 },
    headStyles: { fillColor: [24, 24, 31], textColor: [240, 192, 64], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [['Date', 'Emp Code', 'Employee', 'Division', 'Department', 'Punch In', 'Punch Out', 'Hours', 'Location', 'Status']],
    body: records.map((r) => {
      const emp = employeeMap.get(r.employeeId);
      return [
        formatDateShort(r.date),
        emp?.empCode ?? '—',
        emp?.name ?? 'Unknown',
        emp?.division ?? '—',
        emp?.department ?? '—',
        formatTime12h(r.punchInTime),
        formatTime12h(r.punchOutTime),
        formatHours(r.totalHours),
        r.punchInGeo?.officeName ?? '—',
        r.status.toUpperCase(),
      ];
    }),
  });

  doc.save(`WorldBuilding_${title.replace(/[^a-z0-9]+/gi, '_')}.pdf`);
}

export function generatePayrollReportPDF(
  rows: PayrollSummaryRow[],
  month: string,
  actor?: Employee | null
) {
  if (actor !== undefined) {
    assertCompanyPayrollAccess(actor);
  }
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();

  doc.setFillColor(13, 13, 16);
  doc.rect(0, 0, pageW, 24, 'F');
  doc.setFillColor(212, 160, 23);
  doc.rect(0, 23, pageW, 1.2, 'F');
  drawBrandMark(doc, 12, 5, 14);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(`WORLD BUILDING — PAYROLL SUMMARY (${formatMonthLabel(month).toUpperCase()})`, 30, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(240, 192, 64);
  doc.text(`Total Net Payout: ${fmtRs(rows.reduce((s, r) => s + r.netPay, 0))}  |  Employees: ${rows.length}`, 30, 18);

  autoTable(doc, {
    startY: 30,
    margin: { left: 10, right: 10 },
    styles: { fontSize: 7.8, cellPadding: 2.5 },
    headStyles: { fillColor: [24, 24, 31], textColor: [240, 192, 64], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [['Code', 'Employee', 'Department', 'Days', 'Late', 'Basic', 'HRA', 'Bonus', 'Gross', 'PF/PT', 'Leave Ded.', 'Net Pay', 'Status']],
    body: rows.map((r) => [
      r.employee.empCode,
      r.employee.name,
      r.employee.department,
      `${r.payableDays}/${r.workingDays}`,
      String(r.lateCount),
      fmtRs(r.basic),
      fmtRs(r.hra),
      fmtRs(r.incentives),
      fmtRs(r.grossEarnings),
      fmtRs(r.pf + r.pt),
      fmtRs(r.leaveDeduction + r.otherDeductions),
      fmtRs(r.netPay),
      r.finalized ? 'FINALIZED' : 'DRAFT',
    ]),
  });

  doc.save(`WorldBuilding_Payroll_Report_${month}.pdf`);
}
