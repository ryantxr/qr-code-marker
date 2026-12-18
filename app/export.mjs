// A single-page, four-inch square PDF with a lossless RGB image.
export async function qrPdf(canvas) {
  const { width, height } = canvas;
  const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
  const rgb = new Uint8Array(width * height * 3);
  for (let src = 0, dest = 0; src < data.length; src += 4) {
    rgb[dest++] = data[src];
    rgb[dest++] = data[src + 1];
    rgb[dest++] = data[src + 2];
  }
  const compressed = new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'));
  const pixels = await new Response(compressed).blob();
  const drawing = 'q\n288 0 0 288 0 0 cm\n/QR Do\nQ\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 288 288] /Resources << /XObject << /QR 4 0 R >> >> /Contents 5 0 R >>',
    new Blob([`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${pixels.size} >>\nstream\n`, pixels, '\nendstream']),
    `<< /Length ${drawing.length} >>\nstream\n${drawing}endstream`
  ];
  const parts = ['%PDF-1.4\n'];
  let offset = parts[0].length;
  const entries = ['0000000000 65535 f \n'];
  for (const [index, object] of objects.entries()) {
    entries.push(String(offset).padStart(10, '0') + ' 00000 n \n');
    const part = new Blob([`${index + 1} 0 obj\n`, object, '\nendobj\n']);
    parts.push(part);
    offset += part.size;
  }
  parts.push(`xref\n0 ${entries.length}\n`, ...entries,
    `trailer\n<< /Size ${entries.length} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

export function qrFilename(href, format) {
  const url = new URL(href);
  const domain = url.hostname.replace(/^www\./, '').replace(/:/g, '-');
  const campaign = url.searchParams.get('utm_campaign')
    .replace(/[^\p{L}\p{M}\p{N}._-]+/gu, '-')
    .replace(/^[.-]+|[.-]+$/g, '') || 'campaign';
  return domain + '-' + campaign + '.' + format;
}

export async function exportQr(svg, format) {
  const artwork = svg.cloneNode(true);
  const size = 1200;
  if (format !== 'svg') {
    artwork.setAttribute('width', size);
    artwork.setAttribute('height', size);
  }
  const source = new Blob([new XMLSerializer().serializeToString(artwork)], { type: 'image/svg+xml' });
  if (format === 'svg') return source;

  const url = URL.createObjectURL(source);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, size, size);
    context.drawImage(image, 0, 0);
    if (format === 'pdf') return qrPdf(canvas);
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
