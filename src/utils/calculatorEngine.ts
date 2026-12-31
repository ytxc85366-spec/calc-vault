/**
 * Safe, eval-free arithmetic engine for the disguised calculator.
 * Supports +, -, ×, ÷, %, +/-, decimal numbers, scientific shortcuts (√, x², 1/x),
 * live preview, and exact raw-digit capture for secret PIN detection.
 */

export type Operator = '+' | '-' | '×' | '÷';

export interface CalculatorState {
  display: string;
  expression: string;
  previousValue: number | null;
  operator: Operator | null;
  waitingForOperand: boolean;
  /** Tracks consecutive raw digits typed since the last clear/operator/equals for PIN checks */
  pinBuffer: string;
  justEvaluated: boolean;
  error: string | null;
}

export const INITIAL_CALC_STATE: CalculatorState = {
  display: '0',
  expression: '',
  previousValue: null,
  operator: null,
  waitingForOperand: false,
  pinBuffer: '',
  justEvaluated: false,
  error: null,
};

const MAX_DISPLAY_LENGTH = 12;

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return 'خطأ';
  }
  // Eliminate floating-point artifacts like 0.30000000000000004
  const rounded = parseFloat(value.toPrecision(12));
  if (Math.abs(rounded) >= 1e12 || (Math.abs(rounded) > 0 && Math.abs(rounded) < 1e-7)) {
    return rounded.toExponential(5).replace(/\.?0+e/, 'e');
  }
  const str = String(rounded);
  if (str.length > MAX_DISPLAY_LENGTH + 4) {
    return rounded.toPrecision(8);
  }
  return str;
}

export function applyBinaryOperator(left: number, right: number, op: Operator): number | null {
  switch (op) {
    case '+':
      return left + right;
    case '-':
      return left - right;
    case '×':
      return left * right;
    case '÷':
      if (right === 0) return null;
      return left / right;
  }
}

export function inputDigit(state: CalculatorState, digit: string): CalculatorState {
  if (!/^[0-9]$/.test(digit)) return state;

  if (state.error) {
    return {
      ...INITIAL_CALC_STATE,
      display: digit,
      pinBuffer: digit,
    };
  }

  if (state.waitingForOperand || state.justEvaluated) {
    const isFresh = state.justEvaluated && state.operator === null;
    return {
      ...state,
      display: digit,
      expression: isFresh ? '' : state.expression,
      waitingForOperand: false,
      justEvaluated: false,
      pinBuffer: state.operator === null ? digit : `${state.pinBuffer}${digit}`,
    };
  }

  const nextDisplay = state.display === '0' ? digit : `${state.display}${digit}`;
  const capped = nextDisplay.replace(/[^0-9]/g, '').length > MAX_DISPLAY_LENGTH ? state.display : nextDisplay;

  return {
    ...state,
    display: capped,
    // Keep pinBuffer strictly synchronized with plain integer entry (no operator active)
    pinBuffer: state.operator === null && !state.display.includes('.') ? `${state.pinBuffer}${digit}` : '',
  };
}

export function inputDecimal(state: CalculatorState): CalculatorState {
  if (state.error) {
    return {
      ...INITIAL_CALC_STATE,
      display: '0.',
      pinBuffer: '',
    };
  }

  if (state.waitingForOperand || state.justEvaluated) {
    return {
      ...state,
      display: '0.',
      expression: state.justEvaluated && state.operator === null ? '' : state.expression,
      waitingForOperand: false,
      justEvaluated: false,
      pinBuffer: '',
    };
  }

  if (state.display.includes('.')) {
    return state;
  }

  return {
    ...state,
    display: `${state.display}.`,
    pinBuffer: '',
  };
}

export function inputOperator(state: CalculatorState, nextOp: Operator): CalculatorState {
  if (state.error) return INITIAL_CALC_STATE;

  const currentValue = parseFloat(state.display);
  if (!Number.isFinite(currentValue)) return INITIAL_CALC_STATE;

  if (state.operator && !state.waitingForOperand) {
    const left = state.previousValue ?? 0;
    const computed = applyBinaryOperator(left, currentValue, state.operator);
    if (computed === null) {
      return {
        ...INITIAL_CALC_STATE,
        display: 'خطأ',
        error: 'لا يمكن القسمة على صفر',
      };
    }
    const formatted = formatNumber(computed);
    return {
      ...state,
      display: formatted,
      expression: `${formatted} ${nextOp}`,
      previousValue: computed,
      operator: nextOp,
      waitingForOperand: true,
      justEvaluated: false,
      pinBuffer: '',
    };
  }

  return {
    ...state,
    expression: `${formatNumber(currentValue)} ${nextOp}`,
    previousValue: currentValue,
    operator: nextOp,
    waitingForOperand: true,
    justEvaluated: false,
    pinBuffer: '',
  };
}

