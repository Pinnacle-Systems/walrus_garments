import React, { useEffect, useMemo, useState } from "react";
import ReactECharts from "echarts-for-react";
import * as echarts from "echarts";

import { Card, CardHeader, CardContent, Box, Typography } from "@mui/material";

// import SpinLoader from "../../../utils/spinLoader";
import {
  FaTimes,
  FaSearch,
  FaStepBackward,
  FaStepForward,
  FaChevronLeft,
  FaChevronRight,
  FaSortAmountUp,
  FaSortAmountDown,
} from "react-icons/fa";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";

import { useGetSlowMovingItemsByVelocityQuery, useGetSlowMovingItemsQuery } from "../../../../redux/uniformService/SalesDashboardService.js";
import { addInsightsRowTurnOver } from "../../../../Utils/helper.js";
import { TopSellingChart } from "./TopSellingItems";

const AGING_RANGES = [
  { label: "0–30", min: 0, max: 30 },
  { label: "31–60", min: 31, max: 60 },
  { label: "61–90", min: 61, max: 90 },
  { label: "91–120", min: 91, max: 120 },
  { label: "121–150", min: 121, max: 150 },
  { label: "151–180", min: 151, max: 180 },
  { label: "181–210", min: 181, max: 210 },
  { label: "211–240", min: 211, max: 240 },
  { label: "241–270", min: 241, max: 270 },
  { label: "271–300", min: 271, max: 300 },
  { label: "301-330", min: 301, max: 330 },
  { label: "331-360", min: 331, max: 360 },
  { label: "361-390", min: 361, max: 390 },
  { label: "391-420", min: 391, max: 420 },
  { label: "421-450", min: 421, max: 450 },
  { label: "451-480", min: 451, max: 480 },
  { label: "481-510", min: 481, max: 510 },
  { label: "511-540", min: 511, max: 540 },
  { label: "541-570", min: 541, max: 570 },
  { label: "571-600", min: 571, max: 600 },
  { label: "601-630", min: 601, max: 630 },
  { label: "631-660", min: 631, max: 660 },
  { label: "661-690", min: 661, max: 690 },
  { label: "691-720", min: 691, max: 720 },
  { label: "721-750", min: 721, max: 750 },
  { label: "751-780", min: 751, max: 780 },
  { label: "781-810", min: 781, max: 810 },
  { label: "811-840", min: 811, max: 840 },
  { label: "841-870", min: 841, max: 870 },
  { label: "871-900", min: 871, max: 900 },
  { label: "901-930", min: 901, max: 930 },
  { label: "931-960", min: 931, max: 960 },
  { label: "961-990", min: 961, max: 990 },
  { label: "991 + ", min: 991, max: 99999 },
];

const CHART_HEIGHT = 420;
const RECORDS_PER_PAGE = 36;

/* ── Dropdown ─────────────────────────────────────────────────── */
const SlowTypeDropdown = ({ slowType, setSlowType, autoBorder }) => (
  <select
    className={`${autoBorder
      ? "border-2 border-blue-600"
      : "border-gray-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
      } p-1 w-36 h-6.5 text-gray-900 text-xs rounded-md`}
    value={slowType}
    onChange={(e) => setSlowType(e.target.value)}
  >
    <option value="AGING">Aging</option>
    <option value="HIGHEST_SALES">Highest to Lowest Sales</option>
  </select>
);

const ItemCategoryDropdown = ({ itemCategory, setItemCategory, autoBorder }) => (
  <select
    className={`${autoBorder
      ? "border-2 border-blue-600"
      : "border-gray-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
      } p-1 w-32 h-6.5 text-gray-900 text-xs rounded-md`}
    value={itemCategory}
    onChange={(e) => setItemCategory(e.target.value)}
  >
    <option value="ALL">All Items</option>
    <option value="LEGACY">Legacy Items</option>
    <option value="NEW">New Items</option>
  </select>
);

const formatLastSale = (value) =>
  value ? new Date(value).toLocaleDateString("en-GB") : "Never sold";

const ALL_PERIODS = "All";

