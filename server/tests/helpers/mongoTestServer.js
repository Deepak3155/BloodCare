const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');

let mongoServer;
let isExternal = false;

process.env.JWT_ACCESS_SECRET = 'test_access_secret_123';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_123';

exports.startMongo = async () => {
  if (process.env.TEST_MONGODB_URI) {
    isExternal = true;
    await mongoose.connect(process.env.TEST_MONGODB_URI);
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
    return;
  }
  
  // Internal fallback (may fail due to driver metadata bugs in some node-mongodb driver versions)
  mongoServer = await MongoMemoryReplSet.create({ 
    replSet: { count: 1, storageEngine: 'wiredTiger' },
    binary: { version: '7.0.14' }
  });
  await mongoose.connect(mongoServer.getUri());
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
};
  


exports.stopMongo = async () => {
  await mongoose.disconnect();
  if (mongoServer && !isExternal) {
    await mongoServer.stop();
  }
};

exports.clearDatabase = async () => {
  if (mongoose.connection.readyState !== 1) return;
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
};
