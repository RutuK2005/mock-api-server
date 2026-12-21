export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// failureRate is a percentage (0-100). random is injectable so tests are deterministic.
export function shouldFail(failureRate, random = Math.random) {
  if (failureRate <= 0) return false;
  if (failureRate >= 100) return true;
  return random() * 100 < failureRate;
}
