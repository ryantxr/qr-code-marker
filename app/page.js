'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { campaignLink } from './link.mjs';
import { exportQr, qrFilename } from './export.mjs';

const initial = {
  base: 'https://tieroneacsolutions.com',
  source: 'postcard',
  medium: 'print',
  campaign: 'davie-york-2015-2018'
};

const palette = {
  '#075b57': 'Teal',
  '#000000': 'Black',
  '#214ea3': 'Blue',
  '#8c2756': 'Berry',
  '#62368c': 'Purple'
};

function ColorSelector({ label, color, onColor }) {
  return <div className="corner-row">
    <label>{label}
      <select value={color} onChange={event => onColor(event.target.value)}>
        {Object.entries(palette).map(([hex, name]) => <option key={hex} value={hex}>{name}</option>)}
        {!palette[color] && <option value={color}>{color}</option>}
      </select>
    </label>
    <input type="color" aria-label={`Custom color for ${label.toLowerCase()}`}
      title="Choose a custom color" value={color}
      onInput={event => onColor(event.currentTarget.value)} />
  </div>;
}

export default function Generator() {
  const [fields, setFields] = useState(initial);
  const [useUtm, setUseUtm] = useState(true);
  const [notice, setNotice] = useState('');
  const [format, setFormat] = useState('svg');
  const [exporting, setExporting] = useState(false);
  const [canChooseLocation, setCanChooseLocation] = useState(false);
  const [exportError, setExportError] = useState('');
  const [qrStyle, setQrStyle] = useState('rounded');
  const [qrColor, setQrColor] = useState('#075b57');
  const [roundedMarkers, setRoundedMarkers] = useState(true);
  const [cornerColors, setCornerColors] = useState({});
  const [gridSize, setGridSize] = useState(0);
  const qrGrid = useRef(null);
  const svg = useRef(null);
  const { href, error } = campaignLink(fields, useUtm);
  const corners = [
    { label: 'Top left', x: 4, y: 4 },
    { label: 'Top right', x: gridSize - 11, y: 4 },
    { label: 'Bottom left', x: 4, y: gridSize - 11 }
  ];
  useLayoutEffect(() => {
    setCanChooseLocation(typeof window.showSaveFilePicker === 'function');
  }, []);

  useLayoutEffect(() => {
    // The encoder's viewBox uses one unit per module, including the quiet zone.
    const viewBox = qrGrid.current?.getAttribute('viewBox');
    setGridSize(viewBox ? Number(viewBox.split(/\s+/)[2]) : 0);
  }, [href]);

  function setCornerColor(label, color) {
    setCornerColors(previous => ({ ...previous, [label]: color }));
  }

  function input(key, label) {
    return <label>{label}<input type={key === 'base' ? 'url' : 'text'} value={fields[key]}
      onChange={event => {
        setFields({ ...fields, [key]: event.target.value });
        setNotice('');
      }} /></label>;
  }

  async function save(chooseLocation) {
    setExporting(true);
    setExportError('');
    try {
      const name = qrFilename(href, format);
      if (chooseLocation) {
        const mime = { svg: 'image/svg+xml', png: 'image/png', pdf: 'application/pdf' };
        const handle = await window.showSaveFilePicker({
          suggestedName: name,
          types: [{ description: format.toUpperCase(), accept: { [mime[format]]: ['.' + format] } }]
        });
        const file = await exportQr(svg.current, format);
        const stream = await handle.createWritable();
        await stream.write(file);
        await stream.close();
        return;
      }
      const file = await exportQr(svg.current, format);
      const anchor = document.createElement('a');
      anchor.href = URL.createObjectURL(file);
      anchor.download = name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
    } catch (error) {
      if (error.name !== 'AbortError') setExportError('Could not save the file. Please try again.');
    } finally {
      setExporting(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(href);
      setNotice('Link copied.');
    } catch {
      setNotice('Select and copy the campaign link above.');
    }
  }

  return <main>
    <header><span className="mark" aria-hidden="true">▦</span> QR Marker</header>
    <h1>Campaign QR generator</h1>
    <div className="workspace">
      <section>
        <h2>Campaign details</h2>
        {input('base', 'Base URL')}
        <label className="style-choice">
          <input type="checkbox" checked={useUtm} onChange={event => {
            setUseUtm(event.target.checked);
            setNotice('');
          }} />
          Add UTM parameters
        </label>
        {useUtm && <>
          <div className="pair">{input('source', 'Source')}{input('medium', 'Medium')}</div>
          {input('campaign', 'Campaign')}
        </>}
        <h2 className="output">Generated link</h2>
        {href && <a className="link" href={href}>{href}</a>}
        {error && <p role="status">{error}</p>}
        <button disabled={!href} onClick={copy}>Copy link</button>
        <span role="status">{notice}</span>
      </section>
      <section className="preview">
        <h2>QR code</h2>
        <div className="paper">{href ? (
          <svg ref={svg} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256" role="img" aria-label="QR code for the campaign link">
            <defs>
              <pattern id="rounded-module" patternUnits="userSpaceOnUse" width="1" height="1">
                <rect width="1" height="1" rx=".32" fill={qrColor} shapeRendering="geometricPrecision" />
              </pattern>
            </defs>
            <QRCodeSVG ref={qrGrid} value={href} size={256} level="M" marginSize={4}
              fgColor={qrStyle === 'rounded' ? 'url(#rounded-module)' : qrColor} />
            {gridSize > 0 && (
              <svg viewBox={`0 0 ${gridSize} ${gridSize}`} width="256" height="256">
                {corners.filter(({ label }) => roundedMarkers || cornerColors[label]).map(({ label, x, y }) => (
                  <g key={label} fill={cornerColors[label] ?? qrColor} transform={`translate(${x} ${y})`}>
                    <rect width="7" height="7" fill="white" />
                    <rect width="7" height="7" rx={roundedMarkers ? 1.65 : 0} />
                    <rect x="1" y="1" width="5" height="5" rx={roundedMarkers ? .85 : 0} fill="white" />
                    <rect x="2" y="2" width="3" height="3" rx={roundedMarkers ? .65 : 0} />
                  </g>
                ))}
              </svg>
            )}
          </svg>
        ) : <p>Complete the campaign details to preview your code.</p>}</div>
        <details className="appearance">
          <summary>Customize QR appearance</summary>
          <label className="style-choice">Style
            <select value={qrStyle} onChange={event => setQrStyle(event.target.value)}>
              <option value="classic">Classic</option>
              <option value="rounded">Rounded</option>
            </select>
          </label>
          <ColorSelector label="QR color" color={qrColor} onColor={setQrColor} />
          <label className="style-choice">
            <input type="checkbox" checked={roundedMarkers} onChange={event => setRoundedMarkers(event.target.checked)} />
            Round corner markers
          </label>
          <fieldset className="corner-colors">
            <legend>Corner colors</legend>
            {corners.map(({ label }) => {
              const color = cornerColors[label] ?? qrColor;
              return <ColorSelector key={label} label={label} color={color}
                onColor={value => setCornerColor(label, value)} />;
            })}
          </fieldset>
        </details>
        <label className="style-choice export-format">File format
          <select value={format} disabled={exporting} onChange={event => setFormat(event.target.value)}>
            <option value="svg">SVG</option>
            <option value="png">PNG</option>
            <option value="pdf">PDF</option>
          </select>
        </label>
        <div className="save-actions" aria-busy={exporting}>
          <button className="download" disabled={!href || exporting} onClick={() => save(false)}>Save</button>
          {canChooseLocation && (
            <button disabled={!href || exporting} onClick={() => save(true)}>Save to location…</button>
          )}
        </div>
        {exportError && <p role="alert">{exportError}</p>}
      </section>
    </div>
  </main>;
}
