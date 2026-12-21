import { describe, expect, it } from 'vitest';
import { shouldFail } from '../src/lib/chaos.js';
import { renderTemplate } from '../src/lib/template.js';

describe('shouldFail', () => {
  it('never fails at 0% and always fails at 100%', () => {
    expect(shouldFail(0, () => 0)).toBe(false);
    expect(shouldFail(100, () => 0.999)).toBe(true);
  });

  it('fails when the random roll is below the rate', () => {
    expect(shouldFail(30, () => 0.29)).toBe(true);
    expect(shouldFail(30, () => 0.3)).toBe(false);
  });

  it('fails roughly at the configured rate', () => {
    let failures = 0;
    for (let i = 0; i < 10000; i += 1) if (shouldFail(25)) failures += 1;
    expect(failures / 10000).toBeGreaterThan(0.22);
    expect(failures / 10000).toBeLessThan(0.28);
  });
});

describe('renderTemplate', () => {
  const context = { params: { id: '42' }, query: { sort: 'asc' } };

  it('fills placeholders inside nested strings', () => {
    const body = { id: '{{params.id}}', items: [{ label: 'Order {{ params.id }} ({{query.sort}})' }], count: 3 };
    expect(renderTemplate(body, context)).toEqual({ id: '42', items: [{ label: 'Order 42 (asc)' }], count: 3 });
  });

  it('replaces unknown placeholders with an empty string', () => {
    expect(renderTemplate('x{{params.missing}}y', context)).toBe('xy');
  });

  it('leaves non-string values untouched', () => {
    expect(renderTemplate(null, context)).toBeNull();
    expect(renderTemplate([1, true], context)).toEqual([1, true]);
  });
});
