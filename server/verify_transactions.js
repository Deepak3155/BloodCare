const mongoose = require('mongoose');

const TestSchema = new mongoose.Schema({ name: String });
const TestModel1 = mongoose.model('TestA', TestSchema);
const TestModel2 = mongoose.model('TestB', TestSchema);

async function runVerification() {
  const uri = 'mongodb://127.0.0.1:27017/transaction_verification?replicaSet=rs0';
  console.log('Connecting to existing Replica Set MongoDB:', uri);
  await mongoose.connect(uri);
  
  const adminDb = mongoose.connection.db.admin();
  const status = await adminDb.command({ hello: 1 });
  console.log('--- REPLICA SET VERIFICATION ---');
  console.log(`Replica Set Name: ${status.setName}`);
  console.log(`Primary: ${status.primary}`);
  console.log(`Me: ${status.me}`);
  
  // Clean up previous runs
  await TestModel1.deleteMany({});
  await TestModel2.deleteMany({});
  
  // Collections must exist before starting transactions in older Mongo versions, so create them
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

  await mongoose.disconnect();
  console.log('\nVerification Complete.');
}

runVerification().catch(console.error);
