const mongoose = require('mongoose');

const connectDatabase = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI environment variable is not defined');
    }

    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      autoIndex: process.env.NODE_ENV !== 'production'
    });

    console.log(`MongoDB Connected: ${conn.connection.host}`);
    
    if (process.env.NODE_ENV === 'production') {
      const adminDb = conn.connection.db.admin();
      const serverStatus = await adminDb.command({ hello: 1 });
      
      const isReplicaSet = !!serverStatus.setName;
      const isSharded = serverStatus.msg === 'isdbgrid';
      
      if (!isReplicaSet && !isSharded) {
        console.error('\n=============================================================');
        console.error('CRITICAL STARTUP FAILURE: UNSUPPORTED MONGODB DEPLOYMENT');
        console.error('=============================================================');
        console.error('This application extensively uses MongoDB Transactions.');
        console.error('Transactions require a MongoDB Replica Set or MongoDB Atlas.');
        console.error('The configured MongoDB instance is a Standalone deployment.');
        console.error('Please configure a Replica Set before deploying to production.');
        console.error('=============================================================\n');
        process.exit(1);
      }
    }
    
    // Handle events after initial connection
    mongoose.connection.on('error', err => {
      console.error(`MongoDB connection error: ${err}`);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('MongoDB disconnected');
    });

    // Graceful shutdown is handled in server.js, but can be added here if needed

  } catch (error) {
    console.error(`Error connecting to MongoDB: ${error.message}`);
    process.exit(1);
  }
};

const disconnectDatabase = async () => {
  try {
    await mongoose.connection.close();
    console.log('MongoDB connection closed.');
  } catch (error) {
    console.error(`Error disconnecting from MongoDB: ${error.message}`);
  }
};

module.exports = { connectDatabase, disconnectDatabase };
