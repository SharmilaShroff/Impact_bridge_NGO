import * as XLSX from 'xlsx';

/**
 * Parse an Excel file and return headers + rows.
 */
export function parseExcelFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        if (jsonData.length === 0) {
          reject(new Error('Empty spreadsheet'));
          return;
        }

        const headers = jsonData[0].map((h) => String(h).trim());
        const rows = jsonData.slice(1).filter((row) => row.some((cell) => cell !== undefined && cell !== ''));

        const records = rows.map((row) => {
          const record = {};
          headers.forEach((header, i) => {
            record[header] = row[i] !== undefined ? row[i] : '';
          });
          return record;
        });

        resolve({ headers, rows: records, rawRows: rows, sheetName });
      } catch (err) {
        reject(new Error('Failed to parse Excel file: ' + err.message));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Convert resource records to Excel download.
 */
export function exportToExcel(data, filename = 'resources.xlsx') {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Resources');
  XLSX.writeFile(wb, filename);
}
