// Arma el contrato en PDF: texto seleccionable, páginas numeradas y constancia de firma.
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'npm:pdf-lib@1.17.1';

type Seccion = { t: string; c: (string | string[])[] };
type Doc = { numero: string; secciones: Seccion[]; firma: [string, string][]; nota: string };

const W = 612, H = 792, M = 56; // carta
const tinta = rgb(0.055, 0.102, 0.078), suave = rgb(0.31, 0.38, 0.34), naranja = rgb(1, 0.322, 0.149);

// Las letras estándar del PDF no traen emojis ni otros alfabetos: se cambian por «?» en vez de fallar.
const seguro = (f: PDFFont, s: string) => [...s.normalize('NFC')].map((c) => {
  try { f.widthOfTextAtSize(c, 10); return c; } catch { return /\s/.test(c) ? ' ' : '?'; }
}).join('');

export async function contratoPdf(d: Doc): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Contrato Kuerpo ${d.numero}`); pdf.setAuthor('Kuerpo'); pdf.setLanguage('es-CO');
  const normal = await pdf.embedFont(StandardFonts.Helvetica), negra = await pdf.embedFont(StandardFonts.HelveticaBold);
  let pag: PDFPage = pdf.addPage([W, H]), y = H - M;
  const cabe = (alto: number) => { if (y - alto < M + 14) { pag = pdf.addPage([W, H]); y = H - M; } };

  const escribe = (texto: string, { size = 10, x = M, color = tinta, gap = 6, todo = false } = {}) => {
    const partes = texto.split('**').flatMap((p, i) => {
      const f = todo || i % 2 ? negra : normal;
      return (seguro(f, p).match(/\s+|\S+/g) ?? []).map((w) => ({ w, f }));
    });
    const max = W - M - x;
    let fila: { w: string; f: PDFFont }[] = [], ancho = 0;
    const baja = () => {
      cabe(size * 1.4); y -= size * 1.4;
      let cx = x;
      for (const { w, f } of fila) { pag.drawText(w, { x: cx, y, size, font: f, color }); cx += f.widthOfTextAtSize(w, size); }
      fila = []; ancho = 0;
    };
    for (const it of partes) {
      let w = it.w;
      const blanco = !w.trim();
      if (blanco) { if (!fila.length) continue; w = ' '; }
      while (it.f.widthOfTextAtSize(w, size) > max) { // una palabra más larga que el renglón se parte
        let n = w.length;
        while (it.f.widthOfTextAtSize(w.slice(0, n), size) > max) n--;
        if (fila.length) baja();
        fila.push({ w: w.slice(0, n), f: it.f }); baja();
        w = w.slice(n);
      }
      const aw = it.f.widthOfTextAtSize(w, size);
      if (!blanco && ancho + aw > max) baja();
      fila.push({ w, f: it.f }); ancho += aw;
    }
    if (fila.length) baja();
    y -= gap;
  };

  pag.drawRectangle({ x: 0, y: H - 14, width: W, height: 14, color: rgb(0.894, 1, 0.227) });
  escribe('KUERPO', { size: 12, todo: true, gap: 2 });
  escribe('Contrato de suscripción', { size: 20, todo: true, gap: 2 });
  escribe(`Contrato ${d.numero}`, { color: suave, gap: 12 });
  for (const s of d.secciones) {
    cabe(60); // el título no queda solo al final de la página
    y -= 4;
    escribe(s.t, { size: 12, todo: true, gap: 3 });
    for (const p of s.c) {
      if (typeof p === 'string') { escribe(p); continue; }
      for (const li of p) { cabe(14); pag.drawCircle({ x: M + 6, y: y - 10.5, size: 1.6, color: naranja }); escribe(li, { x: M + 16, gap: 3 }); }
      y -= 3;
    }
  }
  cabe(60 + d.firma.length * 20);
  y -= 8; pag.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1, color: naranja }); y -= 6;
  escribe('Constancia de firma electrónica', { size: 13, todo: true });
  for (const [k, v] of d.firma) escribe(`**${k}:** ${v.replaceAll('*', '')}`, { gap: 2 });
  y -= 6;
  escribe(d.nota, { size: 8.5, color: suave });
  const ps = pdf.getPages();
  ps.forEach((p, i) => p.drawText(`Contrato ${d.numero} · Producto creado por KUNA Medios · Página ${i + 1} de ${ps.length}`, { x: M, y: 30, size: 8, font: normal, color: suave }));
  return pdf.save();
}
