const { hashPassword } = require('./password');

const demoPosts = [
  {
    itemName: 'Black Wallet',
    type: 'Lost',
    category: 'Wallet',
    description: 'I lost my black wallet in the library. If anyone found it please contact me.',
    location: 'Library',
    date: '12 May 2024',
    phone: '9876543210',
    imageIcon: 'wallet',
  },
  {
    itemName: 'Blue Backpack',
    type: 'Found',
    category: 'Bag',
    description: 'A blue backpack was found near the canteen counter.',
    location: 'Canteen',
    date: '11 May 2024',
    phone: '01700000000',
    imageIcon: 'backpack',
  },
  {
    itemName: 'Key with Keychain',
    type: 'Lost',
    category: 'Keys',
    description: 'A key with a round keychain is missing from the parking area.',
    location: 'Parking',
    date: '10 May 2024',
    phone: '01800000000',
    imageIcon: 'keys',
  },
];

async function seedDemoData(database) {
  const users = database.collection('users');
  const posts = database.collection('posts');
  const existingUser = await users.findOne({ email: 'john.doe@gmail.com' });
  let user = existingUser;

  if (!user) {
    const result = await users.insertOne({
      fullName: 'John Doe',
      email: 'john.doe@gmail.com',
      phone: '9876543210',
      passwordHash: hashPassword('123456'),
      createdAt: new Date().toISOString(),
    });

    user = await users.findOne({ _id: result.insertedId });
  }

  const postCount = await posts.countDocuments();

  if (postCount === 0) {
    await posts.insertMany(
      demoPosts.map((post) => ({
        ...post,
        userId: user._id.toString(),
        createdAt: new Date().toISOString(),
      })),
    );
  }
}

module.exports = {
  seedDemoData,
};
