export function getProductPublicPath(itemOrSlug) {
  const raw =
    typeof itemOrSlug === 'string'
      ? itemOrSlug
      : (itemOrSlug?.slug || itemOrSlug?.id || itemOrSlug?.code || '');
  return `/producto/${encodeURIComponent(String(raw).trim())}`;
}

export function getProductPublicUrl(itemOrSlug) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}${getProductPublicPath(itemOrSlug)}`;
}

export async function copyTextToClipboard(text) {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
