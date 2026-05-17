const { MongoClient, ObjectId } = require('mongodb');

const uri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DB || 'kyau_lost_and_found';

function buildMongoUri(rawUri) {
  if (!rawUri) {
    return null;
  }

  const parsedUri = new URL(rawUri);

  if (parsedUri.protocol !== 'mongodb+srv:' || parsedUri.hostname !== 'cluster0.fpkjm1i.mongodb.net') {
    return rawUri;
  }

  const username = parsedUri.username;
  const password = parsedUri.password;
  const databasePath = databaseName ? `/${databaseName}` : '';
  const hosts = [
    'ac-l0fh6jw-shard-00-00.fpkjm1i.mongodb.net:27017',
    'ac-l0fh6jw-shard-00-01.fpkjm1i.mongodb.net:27017',
    'ac-l0fh6jw-shard-00-02.fpkjm1i.mongodb.net:27017',
  ].join(',');
  const params = new URLSearchParams(parsedUri.search);

  params.set('ssl', 'true');
  params.set('authSource', 'admin');
  params.set('replicaSet', 'atlas-wj5hv3-shard-0');
  params.set('retryWrites', params.get('retryWrites') ?? 'true');
  params.set('w', params.get('w') ?? 'majority');

  return `mongodb://${username}:${password}@${hosts}${databasePath}?${params.toString()}`;
}

const connectionUri = buildMongoUri(uri);
const client = connectionUri ? new MongoClient(connectionUri, { serverSelectionTimeoutMS: 10000 }) : null;
let database;
let connectionPromise;

function getDatabaseHelpMessage(error) {
  const message = error instanceof Error ? error.message : String(error);

  if (message.includes('querySrv')) {
    return [
      message,
      'MongoDB Atlas SRV lookup failed. Check your internet/DNS connection, make sure Atlas Network Access allows your IP,',
      'or replace mongodb+srv://... with a normal mongodb://... connection string from Atlas or local MongoDB.',
    ].join(' ');
  }

  if (message.includes('ECONNREFUSED')) {
    return `${message} MongoDB refused the connection. Start MongoDB locally or check your Atlas connection string and network access.`;
  }

  if (message.includes('EACCES')) {
    return `${message} Your network or firewall blocked MongoDB Atlas port 27017. Allow outbound TCP 27017, try another network, or use a local MongoDB URI.`;
  }

  return message;
}

async function connectDatabase() {
  if (database) {
    return database;
  }

  if (!client) {
    throw new Error('Missing MONGODB_URI. Add it to your .env file.');
  }

  if (!connectionPromise) {
    connectionPromise = client
      .connect()
      .then(async () => {
        database = client.db(databaseName);
        await setupDatabase(database);

        return database;
      })
      .catch((error) => {
        connectionPromise = null;
        throw new Error(getDatabaseHelpMessage(error));
      });
  }

  return connectionPromise;
}

async function setupDatabase(targetDatabase = database) {
  if (!targetDatabase) {
    throw new Error('Database is not connected.');
  }

  const existingCollections = await targetDatabase.listCollections().toArray();
  const existingCollectionNames = new Set(existingCollections.map((collection) => collection.name));

  if (!existingCollectionNames.has('users')) {
    await targetDatabase.createCollection('users');
  }

  if (!existingCollectionNames.has('posts')) {
    await targetDatabase.createCollection('posts');
  }

  await targetDatabase.collection('users').createIndex({ email: 1 }, { unique: true });
  await targetDatabase.collection('posts').createIndex({ itemName: 'text', location: 'text', category: 'text', type: 'text' });
  await targetDatabase.collection('posts').createIndex({ userId: 1 });
}

async function getDatabaseInfo(targetDatabase = database) {
  if (!targetDatabase) {
    throw new Error('Database is not connected.');
  }

  const collections = await targetDatabase.listCollections().toArray();

  return {
    databaseName: targetDatabase.databaseName,
    collections: collections.map((collection) => collection.name).sort(),
  };
}

function toObjectId(id) {
  if (typeof id !== 'string' || !ObjectId.isValid(id)) {
    return null;
  }

  return new ObjectId(id);
}

module.exports = {
  connectDatabase,
  getDatabaseInfo,
  setupDatabase,
  toObjectId,
};
