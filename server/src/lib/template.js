const PLACEHOLDER = /\{\{\s*(params|query)\.([A-Za-z0-9_]+)\s*\}\}/g;

// fills {{params.x}} / {{query.x}} in string values, leaves everything else as is
export function renderTemplate(value, context) {
  if (typeof value === 'string') {
    return value.replace(PLACEHOLDER, (match, source, key) => {
      const replacement = context[source]?.[key];
      return typeof replacement === 'string' ? replacement : '';
    });
  }
  if (Array.isArray(value)) return value.map((item) => renderTemplate(item, context));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, renderTemplate(item, context)]),
    );
  }
  return value;
}
