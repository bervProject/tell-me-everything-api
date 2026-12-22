import fc from 'fast-check';
import { bellLabel, formatBadge } from './notifications';

// Feature: testing-docs-notification-ecs, Property 9: Badge formatting
// **Validates: Requirements 5.3, 5.4, 5.8**
describe('Property 9: Badge formatting', () => {
  it('formatBadge returns "" for 0', () => {
    expect(formatBadge(0)).toBe('');
  });

  it('formatBadge returns decimal text for 1..99', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 99 }), (n) => {
        expect(formatBadge(n)).toBe(String(n));
      }),
      { numRuns: 100 },
    );
  });

  it('formatBadge returns "99+" above 99', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 100, max: Number.MAX_SAFE_INTEGER }),
        (n) => {
          expect(formatBadge(n)).toBe('99+');
        },
      ),
      { numRuns: 100 },
    );
  });

  it('bellLabel contains the decimal text of n', () => {
    fc.assert(
      fc.property(fc.nat(), (n) => {
        expect(bellLabel(n)).toContain(String(n));
      }),
      { numRuns: 100 },
    );
  });
});
