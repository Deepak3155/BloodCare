require('dotenv').config();
const mongoose = require('mongoose');

const TestSchema = new mongoose.Schema({ name: String });
const TestModel1 = mongoose.model('AtlasTestA', TestSchema);
const TestModel2 = mongoose.model('AtlasTestB', TestSchema);

async function runVerification() {
  if (!process.env.MONGODB_URI) {
    console.error('CRITICAL: MONGODB_URI is not set in the environment.');
    process.exit(1);
  }

  // Obfuscate URI for logging
  const maskedUri = process.env.MONGODB_URI.replace(/\/\/([^:]+):([^@]+)@/, '//***:***@');
  console.log('Connecting to Atlas:', maskedUri);

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Authentication and TLS Connection: PASS');
  } catch (error) {
    console.error('Connection Failed:', error.message);
    process.exit(1);
  }
  
  const adminDb = mongoose.connection.db.admin();
  const status = await adminDb.command({ hello: 1 });
  console.log('\n--- ATLAS TOPOLOGY VERIFICATION ---');
  console.log(`Replica Set Name: ${status.setName || 'NONE (Standalone?)'}`);
  console.log(`Primary: ${status.primary || 'N/A'}`);
  
  if (!status.setName && status.msg !== 'isdbgrid') {
    console.error('FAIL: Deployment is not a Replica Set or Sharded Cluster. Transactions will fail.');
    process.exit(1);
  }
  console.log('Topology Supports Transactions: PASS');
  
  // Clean up previous runs
  await TestModel1.deleteMany({});
  await TestModel2.deleteMany({});
  
  // Ensure collections exist before starting transactions (older Mongo compat)
  await TestModel1.create({ name: 'Init' });
  await TestModel2.create({ name: 'Init' });
  await TestModel1.deleteMany({});
  await TestModel2.deleteMany({});

  // Test A: Commit
  console.log('\n--- TEST A: TRANSACTION COMMIT ---');
  let session = await mongoose.startSession();
  session.startTransaction();
  await TestModel1.create([{ name: 'CommitTest' }], { session });
  await session.commitTransaction();
  session.endSession();
  
  const countA = await TestModel1.countDocuments({ name: 'CommitTest' });
  console.log(`Test A Result: ${countA === 1 ? 'PASS' : 'FAIL'} (Found ${countA})`);

  // Test B: Abort
  console.log('\n--- TEST B: TRANSACTION ABORT ---');
  session = await mongoose.startSession();
  session.startTransaction();
  await TestModel1.create([{ name: 'AbortTest' }], { session });
  await session.abortTransaction();
  session.endSession();

  const countB = await TestModel1.countDocuments({ name: 'AbortTest' });
  console.log(`Test B Result: ${countB === 0 ? 'PASS' : 'FAIL'} (Found ${countB})`);

  // Test C: Multi-doc abort
  console.log('\n--- TEST C: MULTI-DOCUMENT ATOMICITY ---');
  session = await mongoose.startSession();
  session.startTransaction();
  await TestModel1.create([{ name: 'Multi1' }], { session });
  await TestModel2.create([{ name: 'Multi2' }], { session });
  await session.abortTransaction();
  session.endSession();

  const countC1 = await TestModel1.countDocuments({ name: 'Multi1' });
  const countC2 = await TestModel2.countDocuments({ name: 'Multi2' });
  console.log(`Test C Result: ${countC1 === 0 && countC2 === 0 ? 'PASS' : 'FAIL'} (Found ${countC1}, ${countC2})`);

  // Cleanup
  await TestModel1.deleteMany({});
  await TestModel2.deleteMany({});
  
  await mongoose.disconnect();
  console.log('\nVerification Complete.');
}

runVerification().catch(err => {
  console.error('Fatal Error:', err);
  process.exit(1);
});
