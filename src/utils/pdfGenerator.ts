import { Classroom, Student, TeacherSettings } from '../types';

export type CredentialsPdfLayout = 'roster' | 'slips';

interface ClassGroup {
  classId: string;
  className: string;
  students: Student[];
}

/**
 * Convert Unicode string to PDF WinAnsi-safe escaped literal string (...)
 * Handles Spanish accented characters (ÁÉÍÓÚÑáéíóúñü¡¿) cleanly.
 */
function pdfEscapeText(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code === 0x28) {
      out += '\\(';
    } else if (code === 0x29) {
      out += '\\)';
    } else if (code === 0x5c) {
      out += '\\\\';
    } else if (code >= 0x20 && code <= 0x7e) {
      out += input[i];
    } else if (code >= 0xa0 && code <= 0xff) {
      // ISO-8859-1 / WinAnsi octal escape
      out += '\\' + code.toString(8).padStart(3, '0');
    } else {
      // Replace unsupported symbols/emojis with ASCII fallback
      out += '?';
    }
  }
  return out;
}

function truncateText(str: string, maxChars: number): string {
  const clean = (str || '').trim().replace(/\s+/g, ' ');
  if (clean.length <= maxChars) return clean;
  return clean.slice(0, Math.max(1, maxChars - 1)).trimEnd() + '.';
}

class SimplePdfDocument {
  private pages: string[] = [];

  addPage(commands: string[]): void {
    this.pages.push(commands.join('\n'));
  }

  buildBytes(): Uint8Array {
    // Object IDs:
    // 1: Catalog
    // 2: Pages
    // 3: Font F1 (Helvetica)
    // 4: Font F2 (Helvetica-Bold)
    // 5: Font F3 (Courier-Bold)
    // Then for each page i: contentObj = 6 + i*2, pageObj = 7 + i*2
    const objects: string[] = [];

    const pageObjIds: number[] = [];
    const baseId = 6;
    for (let i = 0; i < this.pages.length; i++) {
      pageObjIds.push(baseId + i * 2 + 1);
    }

    objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj');
    objects.push(
      `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${
        this.pages.length
      } >>\nendobj`
    );
    objects.push(
      '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj'
    );
    objects.push(
      '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj'
    );
    objects.push(
      '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>\nendobj'
    );

    for (let i = 0; i < this.pages.length; i++) {
      const contentId = baseId + i * 2;
      const pageId = baseId + i * 2 + 1;
      const stream = this.pages[i];
      objects.push(
        `${contentId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj`
      );
      objects.push(
        `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${contentId} 0 R >>\nendobj`
      );
    }

    let pdf = '%PDF-1.4\n';
    const offsets: number[] = [0];
    for (const obj of objects) {
      offsets.push(pdf.length);
      pdf += obj + '\n';
    }

    const xrefOffset = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += '0000000000 65535 f \n';
    for (let i = 1; i < offsets.length; i++) {
      pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

    const bytes = new Uint8Array(pdf.length);
    for (let i = 0; i < pdf.length; i++) {
      bytes[i] = pdf.charCodeAt(i) & 0xff;
    }
    return bytes;
  }
}

function drawText(
  font: 'F1' | 'F2' | 'F3',
  size: number,
  x: number,
  y: number,
  text: string,
  rgb: [number, number, number] = [0.08, 0.11, 0.18]
): string {
  return `BT /${font} ${size} Tf ${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(
    3
  )} rg ${x.toFixed(2)} ${y.toFixed(2)} Td (${pdfEscapeText(text)}) Tj ET`;
}

function drawFilledRect(
  x: number,
  y: number,
  w: number,
  h: number,
  rgb: [number, number, number]
): string {
  return `${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} rg ${x.toFixed(
    2
  )} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`;
}

function drawStrokedRect(
  x: number,
  y: number,
  w: number,
  h: number,
  rgb: [number, number, number],
  lineWidth = 0.7,
  dashed = false
): string {
  const dashCmd = dashed ? '[3 3] 0 d' : '[] 0 d';
  return `q ${dashCmd} ${lineWidth.toFixed(2)} w ${rgb[0].toFixed(3)} ${rgb[1].toFixed(
    3
  )} ${rgb[2].toFixed(3)} RG ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(
    2
  )} re S Q`;
}

export function groupStudentsByClassroom(
  students: Student[],
  classrooms: Classroom[],
  selectedClassId: string
): ClassGroup[] {
  const activeStudents = students
    .filter((s) => s.cardStatus !== 'delisted')
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));

  const classMap = new Map<string, ClassGroup>();

  for (const cls of classrooms) {
    if (selectedClassId !== 'all' && cls.id !== selectedClassId) continue;
    classMap.set(cls.id, {
      classId: cls.id,
      className: cls.name,
      students: [],
    });
  }

  for (const st of activeStudents) {
    const cid = st.classId || 'unassigned';
    if (selectedClassId !== 'all' && cid !== selectedClassId) continue;

    if (!classMap.has(cid)) {
      classMap.set(cid, {
        classId: cid,
        className: st.className || 'Unassigned Class',
        students: [],
      });
    }
    classMap.get(cid)!.students.push(st);
  }

  return Array.from(classMap.values()).filter((g) => g.students.length > 0);
}

