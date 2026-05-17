# Lost and Found Project History

## Project Overview

The Lost and Found app is a university mobile application built with Flutter, Dart, and Firebase. The goal of the project is to help students report lost items, post found items, search available posts, view item details, and contact item owners.

This project is designed to be beginner-friendly and suitable for Android Studio development.

## Project Goals

- Build a complete Lost and Found mobile app for students.
- Use Firebase Authentication for login and registration.
- Use Cloud Firestore to store lost and found posts.
- Keep the UI simple, modern, and easy to understand.
- Follow a simple folder structure.
- Write clean and reusable Flutter code.
- Avoid unnecessary packages and complex state management.

## Planned Features

### Authentication

- Register new users.
- Login existing users.
- Logout users safely.

### Lost and Found Posts

- Add lost item posts.
- Add found item posts.
- View all posts.
- Search posts by item name, type, or location.
- Open post detail pages.
- Show phone number for contact.

### User Profile

- Display user information.
- Show basic account details.
- Provide logout option.

## Post Data Structure

Each post should contain:

- Item name
- Type, such as Lost or Found
- Description
- Location
- Date
- Phone number
- User ID

## Simple Folder Structure

```text
lib/
- main.dart
- login.dart
- register.dart
- home.dart
- add_post.dart
- posts.dart
- details.dart
- profile.dart
- firebase_service.dart
```

## Development Order

1. Create the Flutter project.
2. Set up Firebase.
3. Configure Firebase Authentication.
4. Create login and register screens.
5. Create home navigation.
6. Build post listing screen.
7. Build add post screen.
8. Connect Cloud Firestore.
9. Add search functionality.
10. Build item detail screen.
11. Build profile screen.
12. Improve UI and loading states.
13. Test the app on Android.

## Progress Log

### Initial Setup

- Project instructions were defined in `AGENTS.md`.
- Main app requirements were selected.
- Flutter, Dart, Firebase Authentication, and Cloud Firestore were chosen as the core technologies.
- The app structure was planned for beginner-friendly development.

## Notes for Future Work

- Keep the UI simple and clean.
- Use Material UI widgets.
- Keep Firebase logic inside `firebase_service.dart`.
- Add loading indicators during Firebase operations.
- Show friendly error messages when login, registration, or post creation fails.
- Avoid complex architecture unless the project grows.
