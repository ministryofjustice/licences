/* eslint-disable no-param-reassign */
function flattenObject(source: object, target: object, prefix: string) {
  if (prefix.split('_').length > 3) {
    // Don't go on for ever...
    return
  }
  Object.keys(source).forEach((key) => {
    const sourceVal = source[key]
    const fullKey = `${prefix}_${key}`
    if (sourceVal && typeof sourceVal === 'object') {
      flattenObject(sourceVal, target, fullKey)
    } else {
      target[fullKey] = sourceVal
    }
  })
}

export function flattenMeta(...meta: any[]) {
  const flat: Record<string | number, unknown> = {}
  meta.forEach((item, i) => {
    if (typeof item === 'object') {
      Object.entries(item || {}).forEach(([prop, val]) => {
        const key = meta.length === 1 ? prop : `${i}_${prop}`
        if (val && typeof val === 'object') {
          flattenObject(val, flat, key)
        } else {
          flat[key] = val
        }
      })
    } else {
      flat[i] = item
    }
  })
  return flat
}
