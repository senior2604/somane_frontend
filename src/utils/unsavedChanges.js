export const getInvalidRequiredControl = (root) => root?.querySelector(
  'input:required:invalid, select:required:invalid, textarea:required:invalid, [aria-required="true"][aria-invalid="true"]',
);

export const shouldConfirmUnsavedChanges = ({ dirty, missingRequired = [], hasInvalidRequired = false }) => (
  Boolean(dirty) && missingRequired.length === 0 && !hasInvalidRequired
);
