import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import {
  INITIAL_CALC_STATE,
  applyPercent,
  applyUnary,
  clearCalculator,
  evaluateEquals,
  getLivePreview,
  inputBackspace,
  inputDecimal,
  inputDigit,
  inputOperator,
  toggleSign,
} from '../src/utils/calculatorEngine';
import {
  constantTimeEqual,
  decryptPayload,
  encryptPayload,
  formatBytes,
  generateMasterKeyHex,
  generateStrongPassword,
  hashPin,
  verifyPin,
} from '../src/utils/crypto';

const nodeRandomHex = (byteLength: number): string => randomBytes(byteLength).toString('hex');

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

// ── Calculator Engine Tests ─────────────────────────────────────

test('basic addition and live preview', () => {
  let s = INITIAL_CALC_STATE;
  s = inputDigit(s, '1');
  s = inputDigit(s, '2');
  s = inputOperator(s, '+');
  s = inputDigit(s, '8');
  assert.equal(getLivePreview(s), '20');
  const res = evaluateEquals(s);
  assert.equal(res.state.display, '20');
  assert.equal(res.candidatePin, null);
  assert.deepEqual(res.historyEntry, { expression: '12 + 8', result: '20' });
});

test('floating-point precision (0.1 + 0.2 = 0.3)', () => {
  let s = INITIAL_CALC_STATE;
  s = inputDecimal(s);
  s = inputDigit(s, '1');
  s = inputOperator(s, '+');
  s = inputDecimal(s);
  s = inputDigit(s, '2');
  const res = evaluateEquals(s);
  assert.equal(res.state.display, '0.3');
});

test('division by zero yields graceful error', () => {
  let s = INITIAL_CALC_STATE;
  s = inputDigit(s, '9');
  s = inputOperator(s, '÷');
  s = inputDigit(s, '0');
  const res = evaluateEquals(s);
  assert.equal(res.state.display, 'خطأ');
  assert.ok(res.state.error);
});

test('secret PIN capture on plain integer equals', () => {
  let s = INITIAL_CALC_STATE;
  for (const d of ['2', '5', '8', '0']) s = inputDigit(s, d);
  const res = evaluateEquals(s);
  assert.equal(res.candidatePin, '2580');
});

test('no PIN capture when decimal or operator or negative is used', () => {
  let s = INITIAL_CALC_STATE;
  for (const d of ['1', '2', '3', '4']) s = inputDigit(s, d);
  s = toggleSign(s);
  assert.equal(evaluateEquals(s).candidatePin, null);

  s = clearCalculator();
  s = inputDigit(s, '1');
  s = inputDigit(s, '2');
  s = inputDecimal(s);
  s = inputDigit(s, '3');
  s = inputDigit(s, '4');
  assert.equal(evaluateEquals(s).candidatePin, null);
});

test('percent, backspace, and unary scientific functions', () => {
  let s = INITIAL_CALC_STATE;
  s = inputDigit(s, '2');
  s = inputDigit(s, '0');
  s = inputDigit(s, '0');
  s = inputOperator(s, '+');
  s = inputDigit(s, '1');
  s = inputDigit(s, '5');
  s = applyPercent(s);
  assert.equal(s.display, '30');
  assert.equal(evaluateEquals(s).state.display, '230');

  let u = inputDigit(INITIAL_CALC_STATE, '9');
  u = applyUnary(u, 'sqrt');
  assert.equal(u.display, '3');
  u = applyUnary(u, 'square');
  assert.equal(u.display, '9');

  let b = inputDigit(INITIAL_CALC_STATE, '4');
  b = inputDigit(b, '7');
  b = inputBackspace(b);
  assert.equal(b.display, '4');
});

// ── Crypto & Security Tests ─────────────────────────────────────

test('PBKDF2 PIN hash and constant-time verify', () => {
  const record = hashPin('7391', nodeRandomHex, 2000);
  assert.equal(record.version, 'v1');
  assert.equal(verifyPin('7391', record), true);
  assert.equal(verifyPin('7392', record), false);
  assert.equal(verifyPin('0000', record), false);
  assert.equal(constantTimeEqual('abc', 'abc'), true);
  assert.equal(constantTimeEqual('abc', 'abd'), false);
  assert.equal(constantTimeEqual('abc', 'ab'), false);
});

test('AES-256-CBC + HMAC-SHA256 encrypt/decrypt round-trip (Arabic UTF-8)', () => {
  const key = generateMasterKeyHex(nodeRandomHex, 32);
  const secret = JSON.stringify({ title: 'ملاحظة سرية', body: 'كلمة المرور: P@ssw0rd!🔐' });
  const envelope = encryptPayload(secret, key, nodeRandomHex);
  assert.ok(envelope.startsWith('v1:'));
  assert.equal(envelope.includes('ملاحظة'), false);

  const decrypted = decryptPayload(envelope, key);
  assert.equal(decrypted, secret);
});

test('HMAC rejects tampered ciphertext and wrong master key', () => {
  const key1 = generateMasterKeyHex(nodeRandomHex, 32);
  const key2 = generateMasterKeyHex(nodeRandomHex, 32);
  const envelope = encryptPayload('sensitive payload', key1, nodeRandomHex);

  assert.throws(() => decryptPayload(envelope, key2));

  const parts = envelope.split(':');
  // Flip one hex character in ciphertext
  const badByte = parts[3][0] === '0' ? '1' : '0';
  parts[3] = badByte + parts[3].slice(1);
  assert.throws(() => decryptPayload(parts.join(':'), key1));
});

test('strong password generator and byte formatter', () => {
  const pw = generateStrongPassword(nodeRandomHex, 20);
  assert.equal(pw.length, 20);
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(5 * 1024 * 1024), '5.0 MB');
});

console.log(`\nAll ${passed} tests passed.`);
