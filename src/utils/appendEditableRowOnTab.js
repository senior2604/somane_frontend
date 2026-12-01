export function appendEditableRowOnTab(event, { isLastRow, canAppend = true } = {}) {
  if (event?.key !== 'Tab' || event.shiftKey || !isLastRow || !canAppend) return false;
  event.preventDefault();
  return true;
}
