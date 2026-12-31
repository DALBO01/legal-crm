// Derive years only from existing card creation dates in the firm's timezone.
// Missing dates remain visible under All years rather than acquiring a guessed year.
export function clientCreatedYear(client) {
  const value = client?.createdAt;
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}(?:T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/u.test(
      value,
    )
  )
    return '';
  const day = value.slice(0, 10),
    time = Date.parse(value);
  if (!Number.isFinite(time) || new Date(day + 'T12:00:00Z').toISOString().slice(0, 10) !== day)
    return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric' }).format(
    new Date(time),
  );
}
export function clientCreationYears(clients) {
  return [...new Set((clients || []).map(clientCreatedYear).filter(Boolean))].sort(
    (a, b) => Number(b) - Number(a),
  );
}
