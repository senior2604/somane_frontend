import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AppearancePreferencesProvider, useAppearancePreferences } from './AppearancePreferencesContext';

function PreferencesProbe() {
  const { preferences, updatePreference } = useAppearancePreferences();
  return (
    <>
      <output data-testid="typography">{JSON.stringify({
        textSize: preferences.textSize,
        fontScale: preferences.fontScale,
        titleScale: preferences.titleScale,
        labelScale: preferences.labelScale,
        helpScale: preferences.helpScale,
        tableScale: preferences.tableScale,
        menuScale: preferences.menuScale,
        buttonScale: preferences.buttonScale,
      })}</output>
      <button type="button" onClick={() => updatePreference('textSize', 'large')}>Grande</button>
      <button type="button" onClick={() => updatePreference('fontScale', 80)}>Échelle 80 %</button>
    </>
  );
}

function renderPreferences() {
  return render(<AppearancePreferencesProvider><PreferencesProbe /></AppearancePreferencesProvider>);
}

beforeEach(() => localStorage.clear());

test('first launch uses standard 16 px typography and 100 percent scales', async () => {
  renderPreferences();

  await waitFor(() => expect(document.documentElement.style.getPropertyValue('--somane-root-font-size')).toBe('16px'));
  expect(JSON.parse(screen.getByTestId('typography').textContent)).toEqual({
    textSize: 'standard',
    fontScale: 100,
    titleScale: 100,
    labelScale: 100,
    helpScale: 100,
    tableScale: 100,
    menuScale: 100,
    buttonScale: 100,
  });
});

test('saved typography values are preserved and continue to drive the root size', async () => {
  localStorage.setItem('somane:appearance:v1:user:anonymous', JSON.stringify({
    textSize: 'large',
    fontScale: 80,
    titleScale: 80,
    labelScale: 75,
    helpScale: 90,
    tableScale: 85,
    menuScale: 70,
    buttonScale: 95,
  }));
  renderPreferences();

  await waitFor(() => expect(document.documentElement.style.getPropertyValue('--somane-root-font-size')).toBe('16px'));
  expect(JSON.parse(screen.getByTestId('typography').textContent)).toMatchObject({
    textSize: 'large',
    fontScale: 80,
    titleScale: 80,
    labelScale: 75,
    helpScale: 90,
    tableScale: 85,
    menuScale: 70,
    buttonScale: 95,
  });
});

test('changing size or general scale recomputes the root size', async () => {
  renderPreferences();
  await waitFor(() => expect(document.documentElement.style.getPropertyValue('--somane-root-font-size')).toBe('16px'));

  fireEvent.click(screen.getByRole('button', { name: 'Grande' }));
  await waitFor(() => expect(document.documentElement.style.getPropertyValue('--somane-root-font-size')).toBe('20px'));

  fireEvent.click(screen.getByRole('button', { name: 'Échelle 80 %' }));
  await waitFor(() => expect(document.documentElement.style.getPropertyValue('--somane-root-font-size')).toBe('16px'));
});
