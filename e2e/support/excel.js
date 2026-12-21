// Archivos Excel ficticios generados en cada corrida (no se versionan binarios).
import ExcelJS from 'exceljs';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export async function xlsx(nombre, filas, hoja = 'Datos') {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(hoja);
  filas.forEach((f) => ws.addRow(f));
  return { name: nombre, mimeType: XLSX, buffer: Buffer.from(await wb.xlsx.writeBuffer()) };
}

// Clientes: A es el origen y B el destino.
export const CLIENTES_A = [
  ['id', 'nombre', 'ciudad', 'saldo'],
  [1, 'Ana Ruiz', 'Bogotá', 100],
  [2, 'Luis Mora', 'Cali', 200],
  [2, 'Luis Mora', 'Cali', 200],
  [3, 'Eva Díaz', 'Medellín', 300],
  [4, 'Juan Paz', 'Pasto', 400],
  ['', 'Sin clave', 'Tunja', 0],
];
export const CLIENTES_B = [
  ['id', 'nombre', 'ciudad', 'saldo', 'segmento'],
  [1, 'Ana Ruiz', 'Bogotá', 150, 'oro'],
  [3, 'Eva Díaz', 'Medellín', 300, 'plata'],
  [5, 'Leo Gil', 'Neiva', 500, 'bronce'],
  [5, 'Leo Gil', 'Neiva', 500, 'bronce'],
];
