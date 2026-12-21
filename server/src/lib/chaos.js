export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// failureRate is 0-100. random is passed in so tests can control it
export function shouldFail(failureRate, random = Math.random) {
  if (failureRate <= 0) return false;
  if (failureRate >= 100) return true;
  return random() * 100 < failureRate;
}
