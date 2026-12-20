const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { connectDatabase, disconnectDatabase } = require('../config/database');
const models = require('../models');

const syncDatabaseIndexes = async () => {
  console.log('--- STARTING PRODUCTION DATABASE INDEX SYNCHRONIZATION ---');
  const wasAlreadyConnected = mongoose.connection.readyState === 1;
  try {
    if (!wasAlreadyConnected) {
      await connectDatabase();
    }
    console.log('Connected to MongoDB. Synchronizing model indexes...');

    const results = [];
    for (const [modelName, Model] of Object.entries(models)) {
      if (Model && typeof Model.syncIndexes === 'function') {
        try {
          const droppedIndexes = await Model.syncIndexes();
          const currentIndexes = await Model.collection.indexes();
          results.push({
            model: modelName,
            status: 'SUCCESS',
            indexCount: currentIndexes.length,
            indexes: currentIndexes.map(idx => idx.name),
            dropped: droppedIndexes
          });
          console.log(`✅ [${modelName}] synchronized successfully (${currentIndexes.length} indexes)`);
        } catch (err) {
          console.error(`❌ [${modelName}] index sync failed:`, err.message);
          results.push({
            model: modelName,
            status: 'FAILED',
            error: err.message
          });
        }
      }
    }

    console.log('\n--- INDEX SYNCHRONIZATION SUMMARY ---');
    const successful = results.filter(r => r.status === 'SUCCESS').length;
    const failed = results.filter(r => r.status === 'FAILED').length;
    console.log(`Total Models Processed: ${results.length}`);
    console.log(`Successful: ${successful}`);
    console.log(`Failed: ${failed}`);

    if (failed > 0) {
      console.warn('⚠️ Some model indexes failed to sync. Check for existing duplicate records in database.');
    } else {
      console.log('🎉 All model indexes successfully synchronized.');
    }

    return results;
  } catch (error) {
    console.error('Fatal error during index sync:', error);
    throw error;
  } finally {
    if (!wasAlreadyConnected) {
      await disconnectDatabase();
    }
  }
};

if (require.main === module) {
  syncDatabaseIndexes()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { syncDatabaseIndexes };
