const mongoose = require('mongoose');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(60000);

const TestSchema = new mongoose.Schema({ name: String });
const TestModel = mongoose.model('TestModel', TestSchema);

beforeAll(async () => {
  await startMongo();
  await clearDatabase();
await TestModel.createCollection();
});

afterAll(async () => {
  await stopMongo();
});

describe('Transaction Health Test', () => {
  it('1. Commit transaction should persist document', async () => {
    const session = await mongoose.startSession();
    session.startTransaction();
    
    await TestModel.create([{ name: 'CommitTest' }], { session });
    
    await session.commitTransaction();
    session.endSession();

    const doc = await TestModel.findOne({ name: 'CommitTest' });
    expect(doc).toBeDefined();
  });

  it('2. Abort transaction should not persist document', async () => {
    const session = await mongoose.startSession();
    session.startTransaction();
    
    await TestModel.create([{ name: 'AbortTest' }], { session });
    
    await session.abortTransaction();
    session.endSession();

    const doc = await TestModel.findOne({ name: 'AbortTest' });
    expect(doc).toBeNull();
  });

  it('3. Multi-document atomicity should rollback both on failure', async () => {
    const session = await mongoose.startSession();
    session.startTransaction();
    
    try {
      await TestModel.create([{ name: 'DocA' }], { session });
      await TestModel.create([{ name: 'DocB' }], { session });
      throw new Error('Intentional failure');
      await session.commitTransaction();
    } catch (e) {
      await session.abortTransaction();
    } finally {
      session.endSession();
    }

    const docA = await TestModel.findOne({ name: 'DocA' });
    const docB = await TestModel.findOne({ name: 'DocB' });
    expect(docA).toBeNull();
    expect(docB).toBeNull();
  });
});
