import { parsePagerInput } from './parsePagerInput';

const options = { total: 31, pageSize: 15 };

describe('parsePagerInput', () => {
  test('maps a row number to its page', () => expect(parsePagerInput('20', options)).toBe(2));
  test('accepts an aligned full page range', () => expect(parsePagerInput('16-30', options)).toBe(2));
  test.each(['999', 'abc', '30-16', '0', '1-10', '17-31'])('rejects invalid input %s', (value) => {
    expect(parsePagerInput(value, options)).toBeNull();
  });
});
