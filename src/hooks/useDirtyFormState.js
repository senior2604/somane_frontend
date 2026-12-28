import { useRef, useState } from 'react';

/** Keeps a stable snapshot of an edit form and reports whether its data changed. */
export default function useDirtyFormState(initialData) {
  const initialSnapshot = useRef(JSON.stringify(initialData));
  const [formData, setFormData] = useState(initialData);
  const hasFormChanges = JSON.stringify(formData) !== initialSnapshot.current;

  return [formData, setFormData, hasFormChanges];
}
