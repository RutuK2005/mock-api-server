import { describe, expect, it } from 'vitest';
import { findBestMatch, matchPattern, patternShape, validatePattern } from '../src/lib/pathPattern.js';

describe('validatePattern', () => {
  it('accepts static paths and named params', () => {
    expect(validatePattern('/')).toBeNull();
    expect(validatePattern('/orders/:id/items')).toBeNull();
  });

  it('rejects bad patterns with a reason', () => {
    expect(validatePattern('orders')).toMatch(/start with/);
    expect(validatePattern('/a//b')).toMatch(/empty segments/);
    expect(validatePattern('/a/:id/b/:id')).toMatch(/used twice/);
    expect(validatePattern('/a b')).toMatch(/Invalid path segment/);
  });
});

describe('matchPattern', () => {
  it('captures params and decodes them', () => {
    expect(matchPattern('/orders/:id', '/orders/42')).toEqual({ id: '42' });
    expect(matchPattern('/users/:name', '/users/jane%20doe')).toEqual({ name: 'jane doe' });
  });

  it('ignores a trailing slash', () => {
    expect(matchPattern('/orders', '/orders/')).toEqual({});
  });

  it('requires the same number of segments', () => {
    expect(matchPattern('/orders/:id', '/orders')).toBeNull();
    expect(matchPattern('/orders/:id', '/orders/1/items')).toBeNull();
  });

  it('returns null for malformed encoding instead of throwing', () => {
    expect(matchPattern('/files/:name', '/files/%E0%A4%A')).toBeNull();
  });
});

describe('findBestMatch', () => {
  const endpoints = [
    { path: '/users/:id' },
    { path: '/users/me' },
    { path: '/:type/:id/posts' },
    { path: '/users/:id/posts' },
  ];

  it('prefers a literal segment over a param', () => {
    expect(findBestMatch(endpoints, '/users/me').endpoint.path).toBe('/users/me');
    expect(findBestMatch(endpoints, '/users/7').endpoint.path).toBe('/users/:id');
  });

  it('decides on the first segment that differs', () => {
    expect(findBestMatch(endpoints, '/users/7/posts').endpoint.path).toBe('/users/:id/posts');
    expect(findBestMatch(endpoints, '/teams/7/posts').endpoint.path).toBe('/:type/:id/posts');
  });

  it('returns null when nothing matches', () => {
    expect(findBestMatch(endpoints, '/orders')).toBeNull();
  });
});

describe('patternShape', () => {
  it('treats patterns that differ only in param names as the same', () => {
    expect(patternShape('/orders/:id')).toBe(patternShape('/orders/:orderId/'));
    expect(patternShape('/orders/:id')).not.toBe(patternShape('/orders/latest'));
  });
});
