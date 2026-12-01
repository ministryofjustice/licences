import querystring from 'querystring'
import { difference, isEmpty } from './functionalHelpers'

const nomisIdRegex = /[A-Z]\d{4}[A-Z]{2}/gi

export function parseSearchTerms(input: string) {
  if (!input || input.length < 6) {
    return { error: 'Invalid entry - too short' }
  }

  const ids = input.match(nomisIdRegex)

  if (!ids) {
    return { error: 'Invalid entry - no supported search terms found' }
  }

  const cleanedInput = input.split(/[, ]+/).filter(Boolean)

  const unrecognisedTerms = difference(cleanedInput, ids)

  if (!isEmpty(unrecognisedTerms)) {
    return { error: 'Invalid entry - unrecognised input' }
  }

  const query = ids && formatNomisMatches(ids)

  return { query }
}

function formatNomisMatches(nomisIdMatches: string[]) {
  return querystring.stringify({ nomisId: nomisIdMatches.map((id) => id.toUpperCase()) })
}
