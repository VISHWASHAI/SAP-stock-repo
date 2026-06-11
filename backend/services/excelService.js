const ExcelJS = require('exceljs');
const path = require('path');
const fs = require('fs');

// SAP column names we care about (case-insensitive, trimmed)
const SAP_COLUMNS = {
  material: 'Material',
  'storage bin': 'Storage Bin',
  'total stock': 'Total Stock',
};

// Output header row 2 labels
const OUTPUT_HEADERS = [
  'Material',        // A - from SAP
  'Storage Bin',     // B - from SAP
  'System Stock',    // C - renamed from Total Stock
  'Reel ID',         // D
  'Modi QR Code',    // E
  'Supplier/MFR',    // F
  'LOT',             // G
  'DC',              // H
  'SPQ',             // I
  'No of Reel/pack', // J
  'Total Qty',       // K
  'Remarks',         // L
  'Add-Option',      // M
];

// Color constants (ARGB format - ExcelJS uses ARGB not RGB)
const COLOR_GREEN  = 'FF92D050'; // SAP Data header
const COLOR_ORANGE = 'FFF4B942'; // Manual Collection header
const COLOR_YELLOW = 'FFFFFF00'; // Column header row
const COLOR_WHITE  = 'FFFFFFFF';

function solidFill(cell, argb) {
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb },
  };
}

function applyBorder(cell) {
  const thin = { style: 'thin', color: { argb: 'FF000000' } };
  cell.border = { top: thin, left: thin, bottom: thin, right: thin };
}

// Pulls the plain value out of a cell - handles formulas, rich text and errors
function getCellValue(cell) {
  const v = cell.value;
  if (v === null || v === undefined) return '';

  if (typeof v === 'object') {
    if ('result' in v) return v.result ?? ''; // formula / sharedFormula
    if ('richText' in v) return v.richText.map((r) => r.text).join('');
    if ('error' in v) return ''; // #DIV/0! etc.
    if (v instanceof Date) return v;
  }

  return v;
}

async function processExcel(inputPath) {
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Input file not found: ${inputPath}`);
  }

  // Read input workbook
  const inputWb = new ExcelJS.Workbook();
  await inputWb.xlsx.readFile(inputPath);

  const inputSheet = inputWb.worksheets[0];
  if (!inputSheet) throw new Error('No worksheet found in uploaded file.');

  // Find header row (first row) and locate required columns
  const headerRow = inputSheet.getRow(1);
  const colIndexMap = {}; // { 'material': colNumber, 'storage bin': colNumber, 'total stock': colNumber }

  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    // Use getCellValue so header cells with rich-text are also read correctly
    const cellValue = String(getCellValue(cell)).trim().toLowerCase();
    if (cellValue in SAP_COLUMNS) {
      colIndexMap[cellValue] = colNumber;
    }
  });

  const missingCols = Object.keys(SAP_COLUMNS).filter((k) => !(k in colIndexMap));
  if (missingCols.length > 0) {
    throw new Error(
      `Missing required columns in uploaded file: ${missingCols
        .map((k) => SAP_COLUMNS[k])
        .join(', ')}`
    );
  }

  // SAP exports one row per stock category (unrestricted, QI, blocked, etc.) for the
  // same Material + Storage Bin, often with 0 stock. Group by (Material, Storage Bin)
  // and sum Total Stock so each location appears once with its real total.
  // Rows where the summed stock is 0 or negative are dropped from the output.
  const stockMap = new Map(); // key: "Material|||Storage Bin" -> { material, storageBin, totalStock }

  inputSheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return; // skip header

    const material   = String(getCellValue(row.getCell(colIndexMap['material']))   ?? '').trim();
    const storageBin = String(getCellValue(row.getCell(colIndexMap['storage bin'])) ?? '').trim();
    const rawStock   = getCellValue(row.getCell(colIndexMap['total stock']));

    // Skip rows with no material or bin info
    if (!material && !storageBin) return;

    // Parse stock as a number (handle strings like "175.000", blanks, etc.)
    const stockNum = parseFloat(String(rawStock).replace(/,/g, '')) || 0;

    const key = `${material}|||${storageBin}`;
    if (stockMap.has(key)) {
      stockMap.get(key).totalStock += stockNum;
    } else {
      stockMap.set(key, { material, storageBin, totalStock: stockNum });
    }
  });

  // Build final rows — only where aggregated stock > 0
  const dataRows = [];
  for (const { material, storageBin, totalStock } of stockMap.values()) {
    if (totalStock > 0) {
      dataRows.push([material, storageBin, totalStock]);
    }
  }

  // Build output workbook
  const outputWb = new ExcelJS.Workbook();
  const ws = outputWb.addWorksheet('Stock Data');

  // Set column widths
  const colWidths = [18, 16, 14, 14, 16, 14, 10, 10, 10, 16, 12, 14, 12];
  colWidths.forEach((width, i) => {
    ws.getColumn(i + 1).width = width;
  });

  // Row 1: Merged group headers
  ws.mergeCells('A1:C1');
  ws.mergeCells('D1:M1');

  const sapHeaderCell    = ws.getCell('A1');
  const manualHeaderCell = ws.getCell('D1');

  sapHeaderCell.value    = 'SAP Data';
  manualHeaderCell.value = 'Manual Collection & Entry Field';

  [sapHeaderCell, manualHeaderCell].forEach((cell, i) => {
    cell.font      = { bold: true, size: 12, color: { argb: 'FF000000' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    solidFill(cell, i === 0 ? COLOR_GREEN : COLOR_ORANGE);
    applyBorder(cell);
  });

  ws.getRow(1).height = 22;

  // Row 2: Column headers
  const headerRow2 = ws.getRow(2);
  headerRow2.height = 20;

  OUTPUT_HEADERS.forEach((header, i) => {
    const cell = headerRow2.getCell(i + 1);
    cell.value     = header;
    cell.font      = { bold: true, size: 11 };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    solidFill(cell, COLOR_YELLOW);
    applyBorder(cell);
  });

  // Row 3+: Data rows
  dataRows.forEach((rowData, idx) => {
    const rowNum = idx + 3;
    const row = ws.getRow(rowNum);
    row.height = 18;

    OUTPUT_HEADERS.forEach((_, colIdx) => {
      const cell = row.getCell(colIdx + 1);
      // Fill SAP columns (A, B, C) with data; D–M stay empty
      if (colIdx < 3) {
        cell.value = rowData[colIdx];
      }
      cell.alignment = { vertical: 'middle', wrapText: false };
      applyBorder(cell);
    });
  });

  // Freeze panes at row 3 (after the two header rows)
  ws.views = [{ state: 'frozen', ySplit: 2 }];

  // Save output file
  const outputsDir = path.join(__dirname, '../outputs');
  if (!fs.existsSync(outputsDir)) fs.mkdirSync(outputsDir, { recursive: true });

  const timestamp      = Date.now();
  const outputFilename = `processed_${timestamp}.xlsx`;
  const outputPath     = path.join(outputsDir, outputFilename);

  await outputWb.xlsx.writeFile(outputPath);

  return outputFilename;
}

module.exports = { processExcel };
