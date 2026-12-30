import React, { useEffect, useMemo, useRef, useState } from "react";
import ReactECharts from "echarts-for-react";
import {
  FaTimes,
  FaSearch,
  FaStepBackward,
  FaStepForward,
  FaChevronLeft,
  FaChevronRight,
  FaSortAmountUp,
  FaSortAmountDown,
  FaFileExcel,
} from "react-icons/fa";

import { exportRowsToExcel } from "../../../../Utils/excelHelper";

const TOP_COUNT = 10;
const RECORDS_PER_PAGE = 36;

const formatQty = (qty) => Number(qty || 0).toLocaleString("en-IN");

/* ── Top 10 chart ─────────────────────────────────────────────── */
// `data` arrives sorted highest to lowest by quantity sold.
export const TopSellingChart = ({ data, height, isLoading, companyName, year }) => {
  const [selectedItemId, setSelectedItemId] = useState(null);

  const topItems = useMemo(
    () => (Array.isArray(data) ? data : []).filter((i) => i.qtySold > 0).slice(0, TOP_COUNT),
    [data],
  );

  const option = useMemo(
    () => ({
      backgroundColor: "#ffffff",
      title: {
        text: `Top ${TOP_COUNT} items by sales qty`,
        subtext: "Click an item to see all items",
        left: 8,
        top: 4,
        textStyle: { fontSize: 12, color: "#333" },
        subtextStyle: { fontSize: 11, color: "#777" },
      },
      tooltip: {
        trigger: "item",
        formatter: ({ dataIndex }) => {
          const item = topItems[dataIndex];
          return item ? `<b>${item.itemName}</b><br/>Sales Qty: <b>${formatQty(item.qtySold)}</b>` : "";
        },
      },
      grid: { top: 52, bottom: 24, left: 8, right: 70, containLabel: true },
      xAxis: {
        type: "value",
        axisLabel: { color: "#333", fontSize: 11 },
        splitLine: { lineStyle: { color: "#eee" } },
      },
      yAxis: {
        type: "category",
        inverse: true,
        triggerEvent: true,
        data: topItems.map((i) => i.itemName),
        axisTick: { show: false },
        axisLabel: { color: "#333", fontSize: 11, width: 260, overflow: "truncate" },
      },
      series: [
        {
          name: "Sales Qty",
          type: "bar",
          barMaxWidth: 20,
          barMinHeight: 4,
          cursor: "pointer",
          itemStyle: { color: "#1976d2", borderRadius: [0, 4, 4, 0] },
          label: {
            show: true,
            position: "right",
            color: "#333",
            fontSize: 11,
            formatter: ({ value }) => formatQty(value),
          },
          data: topItems.map((i) => i.qtySold),
        },
      ],
    }),
    [topItems],
  );

  if (!topItems.length) {
    return (
      <div className="flex items-center justify-center text-sm text-gray-400" style={{ height }}>
        {isLoading ? "Loading..." : "No sales found for the selected year."}
      </div>
    );
  }

  const handleClick = (params) => {
    // Item names are clickable too, because the smaller bars are hard to hit.
    const item =
      params.componentType === "yAxis"
        ? topItems.find((i) => i.itemName === params.value)
        : topItems[params.dataIndex];
    if (item) setSelectedItemId(item.itemId);
  };

  return (
    <>
      <ReactECharts
        option={option}
        notMerge
        lazyUpdate
        style={{ width: "100%", height }}
        onEvents={{ click: handleClick }}
      />
      {selectedItemId !== null && (
        <ItemSalesModal
          items={data}
          selectedItemId={selectedItemId}
          companyName={companyName}
          year={year}
          onClose={() => setSelectedItemId(null)}
        />
      )}
    </>
  );
};

