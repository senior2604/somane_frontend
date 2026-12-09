module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Keep business data requests out of page and business component code.' },
    schema: [{ type: 'object', properties: { allowMethods: { type: 'array', items: { type: 'string' } } }, additionalProperties: false }],
    messages: { directRequest: 'Direct network request in business UI; use the shared data/service layer.' },
  },
  create(context) {
    const allowMethods = new Set(context.options[0]?.allowMethods || []);
    const report = (node) => context.report({ node, messageId: 'directRequest' });
    return {
      CallExpression(node) {
        const callee = node.callee;
        if (callee.type === 'Identifier' && callee.name === 'fetch') {
          report(node);
          return;
        }
        if (callee.type !== 'MemberExpression' || callee.object.type !== 'Identifier') return;
        const object = callee.object.name;
        if (!['axios', 'axiosInstance', 'apiClient'].includes(object)) return;
        const method = callee.computed ? null : callee.property.name;
        if (method && allowMethods.has(method)) return;
        report(node);
      },
    };
  },
};