export function inputBackspace(state: CalculatorState): CalculatorState {
  if (state.error || state.justEvaluated || state.waitingForOperand) {
    return state;
  }

  if (state.display.length <= 1 || (state.display.length === 2 && state.display.startsWith('-'))) {
    return {
      ...state,
      display: '0',
      pinBuffer: state.operator === null ? '' : state.pinBuffer,
    };
  }

  const trimmed = state.display.slice(0, -1);
  return {
    ...state,
    display: trimmed,
    pinBuffer: state.operator === null && !trimmed.includes('.') ? state.pinBuffer.slice(0, -1) : '',
  };
}

export function toggleSign(state: CalculatorState): CalculatorState {
  if (state.error || state.display === '0') return state;
  const flipped = state.display.startsWith('-') ? state.display.slice(1) : `-${state.display}`;
  return {
    ...state,
    display: flipped,
    pinBuffer: '',
  };
}

export function applyPercent(state: CalculatorState): CalculatorState {
  if (state.error) return state;
  const current = parseFloat(state.display);
  if (!Number.isFinite(current)) return state;
  const next = state.previousValue !== null && (state.operator === '+' || state.operator === '-')
    ? (state.previousValue * current) / 100
    : current / 100;
  return {
    ...state,
    display: formatNumber(next),
    pinBuffer: '',
    waitingForOperand: false,
  };
}

export function applyUnary(
  state: CalculatorState,
  fn: 'sqrt' | 'square' | 'reciprocal',
): CalculatorState {
  if (state.error) return state;
  const current = parseFloat(state.display);
  if (!Number.isFinite(current)) return state;

  let result: number;
  let expr: string;
  switch (fn) {
    case 'sqrt':
      if (current < 0) {
        return { ...INITIAL_CALC_STATE, display: 'خطأ', error: 'جذر سالب غير معرّف' };
      }
      result = Math.sqrt(current);
      expr = `√(${formatNumber(current)})`;
      break;
    case 'square':
      result = current * current;
      expr = `(${formatNumber(current)})²`;
      break;
    case 'reciprocal':
      if (current === 0) {
        return { ...INITIAL_CALC_STATE, display: 'خطأ', error: 'لا يمكن القسمة على صفر' };
      }
      result = 1 / current;
      expr = `1/(${formatNumber(current)})`;
      break;
  }

  return {
    ...state,
    display: formatNumber(result),
    expression: expr,
    previousValue: null,
    operator: null,
    waitingForOperand: false,
    justEvaluated: true,
    pinBuffer: '',
  };
}

export interface EqualsResult {
  state: CalculatorState;
  historyEntry: { expression: string; result: string } | null;
  candidatePin: string | null;
}

export function evaluateEquals(state: CalculatorState): EqualsResult {
  if (state.error) {
    return { state: INITIAL_CALC_STATE, historyEntry: null, candidatePin: null };
  }

  // Only treat plain integer input (no operator active) as a secret PIN candidate
  const candidatePin =
    state.operator === null &&
    state.pinBuffer.length >= 4 &&
    state.pinBuffer.length <= 12 &&
    /^[0-9]+$/.test(state.pinBuffer)
      ? state.pinBuffer
      : null;

  if (state.operator === null || state.previousValue === null) {
    return {
      state: {
        ...state,
        pinBuffer: '',
        justEvaluated: true,
      },
      historyEntry: null,
      candidatePin,
    };
  }

  const right = parseFloat(state.display);
  const fullExpr = `${formatNumber(state.previousValue)} ${state.operator} ${formatNumber(right)}`;
  const computed = applyBinaryOperator(state.previousValue, right, state.operator);

  if (computed === null) {
    return {
      state: {
        ...INITIAL_CALC_STATE,
        display: 'خطأ',
        error: 'لا يمكن القسمة على صفر',
      },
      historyEntry: null,
      candidatePin: null,
    };
  }

  const formatted = formatNumber(computed);
  return {
    state: {
      display: formatted,
      expression: `${fullExpr} =`,
      previousValue: null,
      operator: null,
      waitingForOperand: false,
      pinBuffer: '',
      justEvaluated: true,
      error: null,
    },
    historyEntry: {
      expression: fullExpr,
      result: formatted,
    },
    candidatePin: null,
  };
}

export function getLivePreview(state: CalculatorState): string | null {
  if (state.error || !state.operator || state.previousValue === null || state.waitingForOperand) {
    return null;
  }
  const right = parseFloat(state.display);
  if (!Number.isFinite(right)) return null;
  const computed = applyBinaryOperator(state.previousValue, right, state.operator);
  if (computed === null) return null;
  return formatNumber(computed);
}

export function clearCalculator(): CalculatorState {
  return INITIAL_CALC_STATE;
}
