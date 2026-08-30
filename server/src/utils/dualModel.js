const { isMongoConnected } = require('../config/db');

/**
 * Wraps a Mongoose model and an in-memory fallback model behind one Proxy so
 * the rest of the codebase (services/controllers) can call
 * `User.findById(...)`, `Workflow.create(...)`, etc. without caring which
 * backend is live. The backend is resolved on every property access, which
 * matters because Mongo connects asynchronously after model files load.
 */
function createDualModel(mongooseModel, memoryModel) {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        const backend = isMongoConnected() ? mongooseModel : memoryModel;
        const value = backend[prop];
        if (typeof value === 'function') return value.bind(backend);
        return value;
      },
    }
  );
}

module.exports = { createDualModel };
