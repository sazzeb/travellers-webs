// FastAPI validation details can contain the entire submitted trip. Return only
// local, actionable messages, never raw upstream text or the invalid input.
export async function searchValidationMessage(response: Response) {
  const body = await response.json().catch(() => null);
  const detail = body?.detail;
  const error = Array.isArray(detail) ? detail[0] : undefined;
  const field = Array.isArray(error?.loc) ? error.loc[2] : undefined;
  const message = typeof detail === 'string' ? detail : String(error?.msg ?? '');
  if (field === 'departure_from' || /Unknown departure|Departure from is required/i.test(message))
    return 'Check Leaving from. Enter a recognized city and region or a three-letter airport code such as DFW.';
  if (field === 'total_budget_usd')
    return 'Check Budget & currency. Enter a positive total in USD.';
  if (
    ['adults', 'rooms', 'children', 'child_ages'].includes(field) ||
    message.includes('travelers')
  )
    return 'Check Travel party. Use up to 100 travelers and 1–100 rooms, with child ages from 0 to 17.';
  if (message.includes('HH:MM'))
    return 'In Activities, enter a single local time for each start field.';
  if (message.includes('Latest start'))
    return 'In Activities, set Latest start at or after Earliest start.';
  if (message.includes('shopping budget')) return 'In Shopping, select one purchase budget.';
  if (message.includes('trip budget') || message.includes('Currency'))
    return 'Check Budget & currency. Enter the total in USD.';
  if (
    ['countries', 'continents', 'city', 'cities', 'regions'].includes(field) ||
    /country|continent/i.test(message)
  )
    return 'Check Origin & destination and select your destination countries again.';
  if (
    ['start_date', 'end_date', 'days'].includes(field) ||
    /Checkout|days does not agree|\byear\b/.test(message)
  )
    return 'Check Dates & duration. Choose a return date within 60 nights of departure.';
  return 'Check your trip selections and try again.';
}
