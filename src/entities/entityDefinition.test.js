import { validateEntityDefinition } from './entityDefinition';
import { FIELD_TYPE_NAMES, FIELD_TYPE_REGISTRY } from './fieldTypes';

const validEntity = {
  key: 'test',
  model: 'core.Test',
  endpoint: '/tests/',
  label: { singular: 'Test', plural: 'Tests' },
  permissions: { read: 'test.read', create: 'test.create', write: 'test.write', delete: 'test.delete' },
  fields: [{ name: 'name', label: 'Nom', type: 'text', list: true }],
  card: { title: 'name', meta: [], actions: [] },
  filters: [],
  actions: [],
};

describe('entity definitions', () => {
  test('accepts a complete definition referencing declared fields', () => {
    expect(validateEntityDefinition(validEntity).key).toBe('test');
  });

  test('rejects field types outside the central registry', () => {
    expect(() => validateEntityDefinition({
      ...validEntity,
      fields: [{ ...validEntity.fields[0], type: 'custom-per-page' }],
    })).toThrow();
  });

  test('rejects card or filter references that are not declared', () => {
    expect(() => validateEntityDefinition({
      ...validEntity,
      card: { title: 'raw_backend_field', meta: [] },
    })).toThrow(/non déclarés/);
  });

  test('rejects unknown card zones and missing required title', () => {
    expect(() => validateEntityDefinition({
      ...validEntity,
      card: { title: 'name', meta: [], actions: [], extra: 'not-supported' },
    })).toThrow();
    expect(() => validateEntityDefinition({
      ...validEntity,
      card: { meta: [], actions: [] },
    })).toThrow();
  });

  test('rejects card actions that are not declared by the entity', () => {
    expect(() => validateEntityDefinition({
      ...validEntity,
      card: { title: 'name', meta: [], actions: ['missing'] },
    })).toThrow(/actions de carte non déclarées/);
  });

  test('rejects duplicate field declarations', () => {
    expect(() => validateEntityDefinition({
      ...validEntity,
      fields: [...validEntity.fields, validEntity.fields[0]],
    })).toThrow(/champs déclarés plusieurs fois/);
  });

  test('every registered field type has one central card renderer', () => {
    expect(FIELD_TYPE_NAMES.every((type) => FIELD_TYPE_REGISTRY[type]?.cardRenderer)).toBe(true);
    expect(FIELD_TYPE_REGISTRY.accountList.cardRenderer).toBe('accountList');
  });

  test('warns in development when a preview field is also a list column', () => {
    const previousEnvironment = process.env.NODE_ENV;
    const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
    process.env.NODE_ENV = 'development';
    try {
      validateEntityDefinition({
        ...validEntity,
        fields: [{ ...validEntity.fields[0], list: true }],
        list: { columns: [{ key: 'numero', field: 'name' }] },
        card: { title: 'name', meta: [], actions: [] },
      });
      expect(warning).toHaveBeenCalledWith(expect.stringContaining('champs déjà présents dans la liste : name'));
    } finally {
      process.env.NODE_ENV = previousEnvironment;
      warning.mockRestore();
    }
  });
});
