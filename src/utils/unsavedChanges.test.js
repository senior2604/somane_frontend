import { shouldConfirmUnsavedChanges } from './unsavedChanges';

describe('unsaved form exit confirmation', () => {
  test('new empty form does not prompt', () => {
    expect(shouldConfirmUnsavedChanges({ dirty: false })).toBe(false);
  });
  test('incomplete form validates without opening the modal', () => {
    expect(shouldConfirmUnsavedChanges({ dirty: true, missingRequired: ['journal', 'account'] })).toBe(false);
  });
  test('completed unsaved form prompts', () => {
    expect(shouldConfirmUnsavedChanges({ dirty: true })).toBe(true);
  });
  test('modified saved form prompts', () => {
    expect(shouldConfirmUnsavedChanges({ dirty: true })).toBe(true);
  });
  test('saved unchanged form does not prompt', () => {
    expect(shouldConfirmUnsavedChanges({ dirty: false })).toBe(false);
  });
  test('a dirty form with an invalid required control does not prompt', () => {
    expect(shouldConfirmUnsavedChanges({ dirty: true, hasInvalidRequired: true })).toBe(false);
  });
});