const groupByAgingRange = (items) =>
  (Array.isArray(items) ? items : []).length
    ? AGING_RANGES.map((range) => ({
      ...range,
      items: items.filter((i) => Number(i.aging) >= range.min && Number(i.aging) <= range.max),
    })).filter((g) => g.items.length > 0)
    : [];

/* ── Aging color helper ───────────────────────────────────────── */
const agingBadgeStyle = (days) => {
  const d = Number(days);
  if (d <= 60) return { bg: "#e8f5e9", color: "#2e7d32" };
  if (d <= 120) return { bg: "#fff8e1", color: "#f57f17" };
  if (d <= 180) return { bg: "#fff3e0", color: "#e65100" };
  return { bg: "#fce4ec", color: "#b71c1c" };
};

//  Bucket Modal — styled like the second file's table modal

export const BucketModal = ({ open, onClose, selectedLabel, allItems, companyName }) => {
  const [periodLabel, setPeriodLabel] = useState(selectedLabel);
  const periods = useMemo(() => groupByAgingRange(allItems), [allItems]);
  const bucket = useMemo(
    () =>
      periodLabel === ALL_PERIODS
        ? { label: ALL_PERIODS, items: allItems || [] }
        : periods.find((p) => p.label === periodLabel),
    [periodLabel, periods, allItems],
  );
  const [itemNameSearch, setItemNameSearch] = useState("");
  const [itemGroupSearch, setItemGroupSearch] = useState("");
  const [docSearch, setDocSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [sortOrder, setSortOrder] = useState("asc"); // null | "asc" | "desc"

  /* reset page & search whenever another bar is clicked */
  useEffect(() => {
    setPeriodLabel(selectedLabel);
    setItemNameSearch("");
    setItemGroupSearch("");
    setDocSearch("");
    setCurrentPage(1);
    setSortOrder("asc");
  }, [selectedLabel]);

  const filtered = useMemo(() => {
    if (!bucket?.items) return [];

    let result = [...bucket.items];

    if (itemNameSearch.trim()) {
      const q = itemNameSearch.toLowerCase();
      result = result.filter((i) => i.itemName?.toLowerCase().includes(q));
    }

    if (itemGroupSearch.trim()) {
      const q = itemGroupSearch.toLowerCase();
      result = result.filter((i) => i.itemGroup?.toLowerCase().includes(q));
    }

    if (docSearch.trim()) {
      const q = docSearch.toLowerCase();
      result = result.filter((i) =>
        String(i.docId || "")
          .toLowerCase()
          .includes(q),
      );
    }

    if (sortOrder === "asc") {
      result = result.sort((a, b) => a.aging - b.aging);
    } else if (sortOrder === "desc") {
      result = result.sort((a, b) => b.aging - a.aging);
    }

    return result;
  }, [bucket, itemNameSearch, itemGroupSearch, docSearch, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / RECORDS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const currentRecords = filtered.slice(
    (safePage - 1) * RECORDS_PER_PAGE,
    safePage * RECORDS_PER_PAGE,
  );

  if (!open || !bucket) return null;

  const handleSort = (order) => {
    setSortOrder((prev) => (prev === order ? null : order));
    setCurrentPage(1);
  };
  // ── inside BucketModal, add this function ──
  const downloadExcel = async () => {
    if (!filtered.length) {
      alert("No data");
      return;
    }

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Aging Bucket Report");

    worksheet.columns = [
      { header: "S.No", key: "sno", width: 8 },
      { header: "Item Group", key: "itemGroup", width: 60 },
      { header: "Item Name", key: "itemName", width: 60 },
      { header: "Item Code", key: "docNo", width: 30 },
      { header: "Stock Qty", key: "stockQty", width: 14 },
      { header: "Last Sale Date", key: "lastSale", width: 18 },
      { header: "Days Not Selling", key: "aging", width: 18 },
    ];

    /* ================= TITLE ================= */
    worksheet.insertRow(1, [
      `Slow Movement Sales Report    (${bucket.label} Days)`,
    ]);
    worksheet.mergeCells("A1:G1");
    const titleCell = worksheet.getCell("A1");
    titleCell.font = { bold: true, size: 14 };
    titleCell.alignment = { horizontal: "center", vertical: "middle" };
    worksheet.getRow(1).height = 30;

    /* ================= INSIGHTS ROW ================= */
    addInsightsRowTurnOver({
      worksheet,
      startRow: 2,
      totalColumns: 7,
      localCompany: companyName,
      disableFinYear: true,
      disableWeek: true,
    });

    /* ================= HEADER ROW ================= */
    const headerRow = worksheet.getRow(3);
    headerRow.height = 26;
    headerRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.alignment = { horizontal: "center", vertical: "middle" };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFD9D9D9" },
      };
      cell.border = {
        top: { style: "thin" },
        bottom: { style: "thin" },
        left: { style: "thin" },
        right: { style: "thin" },
      };
    });

    /* ================= DATA ROWS ================= */
    filtered.forEach((item, idx) => {
      const row = worksheet.addRow({
        sno: idx + 1,
        itemGroup: item.itemGroup,
        itemName: item.itemName,
        docNo: item.docId,
        stockQty: Number(item.stockQty),
        lastSale: formatLastSale(item.lastSaleDate),
        aging: Number(item.aging),
      });

      row.height = 22;

      row.getCell("sno").alignment = {
        horizontal: "center",
        vertical: "middle",
      };
      row.getCell("itemGroup").alignment = {
        horizontal: "left",
        vertical: "middle",
        indent: 1,
      };
      row.getCell("itemName").alignment = {
        horizontal: "left",
        vertical: "middle",
        indent: 1,
      };
      row.getCell("docNo").alignment = {
        horizontal: "left",
        vertical: "middle",
        indent: 1,
      };
      row.getCell("lastSale").alignment = {
        horizontal: "center",
        vertical: "middle",
      };
      row.getCell("aging").alignment = {
        horizontal: "center",
        vertical: "middle",
      };

      // ✅ text color only, no background
      const d = Number(item.aging);
      let agingColor = "FFB71C1C";
      if (d <= 60) agingColor = "FF2E7D32";
      else if (d <= 120) agingColor = "FFF57F17";
      else if (d <= 180) agingColor = "FFE65100";

      row.getCell("aging").font = { bold: true, color: { argb: agingColor } };

      row.eachCell((cell) => {
        cell.border = {
          top: { style: "thin", color: { argb: "FFE0E0E0" } },
          bottom: { style: "thin", color: { argb: "FFE0E0E0" } },
          left: { style: "thin", color: { argb: "FFE0E0E0" } },
          right: { style: "thin", color: { argb: "FFE0E0E0" } },
        };
      });
    });

    /* ================= TOTAL ROW ================= */
    const totalRow = worksheet.addRow({
      sno: "",
      itemGroup: "",
      itemName: "Total",
      docNo: "",
      aging: "",
    });
    totalRow.height = 24;
    totalRow.getCell("itemName").value = `Total Items: ${filtered.length}`;
    totalRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.alignment = { horizontal: "center", vertical: "middle" };
      cell.border = { top: { style: "thin" } };
    });

    /* ================= FREEZE ================= */
    worksheet.views = [{ state: "frozen", ySplit: 3 }];

    const buffer = await workbook.xlsx.writeBuffer();
    saveAs(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      `Slow Movement Sales Report ${bucket.label} Days.xlsx`,
    );
  };
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-[9999] flex justify-center items-center">
      <div className="bg-white w-[1370px] h-[634px] p-4 rounded-xl relative flex flex-col">
        {/* ── HEADER ── */}
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <h2 className="font-bold uppercase text-sm">
              Slow Movement Sales {"    "} ({bucket.label} Days) —{" "}
              <span className="text-blue-600"> {companyName} </span>
            </h2>
          </div>
          <div className="flex gap-2 items-center">
            <button
              className="text-red-600 hover:text-red-800"
              onClick={onClose}
            >
              <FaTimes size={16} />
            </button>
          </div>
        </div>

        <p className="text-xs font-semibold  text-gray-600 mb-1">
          Total Items :{" "}
          <span className="text-xs font-semibold  px-2  rounded-full">
            {bucket.items.length}
          </span>
        </p>

        {/* ── SEARCH + SORT ── */}
        <div className="flex items-center gap-3 mt-1 mb-2">
          <label className="flex items-center gap-1 text-[11px] text-gray-600 font-medium uppercase">
            Period:
            <select
              value={periodLabel}
              onChange={(e) => {
                setPeriodLabel(e.target.value);
                setCurrentPage(1);
              }}
              className="h-6 px-1 text-[11px] text-gray-900 border-2 border-blue-600 rounded-md bg-white"
            >
              <option value={ALL_PERIODS}>All ({(allItems || []).length})</option>
              {periods.map((p) => (
                <option key={p.label} value={p.label}>
                  {p.label} days ({p.items.length})
                </option>
              ))}
            </select>
          </label>
          <div className="relative">
            <input
              type="text"
              placeholder="Item Group..."
              value={itemGroupSearch}
              onChange={(e) => {
                setItemGroupSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="h-6 p-1 pl-7 text-gray-900 text-[11px] border border-gray-300 rounded-lg
                         focus:ring-2 focus:ring-blue-500 focus:outline-none shadow-sm w-52"
            />
            <FaSearch className="absolute left-2 top-1.5 text-gray-400 text-[11px]" />
          </div>
          <div className="relative">
            <input
              type="text"
              placeholder="Item name..."
              value={itemNameSearch}
              onChange={(e) => {
                setItemNameSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="h-6 p-1 pl-7 text-gray-900 text-[11px] border border-gray-300 rounded-lg
                         focus:ring-2 focus:ring-blue-500 focus:outline-none shadow-sm w-52"
            />
            <FaSearch className="absolute left-2 top-1.5 text-gray-400 text-[11px]" />
          </div>
          <div className="relative">
            <input
              type="text"
              placeholder="Item code..."
              value={docSearch}
              onChange={(e) => {
                setDocSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="h-6 p-1 pl-7 text-gray-900 text-[11px] border border-gray-300 rounded-lg
                         focus:ring-2 focus:ring-blue-500 focus:outline-none shadow-sm w-52"
            />
            <FaSearch className="absolute left-2 top-1.5 text-gray-400 text-[11px]" />
          </div>

          {/* ── SORT BUTTONS ── */}
          <div className="flex items-center gap-1">
            <span className="text-[11px] text-gray-600 font-medium uppercase tracking-wide">
              Days not selling:
            </span>
            <button
              onClick={() => handleSort("asc")}
              title="Sort Ascending (Lowest aging first)"
              className={`flex items-center gap-1 h-6 px-2 text-[10px] font-semibold rounded-md border transition-all
                ${sortOrder === "asc"
                  ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                  : "bg-white text-gray-500 border-gray-300 hover:border-blue-400 hover:text-blue-600"
                }`}
            >
              <FaSortAmountUp size={9} />
              ASC
            </button>
            <button
              onClick={() => handleSort("desc")}
              title="Sort Descending (Highest aging first)"
              className={`flex items-center gap-1 h-6 px-2 text-[10px] font-semibold rounded-md border transition-all
                ${sortOrder === "desc"
                  ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                  : "bg-white text-gray-500 border-gray-300 hover:border-blue-400 hover:text-blue-600"
                }`}
            >
              <FaSortAmountDown size={9} />
              DESC
            </button>
          </div>

          <button
            onClick={downloadExcel}
            className="ml-auto p-0 rounded-full shadow-md hover:brightness-110 transition-all duration-300"
            title="Download Excel"
          >
            <img
              src="https://cdn-icons-png.flaticon.com/512/732/732220.png"
              alt="Download Excel"
              className="w-7 h-7 rounded-lg"
            />
          </button>
        </div>

        {/* ── TABLE ── */}
        <div className="flex-1 overflow-hidden">
          <div
            className="overflow-x-auto overflow-y-auto h-full border border-gray-300"
            style={{ border: "1px solid gray", borderRadius: "16px" }}
          >
            <table className="w-full border-collapse text-[11px] table-fixed">
              <thead className="bg-gray-100 text-gray-800 sticky top-0 z-10 tracking-wider">
                <tr>
                  <th className="border p-1 py-1 text-center w-8">S.No</th>
                  <th className="border p-1 text-center w-80">Item Group</th>
                  <th className="border p-1 text-center w-80">Item Name</th>
                  <th className="border p-1 text-center w-40">Item Code</th>
                  <th className="border p-1 text-center w-24">Stock Qty</th>
                  <th className="border p-1 text-center w-28">Last Sale Date</th>
                  <th className="border p-1 text-center w-32">
                    <span className="inline-flex items-center justify-center gap-1">
                      Days Not Selling
                      {/* ✅ reserve space always — just change visibility */}
                      <span
                        style={{
                          width: 12,
                          display: "inline-flex",
                          alignItems: "center",
                        }}
                      >
                        {sortOrder === "asc" && (
                          <FaSortAmountUp className="text-blue-500" size={9} />
                        )}
                        {sortOrder === "desc" && (
                          <FaSortAmountDown
                            className="text-blue-500"
                            size={9}
                          />
                        )}
                      </span>
                    </span>
                  </th>
                  <th className="border p-1 text-center w-auto"></th>
                </tr>
              </thead>
              <tbody>
                {currentRecords.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="text-center py-6 text-gray-400 text-xs"
                    >
                      No items found
                    </td>
                  </tr>
                ) : (
                  currentRecords.map((item, idx) => {
                    const { bg, color } = agingBadgeStyle(item.aging);
                    const serialNo =
                      (safePage - 1) * RECORDS_PER_PAGE + idx + 1;
                    return (
                      <tr
                        key={idx}
                        className="text-gray-800 text-[11px] bg-white even:bg-gray-50  transition-colors"
                      >
                        <td className="border p-1 text-center text-gray-800">
                          {serialNo}
                        </td>
                        <td className="border p-1 pl-2 text-left ">
                          {item.itemGroup}
                        </td>
                        <td className="border p-1 pl-2 text-left ">
                          {item.itemName}
                        </td>
                        <td className="border p-1 pl-2 text-left ">
                          {item.docId}
                        </td>
                        <td className="border p-1 pr-2 text-right">
                          {Number(item.stockQty).toLocaleString("en-IN")}
                        </td>
                        <td className={`border p-1 text-center ${item.lastSaleDate ? "" : "text-red-600 font-semibold"}`}>
                          {formatLastSale(item.lastSaleDate)}
                        </td>
                        <td className="border p-1 text-right pr-1">
                          <span
                            style={{ color }}
                            className="text-[11px] font-bold px-2 py-0.5 "
                          >
                            {item.aging}
                          </span>
                        </td>
                        <td className="border p-1 text-center text-gray-400"></td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── PAGINATION ── */}
        <div className="flex justify-between items-center mt-2 text-[11px]">
          <span className="text-gray-400 text-xs">
            Showing {currentRecords.length} of {filtered.length} item
            {filtered.length !== 1 ? "s" : ""}
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage(1)}
              disabled={safePage === 1}
              className={`p-1.5 rounded-md ${safePage === 1 ? "text-gray-300 cursor-not-allowed" : "text-blue-600 hover:bg-gray-100"}`}
            >
              <FaStepBackward size={13} />
            </button>
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={safePage === 1}
              className={`p-1.5 rounded-md ${safePage === 1 ? "text-gray-300 cursor-not-allowed" : "text-blue-600 hover:bg-gray-100"}`}
            >
              <FaChevronLeft size={13} />
            </button>
            <span className="text-xs font-semibold px-2">
              Page {safePage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={safePage === totalPages}
              className={`p-1.5 rounded-md ${safePage === totalPages ? "text-gray-300 cursor-not-allowed" : "text-blue-600 hover:bg-gray-100"}`}
            >
              <FaChevronRight size={13} />
            </button>
            <button
              onClick={() => setCurrentPage(totalPages)}
              disabled={safePage === totalPages}
              className={`p-1.5 rounded-md ${safePage === totalPages ? "text-gray-300 cursor-not-allowed" : "text-blue-600 hover:bg-gray-100"}`}
            >
              <FaStepForward size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};



const AgingChart = ({ response, onBarClick }) => {
  // ── existing grouped / chart logic ──────────────────────────
  const grouped = useMemo(() => {
    return groupByAgingRange(response?.data).map((g) => ({
      ...g,
      agingSum: g.items.reduce((sum, i) => sum + Number(i.aging), 0),
    }));
  }, [response]);

  const categories = useMemo(() => grouped.map((g) => g.label), [grouped]);

  const { barData, lineData, maxBar } = useMemo(() => {

    const barData = grouped.map((g) => g.items.length);
    const rawLineData = grouped.map((g) => g.agingSum);
    const maxBar = Math.max(...barData, 1);
    const maxLine = Math.max(...rawLineData, 1);
    const lineData = rawLineData.map((v) =>
      parseFloat(((v / maxLine) * maxBar).toFixed(2)),
    );

    return { barData, lineData, maxBar };
  }, [grouped]);

  const option = useMemo(
    () => ({
      backgroundColor: "#ffffff",
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter(params) {
          const idx = params[0]?.dataIndex;
          const g = grouped[idx];
          if (!g) return "";
          const lines = g.items
            .slice(0, 5)
            .map((i) => `• ${i.itemName} (${i.aging}d${i.lastSaleDate ? "" : ", never sold"})`)
            .join("<br/>");
          const more =
            g.items.length > 5
              ? `<br/><span style="color:#14c8d4;font-style:italic">+${g.items.length - 5} more — click to see all</span>`
              : "";
          return (
            `<b>${g.label} days not selling</b><br/>` +
            `Items: <b>${g.items.length}</b><br/>` +
            `${lines}${more}`
          );
        },
      },
      legend: {
        data: ["Item Count", "Aging Sum"],
        textStyle: { color: "#333" },
        top: 8,
      },
      xAxis: {
        name: "Days not selling",
        nameLocation: "middle",
        nameGap: 26,
        nameTextStyle: { color: "#333", fontSize: 11 },
        data: categories,
        axisLine: { lineStyle: { color: "#999" } },
        axisLabel: { color: "#333", fontSize: 11 },
      },
      yAxis: {
        name: "Items",
        nameTextStyle: { color: "#333", fontSize: 11 },
        splitLine: { show: false },
        axisLine: { lineStyle: { color: "#999" } },
        axisLabel: { color: "#333" },
      },
      series: [
        {
          name: "Item Count",
          type: "bar",
          barWidth: 10,
          itemStyle: {
            borderRadius: 5,
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "#14c8d4" },
              { offset: 1, color: "#43eec6" },
            ]),
          },
          cursor: "pointer",
          data: barData,
          z: 2,
        },
        {
          name: "Item Count",
          type: "bar",
          barGap: "-100%",
          barWidth: 10,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(20,200,212,0.5)" },
              { offset: 0.2, color: "rgba(20,200,212,0.2)" },
              { offset: 1, color: "rgba(20,200,212,0)" },
            ]),
          },
          z: -12,
          silent: true,
          tooltip: { show: false },
          data: barData.map(() => maxBar),
        },
        {
          name: "Item Count",
          type: "pictorialBar",
          symbol: "rect",
          itemStyle: { color: "#ffffff" },
          symbolRepeat: true,
          symbolSize: [12, 4],
          symbolMargin: 1,
          z: -10,
          silent: true,
          tooltip: { show: false },
          data: barData.map(() => maxBar),
        },
        {
          name: "Aging Sum",
          type: "line",
          smooth: true,
          showAllSymbol: true,
          symbol: "emptyCircle",
          symbolSize: 15,
          lineStyle: { color: "#f5a623", width: 2 },
          itemStyle: { color: "#f5a623" },
          cursor: "pointer", // <-- show pointer on dots
          data: lineData,
          z: 3,
        },
      ],
      grid: { top: 60, bottom: 48, left: 55, right: 30 },
    }),
    [categories, barData, lineData, grouped, maxBar],
  );

  // ── unified click handler ────────────────────────────────────
  // seriesIndex 0 = bar (Item Count)
  // seriesIndex 3 = line (Aging Sum yellow dots)
  const handleChartClick = (params) => {
    const CLICKABLE_SERIES = [0, 3]; // bar + yellow line dots
    if (!CLICKABLE_SERIES.includes(params.seriesIndex)) return;
    const g = grouped[params.dataIndex];
    if (g?.items.length) onBarClick(g);
  };

  return (
    <div style={{ position: "relative", width: "100%" }}>
      {/* ── CHART ── */}
      <div>
        <ReactECharts
          echarts={echarts}
          option={option}
          notMerge
          lazyUpdate
          style={{ width: "100%", height: CHART_HEIGHT }}
          onEvents={{
            click: handleChartClick,
          }}
        />
      </div>
    </div>
  );
};

/* ── Main component ───────────────────────────────────────────── */
const SlowMovement = ({
  yearFilter,
  selectedCompany,
}) => {
  const [selectedYear, setSelectedYear] = useState(yearFilter || "");
  const [slowType, setSlowType] = useState("AGING");
  const [itemCategory, setItemCategory] = useState("ALL");

  const [bucketModalOpen, setBucketModalOpen] = useState(false);
  const [bucketModalData, setBucketModalData] = useState(null);

  useEffect(() => setSelectedYear(yearFilter), [yearFilter]);

  const skipBase = !selectedYear

  const { data: agingResponse,
    isFetching: agingFetching,
    isLoading: agingLoading,
  } = useGetSlowMovingItemsQuery(
    { params: { selectedYear, selectedCompany, itemCategory } },
    { skip: skipBase || slowType !== "AGING" },
  );


  const {
    data: velocityResponse,
    isFetching: velFetching,
    isLoading: velLoading,
  } = useGetSlowMovingItemsByVelocityQuery(
    { params: { selectedYear, selectedCompany, itemCategory } },
    { skip: !selectedYear || slowType !== "HIGHEST_SALES" },
  );

  const isLoading =
    slowType === "AGING"
      ? agingLoading
      : velLoading;
  const isFetching =
    slowType === "AGING"
      ? agingFetching
      : velFetching;

  return (
    <>
      <Card
        sx={{
          backgroundColor: "#f5f5f5",
          mt: 1,
          ml: 1,
          border: "1px solid #e0e0e0",
        }}
      >
        <CardHeader
          title="Slow Movement Sales"
          titleTypographyProps={{
            sx: { fontSize: ".9rem", fontWeight: 600, color: "#333" },
          }}
          action={
            <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
              <ItemCategoryDropdown 
                itemCategory={itemCategory}
                setItemCategory={setItemCategory}
                autoBorder
              />
              <SlowTypeDropdown
                slowType={slowType}
                setSlowType={setSlowType}
                autoBorder
              />
            </Box>
          }
          sx={{
            p: 1,
            borderBottom: "1px solid #e0e0e0",
            "& .MuiCardHeader-action": {
              alignSelf: "center",
              marginTop: -1,
              marginRight: 5,
            },
          }}
        />

        <CardContent
          sx={{
            position: "relative",
            height: CHART_HEIGHT + 16, // ✅ fixed height — no more flicker
            width: "100%",
            boxSizing: "border-box",
            p: "8px !important",
            overflow: "hidden",
          }}
        >
          {(isLoading || isFetching) && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                zIndex: 10,
                backgroundColor: "rgba(255,255,255,0.7)",
                backdropFilter: "blur(2px)",
              }}
            >
              {/* <SpinLoader /> */}
            </div>
          )}

          {slowType === "AGING" && (
            <AgingChart
              response={agingResponse}
              onBarClick={(bucket) => {
                setBucketModalData(bucket);
                setBucketModalOpen(true);
              }}
            />
          )}

          {slowType === "HIGHEST_SALES" && (
            <TopSellingChart
              data={velocityResponse?.data}
              height={CHART_HEIGHT}
              isLoading={isLoading || isFetching}
              companyName={selectedCompany}
              year={selectedYear}
            />
          )}
        </CardContent>
      </Card>

      <BucketModal
        open={bucketModalOpen}
        onClose={() => {
          setBucketModalOpen(false);
          setBucketModalData(null);
        }}
        selectedLabel={bucketModalData?.label}
        allItems={agingResponse?.data}
        companyName={selectedCompany}
      />
    </>
  );
};

export default SlowMovement;
