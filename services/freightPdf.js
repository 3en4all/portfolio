// Render one A4 sheet locally so recipient names and addresses never leave the browser.
function freightPdf({title, intro, lines}) {
  const page = document.createElement('canvas');
  page.width = 1785;
  page.height = 2526;
  const ctx = page.getContext('2d');
  ctx.scale(3, 3);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 595, 842);
  ctx.fillStyle = '#a52b23';
  ctx.fillRect(40, 42, 515, 4);
  ctx.font = 'bold 12px Arial';
  ctx.fillText('3EN4ALL   /   TRANSPORT', 40, 75);
  ctx.fillStyle = '#1d2525';
  ctx.font = 'bold 26px Arial';
  ctx.fillText(title, 40, 119);
  ctx.font = '12px Arial';
  ctx.fillText(intro, 40, 149);

  function wrap(value) {
    const result = [];
    let line = '';
    for (const word of value.trim().split(/\s+/)) {
      if (line && ctx.measureText(line + ' ' + word).width > 348) {
        result.push(line);
        line = '';
      }
      if (line) line += ' ';
      for (const letter of word) {
        if (ctx.measureText(line + letter).width > 348) {
          result.push(line);
          line = '';
        }
        line += letter;
      }
    }
    return [...result, line];
  }
  const rows = lines.map(([label, value]) => [label, wrap(value)]);
  const height = rows.reduce((sum, [,parts]) => sum + 30 + 17 * parts.length, 0);
  ctx.translate(0, 180);
  ctx.scale(1, Math.min(1, 620 / height));
  let y = 0;
  for (const [label, parts] of rows) {
    ctx.fillStyle = '#d6dcd9';
    ctx.fillRect(40, y, 515, 1);
    ctx.fillStyle = '#475553';
    ctx.font = 'bold 11px Arial';
    ctx.fillText(label, 40, y + 27);
    ctx.font = '12px Arial';
    ctx.fillStyle = '#172423';
    for (const part of parts) {
      ctx.fillText(part, 205, y + 27);
      y += 17;
    }
    y += 30;
  }

  return a4Pdf(page);
}

function a4Pdf(page) {
  // Embed the JPEG as the only page object. All structural strings are ASCII,
  // so their lengths and the binary image length give byte offsets for xref.
  const jpeg = Uint8Array.from(atob(page.toDataURL('image/jpeg', .96).split(',')[1]), c => c.charCodeAt(0));
  const chunks = [];
  const offsets = [];
  let size = 0;
  function append(chunk) {
    chunks.push(chunk);
    size += chunk.length;
  }
  function object(...parts) {
    offsets.push(size);
    append(offsets.length + ' 0 obj\n');
    parts.forEach(append);
    append('\nendobj\n');
  }
  append('%PDF-1.4\n');
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Sheet 4 0 R >> >> /Contents 5 0 R >>');
  object('<< /Type /XObject /Subtype /Image /Width 1785 /Height 2526 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n', jpeg, '\nendstream');
  const commands = 'q 595 0 0 842 0 0 cm /Sheet Do Q';
  object('<< /Length ' + commands.length + ' >>\nstream\n' + commands + '\nendstream');
  const xref = size;
  append('xref\n0 6\n0000000000 65535 f \n');
  for (const offset of offsets) append(String(offset).padStart(10,'0') + ' 00000 n \n');
  append('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  return new Blob(chunks, {type: 'application/pdf'});
}
