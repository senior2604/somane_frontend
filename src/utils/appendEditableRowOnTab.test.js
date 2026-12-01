import { appendEditableRowOnTab } from './appendEditableRowOnTab';

const makeEvent = (key = 'Tab', shiftKey = false) => ({
  key,
  shiftKey,
  preventDefault: jest.fn(),
});

describe('appendEditableRowOnTab', () => {
  it('consumes Tab only on the final row when adding is allowed', () => {
    const event = makeEvent();
    expect(appendEditableRowOnTab(event, { isLastRow: true })).toBe(true);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['not Tab', makeEvent('Enter'), true],
    ['reverse Tab', makeEvent('Tab', true), true],
    ['not final row', makeEvent(), false],
    ['adding disabled', makeEvent(), true, false],
  ])('does not consume Tab for %s', (_case, event, isLastRow, canAppend = true) => {
    expect(appendEditableRowOnTab(event, { isLastRow, canAppend })).toBe(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});
