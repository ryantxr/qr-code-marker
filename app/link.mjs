export function campaignLink({ base, source, medium, campaign }, useUtm = true) {
  let url;
  try {
    url = new URL(base.trim());
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
  } catch {
    return { error: 'Enter a full web address beginning with https:// or http://.' };
  }
  if (useUtm) {
    for (const [key, value] of Object.entries({ source, medium, campaign })) {
      if (!value.trim()) return { error: 'Enter a ' + key + ' to generate your code.' };
      url.searchParams.set('utm_' + key, value.trim());
    }
  } else {
    for (const key of new Set(url.searchParams.keys())) {
      if (key.toLowerCase().startsWith('utm_')) url.searchParams.delete(key);
    }
  }
  const href = url.href;
  // Leave room for the QR byte-mode header at medium error correction.
  if (new TextEncoder().encode(href).length > 2331) {
    return { error: 'Shorten the campaign link to fit it in a QR code.' };
  }
  return { href };
}
