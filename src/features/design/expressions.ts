import type { DesignAction, DesignExpression, DesignValue, DesignVariables } from './types';

export function evaluateExpression(
  expression: DesignExpression | undefined,
  variables: DesignVariables,
  visited = new Set<string>(),
): DesignValue {
  if (expression === undefined) return false;
  if (typeof expression !== 'object') return expression;
  if ('variable' in expression) {
    if (visited.has(expression.variable)) return false;
    return evaluateExpression(
      variables[expression.variable],
      variables,
      new Set([...visited, expression.variable]),
    );
  }
  const args = expression.arguments.map((argument) =>
    evaluateExpression(argument, variables, visited),
  );
  switch (expression.operation) {
    case 'EQUALS':
      return args[0] === args[1];
    case 'NOT_EQUAL':
      return args[0] !== args[1];
    case 'AND':
      return args.every(Boolean);
    case 'OR':
      return args.some(Boolean);
    case 'NOT':
      return !args[0];
    case 'LESS_THAN':
      return Number(args[0]) < Number(args[1]);
    case 'LESS_THAN_OR_EQUAL':
      return Number(args[0]) <= Number(args[1]);
    default:
      throw new Error(`Unsupported Figma expression: ${expression.operation}`);
  }
}

/** Resolve in order: later conditions must see variables set by earlier actions. */
export function resolveActions(actions: DesignAction[], current: DesignVariables) {
  const variables = { ...current };
  const effects: DesignAction[] = [];
  function visit(items: DesignAction[]) {
    for (const action of items) {
      if (action.kind === 'SET_VARIABLE' && action.variable) {
        variables[action.variable] = evaluateExpression(action.value, variables);
      } else if (action.kind === 'CONDITIONAL') {
        const branch = action.branches?.find(
          (item) => item.condition === undefined || evaluateExpression(item.condition, variables),
        );
        if (branch) visit(branch.actions);
      } else effects.push(action);
    }
  }
  visit(actions);
  return { variables, effects };
}
