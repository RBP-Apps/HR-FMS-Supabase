import React from "react";
import { getLateHistoryForEmp } from "../../utils/attendanceHelpers";

export default function AttendanceExcel({
  pageRows = [],
  selectedYear,
  selectedMonth,
  generateMonthlyAttendance,
  calcSummary,
  paidDays,
  getMonthNumber,
  biometricAttendance = [],
  fieldAttendance = [],
  lateApprovals = [],
  leaveBalances = {},
  isFinalized = false,
  daysOfWeek = [],
  currentPage = 1,
  ROWS_PER_PAGE = 1000
}) {
  const exportToExcel = () => {
    // Prepare data matching all UI AttendanceTable columns
    const exportData = [];
    const totals = {
      P: 0,
      A: 0,
      totalCL: 0,
      clUsed: 0,
      currentMonthCL: 0,
      clRemaining: 0,
      WO: 0,
      lateDays: 0,
      paidDays: 0
    };

    pageRows.forEach((emp, ri) => {
      const attendanceArray = generateMonthlyAttendance(emp, selectedYear, selectedMonth);
      const summary = calcSummary(attendanceArray);
      const genuineLateEntries = getLateHistoryForEmp(
        emp,
        attendanceArray,
        selectedYear,
        selectedMonth,
        biometricAttendance,
        fieldAttendance,
        lateApprovals
      );

      const empBalance = leaveBalances[emp.id] || leaveBalances[emp.code] || leaveBalances[emp.name];
      const totalCL = empBalance?.earnedCL ?? 0;
      const currentMonthCL = summary.CL;
      const ledgerDebits =
        empBalance?.nonFinalizedMonthDebits ??
        empBalance?.ledgerDebits ??
        (isFinalized ? Math.max(0, (empBalance?.usedCL ?? 0) - currentMonthCL) : (empBalance?.usedCL ?? 0));
      const clUsed = isFinalized
        ? (empBalance?.usedCL ?? currentMonthCL)
        : (ledgerDebits + currentMonthCL);
      const clRemaining = Math.max(0, totalCL - clUsed);
      const empPaidDays = paidDays(summary, genuineLateEntries.length);

      totals.P += summary.P;
      totals.A += summary.A;
      totals.totalCL += totalCL;
      totals.clUsed += clUsed;
      totals.currentMonthCL += currentMonthCL;
      totals.clRemaining += clRemaining;
      totals.WO += summary.WO;
      totals.lateDays += genuineLateEntries.length;
      totals.paidDays += empPaidDays;

      const row = {
        "S.No.": (currentPage - 1) * ROWS_PER_PAGE + ri + 1,
        "Employee Name": emp.name,
        "Employee Code": emp.code,
        "Department": emp.dept,
        "Company": emp.company
      };

      // Daily attendance columns (matching UI order)
      attendanceArray.forEach((status, index) => {
        const dayNum = index + 1;
        const weekday = daysOfWeek[index] || new Date(parseInt(selectedYear), getMonthNumber(selectedMonth), dayNum).toLocaleDateString("en-US", { weekday: "short" });
        row[`${dayNum} (${weekday})`] = status;
      });

      // Summary columns (matching UI AttendanceTable order)
      row["P"] = summary.P;
      row["A"] = summary.A;
      row["Total CL"] = totalCL;
      row["CL Used"] = clUsed;
      row["CL (This Month)"] = currentMonthCL;
      row["CL Remaining"] = clRemaining;
      row["WO"] = summary.WO;
      row["Late Days"] = genuineLateEntries.length;
      row["Paid Days"] = empPaidDays;

      exportData.push(row);
    });

    if (exportData.length === 0) return;

    // Add summary row with matching headers
    const headers = Object.keys(exportData[0]);
    const totalRow = {};
    headers.forEach(h => {
      totalRow[h] = "";
    });
    totalRow["Employee Name"] = "TOTAL";
    totalRow["P"] = totals.P;
    totalRow["A"] = totals.A;
    totalRow["Total CL"] = totals.totalCL;
    totalRow["CL Used"] = totals.clUsed;
    totalRow["CL (This Month)"] = totals.currentMonthCL;
    totalRow["CL Remaining"] = totals.clRemaining;
    totalRow["WO"] = totals.WO;
    totalRow["Late Days"] = totals.lateDays;
    totalRow["Paid Days"] = totals.paidDays;
    exportData.push(totalRow);

    // Convert to CSV
    const csvRows = [];

    // Add headers
    csvRows.push(headers.map(h => `"${String(h).replace(/"/g, '""')}"`).join(","));

    // Add data rows
    for (const row of exportData) {
      const values = headers.map(header => {
        const value = row[header] ?? "";
        const escaped = String(value).replace(/"/g, '""');
        return `"${escaped}"`;
      });
      csvRows.push(values.join(","));
    }

    // Create blob with UTF-8 BOM for clean Excel compatibility and download
    const blob = new Blob(["\uFEFF" + csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `attendance_${selectedYear}_${selectedMonth}_${new Date().toISOString().split("T")[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <button 
      onClick={exportToExcel}
      className="flex items-center gap-1.5 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-600 font-semibold hover:bg-slate-50 transition-colors"
    >
      ⬇ Export Excel
    </button>
  );
}