export function generateClassCredentialsPdf(options: {
  students: Student[];
  classrooms: Classroom[];
  selectedClassId: string;
  layout: CredentialsPdfLayout;
  settings: TeacherSettings;
  portalShortUrl?: string;
}): Uint8Array {
  const {
    students,
    classrooms,
    selectedClassId,
    layout,
    settings,
    portalShortUrl = 'https://silencesight.github.io/ATM-/?portal=student',
  } = options;

  const groups = groupStudentsByClassroom(students, classrooms, selectedClassId);
  const doc = new SimplePdfDocument();
  const schoolName = settings.schoolName || 'Oxford English Academy';
  const issuedDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  if (groups.length === 0) {
    doc.addPage([
      drawText('F2', 16, 50, 770, `${schoolName} - Student Login Credentials`),
      drawText('F1', 11, 50, 745, 'No active students found for the selected class filter.'),
    ]);
    return doc.buildBytes();
  }

  if (layout === 'roster') {
    const rowsPerPage = 25;
    for (const group of groups) {
      const totalChunks = Math.max(1, Math.ceil(group.students.length / rowsPerPage));
      for (let pageIdx = 0; pageIdx < totalChunks; pageIdx++) {
        const slice = group.students.slice(pageIdx * rowsPerPage, (pageIdx + 1) * rowsPerPage);
        const cmds: string[] = [];

        // Top Banner
        cmds.push(drawFilledRect(36, 756, 523.28, 56, [0.05, 0.11, 0.22]));
        cmds.push(drawFilledRect(36, 754, 523.28, 3, [0.02, 0.72, 0.85]));
        cmds.push(drawText('F2', 9, 48, 796, schoolName.toUpperCase(), [0.4, 0.9, 0.98]));
        cmds.push(
          drawText(
            'F2',
            15,
            48,
            778,
            `CLASS CREDENTIALS ROSTER: ${truncateText(group.className.toUpperCase(), 38)}`,
            [1, 1, 1]
          )
        );
        cmds.push(
          drawText(
            'F1',
            8.5,
            48,
            763,
            `Student Web App: ${portalShortUrl}   |   Issued: ${issuedDate}   |   Students: ${
              group.students.length
            } (Page ${pageIdx + 1}/${totalChunks})`,
            [0.82, 0.88, 0.95]
          )
        );

        // Table Header
        const tableTop = 726;
        cmds.push(drawFilledRect(36, tableTop, 523.28, 22, [0.12, 0.19, 0.32]));
        cmds.push(drawText('F2', 8.5, 44, tableTop + 7, '#', [1, 1, 1]));
        cmds.push(
          drawText('F2', 8.5, 68, tableTop + 7, 'USERNAME (FULL NAME IN CAPS)', [1, 1, 1])
        );
        cmds.push(drawText('F2', 8.5, 345, tableTop + 7, 'ACTIVE PASSWORD / PIN', [1, 1, 1]));
        cmds.push(drawText('F2', 8.5, 462, tableTop + 7, 'TYPE', [1, 1, 1]));
        cmds.push(drawText('F2', 8.5, 514, tableTop + 7, 'CARD', [1, 1, 1]));

        const rowH = 25;
        slice.forEach((st, idx) => {
          const globalNum = pageIdx * rowsPerPage + idx + 1;
          const y = tableTop - (idx + 1) * rowH;
          const isEven = idx % 2 === 0;
          cmds.push(
            drawFilledRect(36, y, 523.28, rowH, isEven ? [0.97, 0.98, 1.0] : [0.92, 0.95, 0.99])
          );
          cmds.push(drawStrokedRect(36, y, 523.28, rowH, [0.82, 0.86, 0.92], 0.4, false));

          const hasCustom = Boolean(st.customPassword && st.customPassword.trim().length > 0);
          const activePass = hasCustom ? st.customPassword!.trim() : st.cvv;
          const last4 = (st.cardNumber || '').slice(-4);

          cmds.push(drawText('F2', 8.5, 44, y + 8, String(globalNum), [0.3, 0.36, 0.46]));
          cmds.push(
            drawText(
              'F3',
              9,
              68,
              y + 8,
              truncateText(st.name.toUpperCase(), 42),
              [0.06, 0.09, 0.16]
            )
          );
          cmds.push(
            drawText(
              'F3',
              10,
              345,
              y + 8,
              truncateText(activePass, 18),
              hasCustom ? [0.04, 0.45, 0.28] : [0.08, 0.32, 0.65]
            )
          );
          cmds.push(
            drawText(
              'F1',
              8,
              462,
              y + 8,
              hasCustom ? 'Custom' : 'Card CVV',
              [0.35, 0.42, 0.52]
            )
          );
          cmds.push(drawText('F3', 8.5, 514, y + 8, `*${last4}`, [0.35, 0.42, 0.52]));
        });

        // Footer Note
        cmds.push(
          drawText(
            'F1',
            8,
            36,
            32,
            'Teacher Confidential Roster - Students sign in with their exact FULL NAME IN CAPS and Active Password/PIN.',
            [0.42, 0.47, 0.55]
          )
        );

        doc.addPage(cmds);
      }
    }
  } else {
    // Cut-Out Individual Student Login Cards (2 columns x 5 rows = 10 slips per page)
    const slipsPerPage = 10;
    for (const group of groups) {
      const totalPages = Math.max(1, Math.ceil(group.students.length / slipsPerPage));
      for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
        const slice = group.students.slice(pageIdx * slipsPerPage, (pageIdx + 1) * slipsPerPage);
        const cmds: string[] = [];

        // Page Header
        cmds.push(
          drawText(
            'F2',
            11,
            36,
            814,
            `${schoolName.toUpperCase()} - CUT-OUT STUDENT LOGIN CARDS (${group.className})`,
            [0.08, 0.14, 0.25]
          )
        );
        cmds.push(
          drawText(
            'F1',
            8,
            36,
            801,
            `Cut along the dashed lines and hand each slip privately to the student. Page ${
              pageIdx + 1
            } of ${totalPages}`,
            [0.4, 0.46, 0.55]
          )
        );

        const colWidth = 254;
        const cardHeight = 144;
        const startXLeft = 36;
        const startXRight = 305;
        const topStart = 644;
        const verticalGap = 152;

        slice.forEach((st, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const x = col === 0 ? startXLeft : startXRight;
          const y = topStart - row * verticalGap;

          const hasCustom = Boolean(st.customPassword && st.customPassword.trim().length > 0);
          const activePass = hasCustom ? st.customPassword!.trim() : st.cvv;

          // Card Background & Dashed Cut Border
          cmds.push(drawFilledRect(x, y, colWidth, cardHeight, [0.985, 0.99, 1.0]));
          cmds.push(drawStrokedRect(x, y, colWidth, cardHeight, [0.45, 0.53, 0.65], 0.8, true));

          // Card Header Strip
          cmds.push(drawFilledRect(x + 4, y + cardHeight - 28, colWidth - 8, 24, [0.06, 0.13, 0.26]));
          cmds.push(
            drawText(
              'F2',
              7.5,
              x + 11,
              y + cardHeight - 15,
              truncateText(schoolName.toUpperCase(), 30),
              [0.42, 0.9, 0.98]
            )
          );
          cmds.push(
            drawText(
              'F2',
              7.5,
              x + 11,
              y + cardHeight - 24,
              `SMARTPASS LOGIN  |  ${truncateText(group.className.toUpperCase(), 20)}`,
              [1, 1, 1]
            )
          );

          // Username Box
          cmds.push(drawFilledRect(x + 10, y + 70, colWidth - 20, 38, [0.93, 0.96, 1.0]));
          cmds.push(drawStrokedRect(x + 10, y + 70, colWidth - 20, 38, [0.76, 0.83, 0.93], 0.5));
          cmds.push(
            drawText('F2', 7, x + 16, y + 97, '1. USERNAME (TYPE FULL NAME IN CAPS):', [
              0.3,
              0.38,
              0.5,
            ])
          );
          cmds.push(
            drawText(
              'F3',
              8.8,
              x + 16,
              y + 80,
              truncateText(st.name.toUpperCase(), 35),
              [0.05, 0.09, 0.18]
            )
          );

          // Password Box
          cmds.push(drawFilledRect(x + 10, y + 28, colWidth - 20, 36, [0.91, 0.98, 0.95]));
          cmds.push(drawStrokedRect(x + 10, y + 28, colWidth - 20, 36, [0.55, 0.85, 0.72], 0.6));
          cmds.push(
            drawText(
              'F2',
              7,
              x + 16,
              y + 53,
              `2. PASSWORD / PIN (${hasCustom ? 'CUSTOM PASSWORD' : '3-DIGIT CARD CVV'}):`,
              [0.06, 0.42, 0.28]
            )
          );
          cmds.push(
            drawText('F3', 12, x + 16, y + 36, truncateText(activePass, 22), [0.03, 0.35, 0.22])
          );

          // Portal URL Footer
          cmds.push(
            drawText(
              'F1',
              6.8,
              x + 10,
              y + 14,
              `Web Portal: ${portalShortUrl}`,
              [0.25, 0.33, 0.48]
            )
          );
          cmds.push(
            drawText(
              'F1',
              6.3,
              x + 10,
              y + 5,
              'Keep this slip private! You can change your PIN inside My Profile.',
              [0.45, 0.5, 0.58]
            )
          );
        });

        doc.addPage(cmds);
      }
    }
  }

  return doc.buildBytes();
}

export async function downloadPdfBytes(
  pdfBytes: Uint8Array,
  suggestedFilename: string
): Promise<{ ok: boolean; savedName: string }> {
  const cleanName = suggestedFilename.endsWith('.pdf')
    ? suggestedFilename
    : `${suggestedFilename}.pdf`;

  if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
    try {
      const handle = await (
        window as unknown as {
          showSaveFilePicker: (opts: unknown) => Promise<{
            createWritable: () => Promise<{
              write: (data: Uint8Array) => Promise<void>;
              close: () => Promise<void>;
            }>;
            name?: string;
          }>;
        }
      ).showSaveFilePicker({
        suggestedName: cleanName,
        types: [
          {
            description: 'PDF Document (.pdf)',
            accept: { 'application/pdf': ['.pdf'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(pdfBytes);
      await writable.close();
      return { ok: true, savedName: handle.name || cleanName };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { ok: false, savedName: cleanName };
      }
      // Fall through to standard Blob download if file picker isn't supported in current WebView
    }
  }

  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = cleanName;
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 800);
  return { ok: true, savedName: cleanName };
}
