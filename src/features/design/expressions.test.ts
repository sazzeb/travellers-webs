import { describe, expect, it } from 'vitest';
import { evaluateExpression, resolveActions } from './expressions';
import type { DesignAction, DesignVariables } from './types';

describe('Figma prototype expression evaluation', () => {
  it('resolves chained variable aliases without changing their types', () => {
    const variables: DesignVariables = { a: { variable: 'b' }, b: 'Barcelona', signedIn: false };
    expect(evaluateExpression({ variable: 'a' }, variables)).toBe('Barcelona');
    expect(evaluateExpression({ variable: 'signedIn' }, variables)).toBe(false);
  });
  it('terminates cyclic aliases', () => {
    expect(
      evaluateExpression({ variable: 'a' }, { a: { variable: 'b' }, b: { variable: 'a' } }),
    ).toBe(false);
  });
  it.each([
    ['EQUALS', ['Japan', 'Japan'], true],
    ['NOT_EQUAL', [false, true], true],
    ['AND', [true, false], false],
    ['NOT', [false], true],
    ['LESS_THAN', [2, 3], true],
    ['LESS_THAN_OR_EQUAL', [3, 3], true],
  ])('evaluates the source %s operation', (operation, args, result) => {
    expect(
      evaluateExpression(
        { operation: operation as string, arguments: args as (string | number | boolean)[] },
        {},
      ),
    ).toBe(result);
  });
  it('does not silently accept unknown operations', () => {
    expect(() => evaluateExpression({ operation: 'UNKNOWN', arguments: [] }, {})).toThrow(
      'Unsupported Figma expression',
    );
  });
});

describe('Figma conditional action sequencing', () => {
  const destination: DesignAction = {
    kind: 'INTERNAL_NODE',
    target: '146:825',
    navigation: 'NAVIGATE',
  };
  it('uses updated variables in subsequent conditions and preserves the caller state', () => {
    const initial = { signedIn: false };
    const result = resolveActions(
      [
        { kind: 'SET_VARIABLE', variable: 'signedIn', value: true },
        {
          kind: 'CONDITIONAL',
          branches: [
            { condition: { variable: 'signedIn' }, actions: [destination] },
            { actions: [{ kind: 'CLOSE' }] },
          ],
        },
      ],
      initial,
    );
    expect(result.effects).toEqual([destination]);
    expect(result.variables.signedIn).toBe(true);
    expect(initial.signedIn).toBe(false);
  });
  it('uses only the first matching branch', () => {
    const result = resolveActions(
      [
        {
          kind: 'CONDITIONAL',
          branches: [
            { condition: true, actions: [destination] },
            { condition: true, actions: [{ kind: 'CLOSE' }] },
          ],
        },
      ],
      {},
    );
    expect(result.effects).toEqual([destination]);
  });
  it('evaluates an alias when assigning, rather than retaining a live reference', () => {
    const result = resolveActions(
      [
        { kind: 'SET_VARIABLE', variable: 'destination', value: { variable: 'input' } },
        { kind: 'SET_VARIABLE', variable: 'input', value: 'Kyoto' },
      ],
      { input: 'Barcelona' },
    );
    expect(result.variables.destination).toBe('Barcelona');
  });
  it('executes the fallback branch when no condition matches', () => {
    const result = resolveActions(
      [
        {
          kind: 'CONDITIONAL',
          branches: [
            { condition: false, actions: [destination] },
            { actions: [{ kind: 'CLOSE' }] },
          ],
        },
      ],
      {},
    );
    expect(result.effects).toEqual([{ kind: 'CLOSE' }]);
  });
});
