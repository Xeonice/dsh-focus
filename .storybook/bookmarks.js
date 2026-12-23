// Normalize v2 deep links before either the manager or the standalone preview reads them.
;(() => {
  const url = new URL(location.href)
  const params = url.searchParams
  const canonical = (id) =>
    id
      .replace(/^(\/(?:story|docs)\/)?dsh--/, '$1kijun--')
      .replace(/^(\/(?:story|docs)\/)?focus-(?=[a-z0-9]+--)/, '$1kijun-')
      .replace(/^(\/(?:story|docs)\/)?kijun-dshmark--/, '$1kijun-kijunmark--')
  if (params.has('focusPart')) {
    if (!params.has('kijunPart')) params.set('kijunPart', params.get('focusPart'))
    params.delete('focusPart')
  }
  for (const key of ['path', 'id', 'kijunPart']) {
    const value = params.get(key)
    if (value && value !== canonical(value)) params.set(key, canonical(value))
  }
  if (url.href !== location.href) history.replaceState(history.state, '', url.href)
})()
