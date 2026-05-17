# KYAU Lost and Found

A beginner-friendly Lost and Found mobile application built with Expo, React Native, and TypeScript.

The app follows the attached UI design with:

- Splash screen
- Login screen
- Register screen
- Home screen
- Add post screen
- Browse posts screen
- Search screen
- Post details screen
- My posts screen
- Profile screen

## Run the App

Install dependencies:

```bash
npm install
```

Start for Android or Expo Go:

```bash
npm run start
```

Start web preview:

```bash
npm run web
```

## Run the Backend

Create a local `.env` file from `.env.example`, then add your MongoDB Atlas URI:

```bash
npm run backend
```

Backend URL:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/api/health
```

Available API routes:

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/posts`
- `GET /api/posts/:id`
- `POST /api/posts`
- `DELETE /api/posts/:id`

For Android emulator, the app uses:

```text
http://10.0.2.2:5000
```

For a real phone using Expo Go, set `EXPO_PUBLIC_API_URL` to your computer IP address, for example:

```bash
set EXPO_PUBLIC_API_URL=http://192.168.0.10:5000&& npm run start:clear
```

Build a web export:

```bash
npx expo export --platform web
```

## Demo Login

Use this demo account:

```text
Email: john.doe@gmail.com
Password: 123456
```

You can also create a new account from the Register screen.

## Current Data Behavior

The current app is fully dynamic without needing the backend:

- Register users
- Login/logout
- Keep the current login session
- Add lost/found posts
- Search and filter posts
- View details
- View personal posts
- Delete your own posts
- Save users and posts with AsyncStorage

This means the app still works even when MongoDB Atlas or the backend is unavailable.

## MongoDB Important Note

Do not put a MongoDB Atlas connection URI directly inside a mobile app. Anyone can extract it from the APK or JavaScript bundle.

This project keeps the MongoDB URI in the backend `.env` file and ignores `.env` in Git.

The backend files are still included in `server/`, but they are optional now. The mobile app does not require the backend to run.

## Main File

The full application UI and beginner-friendly logic are currently in:

```text
src/app/index.tsx
```
