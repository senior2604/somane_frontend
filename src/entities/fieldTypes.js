export const FIELD_TYPE_NAMES = [
  'text',
  'email',
  'phone',
  'select',
  'boolean',
  'date',
  'money',
  'relation',
  'status',
  'accountList',
];

export const FIELD_TYPE_REGISTRY = Object.freeze({
  text: { metadataType: 'char', filter: 'text', cardRenderer: 'metadata' },
  email: { metadataType: 'char', filter: 'text', cardRenderer: 'metadata' },
  phone: { metadataType: 'char', filter: 'text', cardRenderer: 'metadata' },
  select: { metadataType: 'selection', filter: 'select', cardRenderer: 'option' },
  boolean: { metadataType: 'boolean', filter: 'boolean', cardRenderer: 'boolean' },
  date: { metadataType: 'date', filter: 'date', cardRenderer: 'metadata' },
  money: { metadataType: 'monetary', filter: 'number', cardRenderer: 'money' },
  relation: { metadataType: 'many2one', filter: 'relation', cardRenderer: 'metadata' },
  status: { metadataType: 'selection', filter: 'select', cardRenderer: 'status' },
  accountList: { metadataType: 'one2many', filter: null, cardRenderer: 'accountList' },
});

export function metadataTypeForField(type) {
  return FIELD_TYPE_REGISTRY[type]?.metadataType || null;
}
