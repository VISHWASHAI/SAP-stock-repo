import ExcelJS from 'exceljs';

// Constants

const SAP_COLUMNS = {
  material: 'Material',
  'storage bin': 'Storage Bin',
  'total stock': 'Total Stock',
};

const OUTPUT_HEADERS = [
  'Material',         // A
  'Storage Bin',      // B
  'System Stock',     // C  (renamed from Total Stock)
  'Reel ID',          // D
  'Modi QR Code',     // E
  'Supplier/MFR',     // F
  'LOT',              // G
  'DC',               // H
  'SPQ',              // I
  'No of Reel/pack',  // J
  'Total Qty',        // K
  'Remarks',          // L
  'Add-Option',       // M
];

const COLOR_GREEN  = 'FF92D050';
const COLOR_ORANGE = 'FFF4B942';
const COLOR_YELLOW = 'FFFFFF00';

// Helpers

// Pulls a plain scalar value out of an ExcelJS cell (formulas, rich text, errors, dates)
function getCellValue(cell) {
  const v = cell.value;
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    if ('result' in v)   return v.result ?? '';        // formula / shared formula
    if ('richText' in v) return v.richText.map(r => r.text).join('');
    if ('error' in v)    return '';                    // #DIV/0! etc.
    if (v instanceof Date) return v;
  }
  return v;
}

function solidFill(cell, argb) {
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb } };
}

function applyBorder(cell) {
  const thin = { style: 'thin', color: { argb: 'FF000000' } };
  cell.border = { top: thin, left: thin, bottom: thin, right: thin };
}

// Main export

// Processes a SAP .xlsx File entirely in the browser and returns the formatted output as a Blob
export async function processExcelClientSide(file, onStatus = () => {}) {
  onStatus('Reading file…');

  const arrayBuffer = await file.arrayBuffer();

  // Parse input workbook
  onStatus('Parsing SAP data…');
  const inputWb = new ExcelJS.Workbook();
  await inputWb.xlsx.load(arrayBuffer);

  const inputSheet = inputWb.worksheets[0];
  if (!inputSheet) throw new Error('No worksheet found in the uploaded file.');

  // Locate required column indices from header row
  const colIndexMap = {};
  const headerRow = inputSheet.getRow(1);
  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const key = String(getCellValue(cell)).trim().toLowerCase();
    if (key in SAP_COLUMNS) colIndexMap[key] = colNumber;
  });

  const missingCols = Object.keys(SAP_COLUMNS).filter(k => !(k in colIndexMap));
  if (missingCols.length > 0) {
    throw new Error(
      `Missing required columns: ${missingCols.map(k => SAP_COLUMNS[k]).join(', ')}`
    );
  }

  // Aggregate by Material + Storage Bin
  onStatus('Aggregating stock data…');
  const stockMap = new Map();

  inputSheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;

    const material   = String(getCellValue(row.getCell(colIndexMap['material']))    ?? '').trim();
    const storageBin = String(getCellValue(row.getCell(colIndexMap['storage bin'])) ?? '').trim();
    const rawStock   = getCellValue(row.getCell(colIndexMap['total stock']));

    if (!material && !storageBin) return;

    const stockNum = parseFloat(String(rawStock).replace(/,/g, '')) || 0;
    const key = `${material}|||${storageBin}`;

    if (stockMap.has(key)) {
      stockMap.get(key).totalStock += stockNum;
    } else {
      stockMap.set(key, { material, storageBin, totalStock: stockNum });
    }
  });

  // Only include rows with stock > 0
  const dataRows = [];
  for (const { material, storageBin, totalStock } of stockMap.values()) {
    if (totalStock > 0) dataRows.push([material, storageBin, totalStock]);
  }

  if (dataRows.length === 0) {
    throw new Error('No rows with stock > 0 found. Please check your SAP file.');
  }

  // Build output workbook
  onStatus('Building formatted output…');
  const outputWb = new ExcelJS.Workbook();
  const ws = outputWb.addWorksheet('Stock Data');

  // Column widths
  const colWidths = [18, 16, 14, 14, 16, 14, 10, 10, 10, 16, 12, 14, 12];
  colWidths.forEach((width, i) => { ws.getColumn(i + 1).width = width; });

  // Row 1: Merged group headers
  ws.mergeCells('A1:C1');
  ws.mergeCells('D1:M1');

  const sapCell    = ws.getCell('A1');
  const manualCell = ws.getCell('D1');

  sapCell.value    = 'SAP Data';
  manualCell.value = 'Manual Collection & Entry Field';

  [sapCell, manualCell].forEach((cell, i) => {
    cell.font      = { bold: true, size: 12, color: { argb: 'FF000000' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    solidFill(cell, i === 0 ? COLOR_GREEN : COLOR_ORANGE);
    applyBorder(cell);
  });
  ws.getRow(1).height = 22;

  // Row 2: Column headers
  const hRow = ws.getRow(2);
  hRow.height = 20;
  OUTPUT_HEADERS.forEach((header, i) => {
    const cell = hRow.getCell(i + 1);
    cell.value     = header;
    cell.font      = { bold: true, size: 11 };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    solidFill(cell, COLOR_YELLOW);
    applyBorder(cell);
  });

  // Row 3+: Data
  dataRows.forEach((rowData, idx) => {
    const row = ws.getRow(idx + 3);
    row.height = 18;
    OUTPUT_HEADERS.forEach((_, colIdx) => {
      const cell = row.getCell(colIdx + 1);
      if (colIdx < 3) cell.value = rowData[colIdx];
      cell.alignment = { vertical: 'middle' };
      applyBorder(cell);
    });
  });

  // Freeze top 2 rows
  ws.views = [{ state: 'frozen', ySplit: 2 }];

  // Export as Blob
  onStatus('Generating download file…');
  const buffer = await outputWb.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
