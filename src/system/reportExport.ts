/**
 * Есептерді PDF және Excel (XLSX) форматында құру.
 *  - PDF: pdfmake (Roboto қарпі қазақ әріптерін толық қолдайды: Ә Ғ Қ Ң Ө Ұ Ү Һ І)
 *  - XLSX: JSZip арқылы минималды OOXML кітабы (сыртқы кітапханасыз)
 */

export interface ReportTable {
  heading: string;
  head: string[];
  rows: Array<Array<string | number>>;
}
export interface Report {
  title: string;
  subtitle: string;
  notes?: string[];
  tables: ReportTable[];
}

export async function reportToPdf(r: Report): Promise<Blob> {
  const [{ default: pdfMake }, { default: vfs }] = await Promise.all([
    import('pdfmake/build/pdfmake'),
    import('pdfmake/build/vfs_fonts'),
  ]);
  const pm = pdfMake as unknown as {
    addVirtualFileSystem: (v: unknown) => void;
    createPdf: (d: unknown) => { getBlob: () => Promise<Blob> };
  };
  pm.addVirtualFileSystem(vfs);
  const content: unknown[] = [
    { text: r.title, style: 'title' },
    { text: r.subtitle, style: 'sub', margin: [0, 0, 0, 10] },
  ];
  for (const n of r.notes || []) content.push({ text: n, style: 'note', margin: [0, 0, 0, 4] });
  for (const t of r.tables) {
    content.push({ text: t.heading, style: 'h2', margin: [0, 12, 0, 6] });
    content.push({
      table: {
        headerRows: 1,
        widths: t.head.map((_, i) => (i === 0 ? '*' : 'auto')),
        body: [t.head.map((h) => ({ text: h, style: 'th' })), ...t.rows.map((row) => row.map((c) => ({ text: String(c), style: 'td' })))],
      },
      layout: {
        fillColor: (i: number) => (i === 0 ? '#e0f2fe' : i % 2 === 0 ? '#f8fafc' : null),
        hLineColor: () => '#cbd5e1',
        vLineColor: () => '#cbd5e1',
      },
    });
  }
  const doc = {
    info: { title: r.title, creator: 'QALA Жүйе' },
    pageSize: 'A4',
    pageMargins: [40, 40, 40, 50],
    defaultStyle: { font: 'Roboto', fontSize: 10 },
    footer: (page: number, pages: number) => ({ text: `QALA · ${page} / ${pages}`, alignment: 'center', fontSize: 8, color: '#64748b', margin: [0, 15, 0, 0] }),
    styles: {
      title: { fontSize: 18, bold: true, color: '#0f172a' },
      sub: { fontSize: 9, color: '#475569' },
      h2: { fontSize: 12, bold: true, color: '#1e3a8a' },
      th: { bold: true, fontSize: 9, color: '#0c4a6e' },
      td: { fontSize: 9 },
      note: { fontSize: 9, italics: true, color: '#475569' },
    },
    content,
  };
  return pm.createPdf(doc).getBlob();
}

const xmlEsc = (s: string) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!);
const colName = (i: number) => {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};

export async function reportToXlsx(r: Report): Promise<Blob> {
  const { default: JSZip } = await import('jszip'); // тек Excel экспортында жүктеледі
  const zip = new JSZip();
  const sheets = r.tables.map((t, i) => ({ name: t.heading.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || `Sheet${i + 1}`, t }));
  const sheetXml = (t: ReportTable, withTitle: boolean) => {
    const rows: string[] = [];
    let rn = 1;
    const cell = (v: string | number, c: number, style = 0) => {
      const ref = `${colName(c)}${rn}`;
      return typeof v === 'number' && Number.isFinite(v)
        ? `<c r="${ref}" s="${style}"><v>${v}</v></c>`
        : `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${xmlEsc(String(v))}</t></is></c>`;
    };
    if (withTitle) {
      rows.push(`<row r="${rn}">${cell(r.title, 0, 2)}</row>`);
      rn++;
      rows.push(`<row r="${rn}">${cell(r.subtitle, 0)}</row>`);
      rn += 2;
    }
    rows.push(`<row r="${rn}">${t.head.map((h, c) => cell(h, c, 1)).join('')}</row>`);
    rn++;
    for (const row of t.rows) {
      rows.push(`<row r="${rn}">${row.map((v, c) => cell(v, c)).join('')}</row>`);
      rn++;
    }
    const cols = t.head.map((_, c) => `<col min="${c + 1}" max="${c + 1}" width="${c === 0 ? 34 : 16}" customWidth="1"/>`).join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${cols}</cols><sheetData>${rows.join('')}</sheetData></worksheet>`;
  };
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets
      .map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
      .join('')}</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`
  );
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets
      .map((s, i) => `<sheet name="${xmlEsc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join('')}</sheets></workbook>`
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets
      .map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
      .join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`
  );
  zip.file(
    'xl/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF0C4A6E"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE0F2FE"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`
  );
  sheets.forEach((s, i) => zip.file(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s.t, i === 0)));
  return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

type SavePicker = (o: {
  suggestedName: string;
  types: Array<{ description: string; accept: Record<string, string[]> }>;
}) => Promise<{ createWritable: () => Promise<{ write: (b: Blob) => Promise<void>; close: () => Promise<void> }>; name: string }>;

/** Сақтау орнын таңдау (File System Access API), қолдау болмаса — жүктеп алу */
export async function saveBlob(blob: Blob, filename: string): Promise<{ name: string; picked: boolean } | null> {
  const picker = (window as unknown as { showSaveFilePicker?: SavePicker }).showSaveFilePicker;
  const isPdf = filename.endsWith('.pdf');
  if (picker) {
    try {
      const handle = await picker({
        suggestedName: filename,
        types: [
          isPdf
            ? { description: 'PDF', accept: { 'application/pdf': ['.pdf'] } }
            : { description: 'Excel', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] } },
        ],
      });
      const w = await handle.createWritable();
      await w.write(blob);
      await w.close();
      return { name: handle.name, picked: true };
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return null;
      // басқа қате — жүктеу әдісіне көшеміз
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { name: filename, picked: false };
}

export const blobToBase64 = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result).split(',')[1] || '');
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(b);
  });