/* ── All items with sales qty ─────────────────────────────────── */
export const ItemSalesModal = ({ items, selectedItemId, companyName, year, onClose }) => {
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState("desc");
  // Open on the page that holds the clicked item.
  const [currentPage, setCurrentPage] = useState(
    () => Math.floor(Math.max(0, items.findIndex((i) => i.itemId === selectedItemId)) / RECORDS_PER_PAGE) + 1,
  );
  const selectedRowRef = useRef(null);

  useEffect(() => {
    selectedRowRef.current?.scrollIntoView?.({ block: "center" });
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matches = q
      ? items.filter(
        (i) => i.itemName.toLowerCase().includes(q) || String(i.docId).toLowerCase().includes(q),
      )
      : [...items];
    return matches.sort((a, b) =>
      sortOrder === "asc" ? a.qtySold - b.qtySold : b.qtySold - a.qtySold,
    );
  }, [items, search, sortOrder]);

  const totalQty = useMemo(() => filtered.reduce((sum, i) => sum + i.qtySold, 0), [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / RECORDS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * RECORDS_PER_PAGE;
  const currentRecords = filtered.slice(pageStart, pageStart + RECORDS_PER_PAGE);

  const handleSort = (order) => {
    setSortOrder(order);
    setCurrentPage(1);
  };

  const downloadExcel = () =>
    exportRowsToExcel(
      filtered.map((item, index) => ({
        "S.No": index + 1,
        "Item Group": item.itemGroup,
        "Item Name": item.itemName,
        "Item Code": item.docId,
        "Sales Qty": item.qtySold,
      })),
      "Item_Sales_Qty",
    );

  const sortButtonClass = (order) =>
    `flex items-center gap-1 h-6 px-2 text-[10px] font-semibold rounded-md border transition-all ${sortOrder === order
      ? "bg-blue-600 text-white border-blue-600 shadow-sm"
      : "bg-white text-gray-500 border-gray-300 hover:border-blue-400 hover:text-blue-600"
    }`;
  const pageButtonClass = (disabled) =>
    `p-1.5 rounded-md ${disabled ? "text-gray-300 cursor-not-allowed" : "text-blue-600 hover:bg-gray-100"}`;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-[9999] flex justify-center items-center">
      <div className="bg-white w-[1100px] max-w-[95vw] h-[634px] max-h-[95vh] p-4 rounded-xl flex flex-col">
        <div className="flex justify-between items-center">
          <h2 className="font-bold uppercase text-sm">
            Item Sales Qty {year ? `(${year})` : ""} — <span className="text-blue-600">{companyName}</span>
          </h2>
          <button className="text-red-600 hover:text-red-800" onClick={onClose} title="Close">
            <FaTimes size={16} />
          </button>
        </div>

        <p className="text-xs font-semibold text-gray-600 mt-1">
          Total Items : {formatQty(filtered.length)} &nbsp;|&nbsp; Total Sales Qty : {formatQty(totalQty)}
        </p>

        <div className="flex items-center gap-3 my-2">
          <div className="relative">
            <input
              type="text"
              placeholder="Item name or code..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="h-6 p-1 pl-7 text-gray-900 text-[11px] border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none shadow-sm w-60"
            />
            <FaSearch className="absolute left-2 top-1.5 text-gray-400 text-[11px]" />
          </div>
          <div className="flex items-center gap-1">
            <span className="text-[11px] text-gray-600 font-medium uppercase">Sales Qty:</span>
            <button onClick={() => handleSort("desc")} title="Highest sales first" className={sortButtonClass("desc")}>
              <FaSortAmountDown size={9} /> DESC
            </button>
            <button onClick={() => handleSort("asc")} title="Lowest sales first" className={sortButtonClass("asc")}>
              <FaSortAmountUp size={9} /> ASC
            </button>
          </div>
          <button
            onClick={downloadExcel}
            disabled={!filtered.length}
            className="ml-auto px-2 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700 flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FaFileExcel /> Export
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-auto border border-gray-400 rounded-lg">
          <table className="w-full border-collapse text-[11px]">
            <thead className="bg-gray-100 text-gray-800 sticky top-0 z-10">
              <tr>
                <th className="border p-1 w-12">S.No</th>
                <th className="border p-1">Item Group</th>
                <th className="border p-1">Item Name</th>
                <th className="border p-1 w-40">Item Code</th>
                <th className="border p-1 w-28">Sales Qty</th>
              </tr>
            </thead>
            <tbody>
              {currentRecords.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-6 text-gray-400">No items found</td>
                </tr>
              ) : (
                currentRecords.map((item, idx) => {
                  const isSelected = item.itemId === selectedItemId;
                  return (
                    <tr
                      key={item.itemId}
                      ref={isSelected ? selectedRowRef : null}
                      className={isSelected ? "bg-yellow-100 font-bold text-gray-900" : "bg-white even:bg-gray-50 text-gray-800"}
                    >
                      <td className="border p-1 text-center">{pageStart + idx + 1}</td>
                      <td className="border p-1 pl-2">{item.itemGroup}</td>
                      <td className="border p-1 pl-2">{item.itemName}</td>
                      <td className="border p-1 pl-2">{item.docId}</td>
                      <td className="border p-1 pr-2 text-right">{formatQty(item.qtySold)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex justify-between items-center mt-2">
          <span className="text-gray-500 text-xs">
            Showing {filtered.length ? pageStart + 1 : 0} to {pageStart + currentRecords.length} of {filtered.length} items
          </span>
          <div className="flex items-center gap-1">
            <button title="First Page" onClick={() => setCurrentPage(1)} disabled={safePage === 1} className={pageButtonClass(safePage === 1)}>
              <FaStepBackward size={13} />
            </button>
            <button title="Previous Page" onClick={() => setCurrentPage(safePage - 1)} disabled={safePage === 1} className={pageButtonClass(safePage === 1)}>
              <FaChevronLeft size={13} />
            </button>
            <span className="text-xs font-semibold px-2">Page {safePage} of {totalPages}</span>
            <button title="Next Page" onClick={() => setCurrentPage(safePage + 1)} disabled={safePage === totalPages} className={pageButtonClass(safePage === totalPages)}>
              <FaChevronRight size={13} />
            </button>
            <button title="Last Page" onClick={() => setCurrentPage(totalPages)} disabled={safePage === totalPages} className={pageButtonClass(safePage === totalPages)}>
              <FaStepForward size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
