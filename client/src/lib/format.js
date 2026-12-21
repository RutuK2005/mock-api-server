export function timeAgo(date) {
  const seconds = Math.round((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 5) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(date).toLocaleDateString();
}

// Turns /orders/:id into /orders/1 so the try-it panel starts with a callable path.
export function examplePath(pattern) {
  return pattern.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, '1');
}
