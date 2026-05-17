require('dotenv').config();

const cors = require('cors');
const express = require('express');

const { connectDatabase, getDatabaseInfo, toObjectId } = require('./db');
const { hashPassword, verifyPassword } = require('./password');
const { seedDemoData } = require('./seed');

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

function cleanUser(user) {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
  };
}

function cleanPost(post) {
  return {
    id: post._id.toString(),
    itemName: post.itemName,
    type: post.type,
    category: post.category,
    description: post.description,
    location: post.location,
    date: post.date,
    phone: post.phone,
    userId: post.userId,
    imageIcon: post.imageIcon || 'box',
    createdAt: post.createdAt,
  };
}

function isMissing(value) {
  return !value || String(value).trim().length === 0;
}

async function getDatabaseOrFail(response) {
  try {
    return await connectDatabase();
  } catch (error) {
    response.status(503).json({
      message: error instanceof Error ? error.message : 'Database is not connected.',
    });
    return null;
  }
}

app.get('/api/health', async (_request, response) => {
  const database = await getDatabaseOrFail(response);

  if (!database) {
    return;
  }

  response.json({ status: 'ok', message: 'KYAU Lost and Found API is running' });
});

app.post('/api/auth/register', async (request, response) => {
  const { fullName, email, phone, password } = request.body;

  if ([fullName, email, phone, password].some(isMissing)) {
    return response.status(400).json({ message: 'All registration fields are required.' });
  }

  if (password.length < 6) {
    return response.status(400).json({ message: 'Password should be at least 6 characters.' });
  }

  const database = await getDatabaseOrFail(response);

  if (!database) {
    return null;
  }

  const users = database.collection('users');

  try {
    const result = await users.insertOne({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    });

    const user = await users.findOne({ _id: result.insertedId });

    return response.status(201).json({ user: cleanUser(user) });
  } catch (error) {
    if (error.code === 11000) {
      return response.status(409).json({ message: 'This email is already registered.' });
    }

    return response.status(500).json({ message: 'Registration failed.' });
  }
});

app.post('/api/auth/login', async (request, response) => {
  const { email, password } = request.body;

  if ([email, password].some(isMissing)) {
    return response.status(400).json({ message: 'Email and password are required.' });
  }

  const database = await getDatabaseOrFail(response);

  if (!database) {
    return null;
  }

  const user = await database.collection('users').findOne({ email: email.trim().toLowerCase() });

  if (!user || !verifyPassword(password, user.passwordHash)) {
    return response.status(401).json({ message: 'Invalid email or password.' });
  }

  return response.json({ user: cleanUser(user) });
});

app.get('/api/posts', async (request, response) => {
  const { q, type, userId } = request.query;
  const database = await getDatabaseOrFail(response);

  if (!database) {
    return null;
  }

  const query = {};

  if (type && type !== 'All') {
    query.type = type;
  }

  if (userId) {
    query.userId = userId;
  }

  if (q) {
    const search = String(q).trim();
    query.$or = [
      { itemName: { $regex: search, $options: 'i' } },
      { location: { $regex: search, $options: 'i' } },
      { category: { $regex: search, $options: 'i' } },
      { type: { $regex: search, $options: 'i' } },
    ];
  }

  const posts = await database.collection('posts').find(query).sort({ createdAt: -1 }).toArray();

  response.json({ posts: posts.map(cleanPost) });
});

app.get('/api/posts/:id', async (request, response) => {
  const postId = toObjectId(request.params.id);

  if (!postId) {
    return response.status(400).json({ message: 'Invalid post ID.' });
  }

  const database = await getDatabaseOrFail(response);

  if (!database) {
    return null;
  }

  const post = await database.collection('posts').findOne({ _id: postId });

  if (!post) {
    return response.status(404).json({ message: 'Post not found.' });
  }

  return response.json({ post: cleanPost(post) });
});

app.post('/api/posts', async (request, response) => {
  const { itemName, type, category, description, location, date, phone, userId, imageIcon } = request.body;

  if ([itemName, type, category, description, location, date, phone, userId].some(isMissing)) {
    return response.status(400).json({ message: 'All post fields are required.' });
  }

  if (!['Lost', 'Found'].includes(type)) {
    return response.status(400).json({ message: 'Post type must be Lost or Found.' });
  }

  const database = await getDatabaseOrFail(response);

  if (!database) {
    return null;
  }

  const users = database.collection('users');
  const userObjectId = toObjectId(userId);
  const user = userObjectId ? await users.findOne({ _id: userObjectId }) : null;

  if (!user) {
    return response.status(404).json({ message: 'User not found. Please login again.' });
  }

  const result = await database.collection('posts').insertOne({
    itemName: itemName.trim(),
    type,
    category: category.trim(),
    description: description.trim(),
    location: location.trim(),
    date: date.trim(),
    phone: phone.trim(),
    userId,
    imageIcon: imageIcon || 'box',
    createdAt: new Date().toISOString(),
  });

  const post = await database.collection('posts').findOne({ _id: result.insertedId });

  return response.status(201).json({ post: cleanPost(post) });
});

app.delete('/api/posts/:id', async (request, response) => {
  const postId = toObjectId(request.params.id);
  const { userId } = request.body;

  if (!postId) {
    return response.status(400).json({ message: 'Invalid post ID.' });
  }

  const database = await getDatabaseOrFail(response);

  if (!database) {
    return null;
  }

  const result = await database.collection('posts').deleteOne({ _id: postId, userId });

  if (result.deletedCount === 0) {
    return response.status(404).json({ message: 'Post not found or permission denied.' });
  }

  return response.json({ message: 'Post deleted successfully.' });
});

app.use((error, _request, response, _next) => {
  console.error(error);
  response.status(500).json({ message: 'Server error. Please try again.' });
});

app.listen(port, () => {
  console.log(`KYAU Lost and Found API running on http://localhost:${port}`);
});

connectDatabase()
  .then(async (database) => {
    await seedDemoData(database);
    const info = await getDatabaseInfo(database);
    console.log(`MongoDB connected to database "${info.databaseName}".`);
    console.log(`Collections ready: ${info.collections.join(', ')}`);
    console.log('Demo data is ready.');
  })
  .catch((error) => {
    console.error('Database is not ready:', error.message);
  });
