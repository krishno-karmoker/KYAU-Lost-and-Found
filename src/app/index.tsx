import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Screen =
  | 'splash'
  | 'login'
  | 'register'
  | 'home'
  | 'browse'
  | 'add'
  | 'details'
  | 'search'
  | 'myposts'
  | 'profile';

type PostType = 'Lost' | 'Found';

type User = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
};

type Post = {
  id: string;
  itemName: string;
  type: PostType;
  category: string;
  description: string;
  location: string;
  date: string;
  phone: string;
  userId: string;
  imageIcon: keyof typeof postIcons;
};

type PostForm = {
  itemName: string;
  type: PostType;
  category: string;
  description: string;
  location: string;
  date: string;
  phone: string;
};

const blue = '#2962FF';
const green = '#4CAF50';
const red = '#F44336';
const dark = '#10234F';
const gray = '#757575';
const light = '#F5F5F5';
const currentUserStorageKey = 'kyau_lost_found_current_user';
const demoEmail = 'john.doe@gmail.com';
const demoPassword = '123456';

function getDevelopmentApiUrl() {
  const constants = Constants as {
    expoConfig?: { hostUri?: string };
    manifest?: { debuggerHost?: string };
  };
  const hostUri = constants.expoConfig?.hostUri ?? constants.manifest?.debuggerHost;
  const host = hostUri?.split(':')[0];

  if (host && host !== 'localhost' && host !== '127.0.0.1') {
    return `http://${host}:5000`;
  }

  return Platform.OS === 'android' ? 'http://10.0.2.2:5000' : 'http://localhost:5000';
}

const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL ?? getDevelopmentApiUrl();

const postIcons = {
  wallet: 'wallet',
  backpack: 'bag-personal',
  keys: 'key-variant',
  bottle: 'bottle-soda-classic',
  laptopBag: 'briefcase',
  watch: 'watch',
  box: 'package-variant-closed',
} as const;

const emptyForm: PostForm = {
  itemName: '',
  type: 'Lost',
  category: '',
  description: '',
  location: '',
  date: '',
  phone: '',
};

type ApiResponse<T> = T & {
  message?: string;
};

function getPostIcon(value: unknown): Post['imageIcon'] {
  return typeof value === 'string' && value in postIcons ? (value as Post['imageIcon']) : 'box';
}

function normalizePost(post: Post): Post {
  return {
    ...post,
    imageIcon: getPostIcon(post.imageIcon),
  };
}

async function apiRequest<T>(path: string, options: RequestInit = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  const data = (await response.json().catch(() => ({}))) as ApiResponse<T>;

  if (!response.ok) {
    throw new Error(data.message || 'Request failed. Please try again.');
  }

  return data as T;
}

export default function LostAndFoundApp() {
  const [screen, setScreen] = useState<Screen>('splash');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [filter, setFilter] = useState<'All' | PostType>('All');
  const [searchText, setSearchText] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [registerName, setRegisterName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPhone, setRegisterPhone] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState('');
  const [form, setForm] = useState<PostForm>(emptyForm);
  const [isLoading, setIsLoading] = useState(false);
  const [isStorageReady, setIsStorageReady] = useState(false);
  const [isRefreshingPosts, setIsRefreshingPosts] = useState(false);

  useEffect(() => {
    async function loadSavedData() {
      try {
        const savedCurrentUser = await AsyncStorage.getItem(currentUserStorageKey);

        if (savedCurrentUser) {
          setCurrentUser(JSON.parse(savedCurrentUser));
          setScreen('home');
        }
      } catch {
        Alert.alert('Storage error', 'Saved login data could not be loaded. Please login again.');
      } finally {
        setIsStorageReady(true);
      }
    }

    loadSavedData();
  }, []);

  useEffect(() => {
    fetchPosts(false);
  }, []);

  useEffect(() => {
    if (!isStorageReady) {
      return;
    }

    if (currentUser) {
      AsyncStorage.setItem(currentUserStorageKey, JSON.stringify(currentUser));
    } else {
      AsyncStorage.removeItem(currentUserStorageKey);
    }
  }, [currentUser, isStorageReady]);

  async function fetchPosts(showErrorAlert = true) {
    setIsRefreshingPosts(true);

    try {
      const data = await apiRequest<{ posts: Post[] }>('/api/posts');
      const databasePosts = data.posts.map(normalizePost);

      setPosts(databasePosts);
      setSelectedPost((currentPost) => {
        if (!currentPost) {
          return databasePosts[0] ?? null;
        }

        return databasePosts.find((post) => post.id === currentPost.id) ?? databasePosts[0] ?? null;
      });
    } catch (error) {
      if (showErrorAlert) {
        Alert.alert('Database error', error instanceof Error ? error.message : 'Posts could not be loaded.');
      }
    } finally {
      setIsRefreshingPosts(false);
    }
  }

  const visiblePosts = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    return posts.filter((post) => {
      const matchesFilter = filter === 'All' || post.type === filter;
      const matchesSearch =
        query.length === 0 ||
        post.itemName.toLowerCase().includes(query) ||
        post.location.toLowerCase().includes(query) ||
        post.category.toLowerCase().includes(query) ||
        post.type.toLowerCase().includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [filter, posts, searchText]);

  const myPosts = useMemo(
    () => posts.filter((post) => post.userId === currentUser?.id),
    [currentUser?.id, posts],
  );

  function openDetails(post: Post) {
    setSelectedPost(post);
    setScreen('details');
  }

  async function handleLogin() {
    if (!loginEmail.trim() || !loginPassword) {
      Alert.alert('Missing information', 'Please enter your email and password.');
      return;
    }

    setIsLoading(true);

    try {
      const data = await apiRequest<{ user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }),
      });

      setCurrentUser(data.user);
      await fetchPosts();
      setScreen('home');
    } catch (error) {
      Alert.alert('Login failed', error instanceof Error ? error.message : 'Please check your email and password.');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleRegister() {
    if (!registerName || !registerEmail || !registerPhone || !registerPassword) {
      Alert.alert('Missing information', 'Please fill in all registration fields.');
      return;
    }

    if (registerPassword.length < 6) {
      Alert.alert('Weak password', 'Password should be at least 6 characters.');
      return;
    }

    if (registerPassword !== registerConfirmPassword) {
      Alert.alert('Password mismatch', 'Confirm password must match password.');
      return;
    }

    setIsLoading(true);

    try {
      const data = await apiRequest<{ user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: registerName.trim(),
          email: registerEmail.trim(),
          phone: registerPhone.trim(),
          password: registerPassword,
        }),
      });

      setCurrentUser(data.user);
      setRegisterName('');
      setRegisterEmail('');
      setRegisterPhone('');
      setRegisterPassword('');
      setRegisterConfirmPassword('');
      await fetchPosts();
      setScreen('home');
    } catch (error) {
      Alert.alert('Register failed', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCreatePost() {
    if (!currentUser) {
      Alert.alert('Login required', 'Please login before posting an item.');
      setScreen('login');
      return;
    }

    if (!form.itemName || !form.category || !form.description || !form.location || !form.date || !form.phone) {
      Alert.alert('Missing information', 'Please fill in every field before posting.');
      return;
    }

    const icon: Post['imageIcon'] = form.category.toLowerCase().includes('bag')
      ? 'backpack'
      : form.category.toLowerCase().includes('key')
        ? 'keys'
        : form.category.toLowerCase().includes('wallet')
          ? 'wallet'
          : form.category.toLowerCase().includes('bottle')
            ? 'bottle'
            : 'box';

    setIsLoading(true);

    try {
      const data = await apiRequest<{ post: Post }>('/api/posts', {
        method: 'POST',
        body: JSON.stringify({
          itemName: form.itemName.trim(),
          type: form.type,
          category: form.category.trim(),
          description: form.description.trim(),
          location: form.location.trim(),
          date: form.date.trim(),
          phone: form.phone.trim(),
          userId: currentUser.id,
          imageIcon: icon,
        }),
      });
      const newPost = normalizePost(data.post);

      setPosts((items) => [newPost, ...items.filter((item) => item.id !== newPost.id)]);
      setSelectedPost(newPost);
      setForm(emptyForm);
      setScreen('details');
    } catch (error) {
      Alert.alert('Post failed', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  function logout() {
    setCurrentUser(null);
    setScreen('login');
  }

  function handleDeletePost(post: Post) {
    if (post.userId !== currentUser?.id) {
      Alert.alert('Permission denied', 'You can only delete your own posts.');
      return;
    }

    const userId = currentUser.id;

    Alert.alert('Delete post', `Delete "${post.itemName}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRequest(`/api/posts/${post.id}`, {
              method: 'DELETE',
              body: JSON.stringify({ userId }),
            });
            setPosts((items) => items.filter((item) => item.id !== post.id));
            setScreen('myposts');
          } catch (error) {
            Alert.alert('Delete failed', error instanceof Error ? error.message : 'Please try again.');
          }
        },
      },
    ]);
  }

  function renderScreen() {
    if (screen === 'splash') {
      return <SplashScreen onGetStarted={() => setScreen('login')} />;
    }

    if (screen === 'login') {
      return (
        <AuthScreen
          mode="login"
          email={loginEmail}
          password={loginPassword}
          onEmailChange={setLoginEmail}
          onPasswordChange={setLoginPassword}
          onLogin={handleLogin}
          isLoading={isLoading}
          onSwitch={() => setScreen('register')}
          onBack={() => setScreen('splash')}
        />
      );
    }

    if (screen === 'register') {
      return (
        <AuthScreen
          mode="register"
          name={registerName}
          email={registerEmail}
          phone={registerPhone}
          password={registerPassword}
          confirmPassword={registerConfirmPassword}
          onNameChange={setRegisterName}
          onEmailChange={setRegisterEmail}
          onPhoneChange={setRegisterPhone}
          onPasswordChange={setRegisterPassword}
          onConfirmPasswordChange={setRegisterConfirmPassword}
          onRegister={handleRegister}
          isLoading={isLoading}
          onSwitch={() => setScreen('login')}
          onBack={() => setScreen('login')}
        />
      );
    }

    if (screen === 'home') {
      return (
        <HomeScreen
          user={currentUser}
          posts={posts.slice(0, 3)}
          onAdd={(type) => {
            setForm({ ...emptyForm, type, phone: currentUser?.phone ?? '' });
            setScreen('add');
          }}
          onOpenPost={openDetails}
          onSeeAll={() => setScreen('browse')}
          onTab={setScreen}
        />
      );
    }

    if (screen === 'browse') {
      return (
        <PostsScreen
          title="Browse Posts"
          posts={visiblePosts}
          filter={filter}
          searchText={searchText}
          onFilter={setFilter}
          onSearch={setSearchText}
          isRefreshing={isRefreshingPosts}
          onRefresh={fetchPosts}
          onBack={() => setScreen('home')}
          onOpenPost={openDetails}
        />
      );
    }

    if (screen === 'search') {
      return (
        <SearchScreen
          posts={visiblePosts}
          searchText={searchText}
          onSearch={setSearchText}
          onBack={() => setScreen('home')}
          onOpenPost={openDetails}
        />
      );
    }

    if (screen === 'add') {
      return (
        <AddPostScreen
          form={form}
          onChange={(field, value) => setForm((item) => ({ ...item, [field]: value }))}
          onBack={() => setScreen('home')}
          onSubmit={handleCreatePost}
          isLoading={isLoading}
        />
      );
    }

    if (screen === 'details') {
      return selectedPost ? (
        <DetailsScreen post={selectedPost} onBack={() => setScreen('home')} />
      ) : (
        <PostsScreen
          title="Browse Posts"
          posts={visiblePosts}
          filter={filter}
          searchText={searchText}
          onFilter={setFilter}
          onSearch={setSearchText}
          isRefreshing={isRefreshingPosts}
          onRefresh={fetchPosts}
          onBack={() => setScreen('home')}
          onOpenPost={openDetails}
        />
      );
    }

    if (screen === 'myposts') {
      return (
        <MyPostsScreen
          posts={myPosts}
          onOpenPost={openDetails}
          onDeletePost={handleDeletePost}
          onBack={() => setScreen('home')}
          onTab={setScreen}
        />
      );
    }

    return <ProfileScreen user={currentUser} postCount={myPosts.length} onLogout={logout} onBack={() => setScreen('home')} onTab={setScreen} />;
  }

  if (!isStorageReady) {
    return (
      <View style={styles.appLoading}>
        <Text style={styles.appLoadingText}>Loading...</Text>
      </View>
    );
  }

  return <View style={styles.app}>{renderScreen()}</View>;
}

function SplashScreen({ onGetStarted }: { onGetStarted: () => void }) {
  return (
    <View style={styles.splash}>
      <View style={styles.lockCircle}>
        <MaterialCommunityIcons name="bag-checked" size={92} color="white" />
        <Ionicons name="search" size={74} color="white" style={styles.splashSearchIcon} />
      </View>
      <Text style={styles.splashTitle}>Lost something?</Text>
      <Text style={styles.splashText}>We are here to help you find it.</Text>
      <Pressable style={styles.whiteButton} onPress={onGetStarted}>
        <Text style={styles.whiteButtonText}>Get Started</Text>
      </Pressable>
    </View>
  );
}

function AuthScreen(props: {
  mode: 'login' | 'register';
  name?: string;
  email: string;
  phone?: string;
  password: string;
  confirmPassword?: string;
  onNameChange?: (value: string) => void;
  onEmailChange: (value: string) => void;
  onPhoneChange?: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onConfirmPasswordChange?: (value: string) => void;
  onLogin?: () => void;
  onRegister?: () => void;
  isLoading: boolean;
  onSwitch: () => void;
  onBack: () => void;
}) {
  const isLogin = props.mode === 'login';

  return (
    <SafeAreaView style={styles.safe}>
      <TopBar title={isLogin ? 'Login' : 'Register'} onBack={props.onBack} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.authContent} keyboardShouldPersistTaps="handled">
          <Text style={styles.authTitle}>{isLogin ? 'Welcome Back' : 'Create Account'}</Text>
          <Text style={styles.authSubtitle}>{isLogin ? 'Login to continue' : 'Fill the details to register'}</Text>

          {!isLogin && (
            <Input icon="person" placeholder="Full Name" value={props.name ?? ''} onChangeText={props.onNameChange} />
          )}
          <Input icon="mail" placeholder="Email" value={props.email} onChangeText={props.onEmailChange} />
          {!isLogin && (
            <Input
              icon="call"
              placeholder="Phone Number"
              value={props.phone ?? ''}
              onChangeText={props.onPhoneChange}
              keyboardType="phone-pad"
            />
          )}
          <Input
            icon="lock-closed"
            placeholder="Password"
            value={props.password}
            onChangeText={props.onPasswordChange}
            secureTextEntry
          />
          {isLogin && __DEV__ && (
            <Pressable
              style={styles.demoLoginBox}
              onPress={() => {
                props.onEmailChange(demoEmail);
                props.onPasswordChange(demoPassword);
              }}>
              <Text style={styles.demoLoginTitle}>Demo Login</Text>
              <Text style={styles.demoLoginText}>Email: {demoEmail}</Text>
              <Text style={styles.demoLoginText}>Password: {demoPassword}</Text>
              <Text style={styles.demoLoginText}>API: {apiBaseUrl}</Text>
            </Pressable>
          )}
          {!isLogin && (
            <Input
              icon="lock-closed"
              placeholder="Confirm Password"
              value={props.confirmPassword ?? ''}
              onChangeText={props.onConfirmPasswordChange}
              secureTextEntry
            />
          )}

          <Pressable
            style={[styles.primaryButton, props.isLoading && styles.disabledButton]}
            onPress={isLogin ? props.onLogin : props.onRegister}
            disabled={props.isLoading}>
            <Text style={styles.primaryButtonText}>
              {props.isLoading ? 'Please wait...' : isLogin ? 'Login' : 'Register'}
            </Text>
          </Pressable>

          <Pressable onPress={props.onSwitch} style={styles.switchAuth}>
            <Text style={styles.switchText}>
              {isLogin ? "Don't have an account? " : 'Already have an account? '}
              <Text style={styles.switchLink}>{isLogin ? 'Sign Up' : 'Login'}</Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function HomeScreen({
  user,
  posts,
  onAdd,
  onOpenPost,
  onSeeAll,
  onTab,
}: {
  user: User | null;
  posts: Post[];
  onAdd: (type: PostType) => void;
  onOpenPost: (post: Post) => void;
  onSeeAll: () => void;
  onTab: (screen: Screen) => void;
}) {
  return (
    <SafeAreaView style={styles.safeBlue}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Hello, {user?.fullName.split(' ')[0] ?? 'Student'}</Text>
          <Text style={styles.headerText}>What are you looking for today?</Text>
        </View>
        <Ionicons name="notifications" size={22} color="white" />
      </View>

      <View style={styles.homePanel}>
        <View style={styles.actionRow}>
          <ActionCard icon="bag-personal-off" color={red} label="Lost Item" onPress={() => onAdd('Lost')} />
          <ActionCard icon="package-variant-closed-check" color={green} label="Found Item" onPress={() => onAdd('Found')} />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Posts</Text>
          <Pressable onPress={onSeeAll}>
            <Text style={styles.linkText}>See all</Text>
          </Pressable>
        </View>

        {posts.map((post) => (
          <PostCard key={post.id} post={post} onPress={() => onOpenPost(post)} />
        ))}
      </View>

      <BottomTabs active="home" onTab={onTab} />
    </SafeAreaView>
  );
}

function AddPostScreen({
  form,
  onChange,
  onBack,
  onSubmit,
  isLoading,
}: {
  form: PostForm;
  onChange: (field: keyof PostForm, value: string) => void;
  onBack: () => void;
  onSubmit: () => void;
  isLoading: boolean;
}) {
  return (
    <SafeAreaView style={styles.safe}>
      <TopBar title="Add New Post" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Type</Text>
        <View style={styles.radioRow}>
          <Radio label="Lost Item" selected={form.type === 'Lost'} onPress={() => onChange('type', 'Lost')} />
          <Radio label="Found Item" selected={form.type === 'Found'} onPress={() => onChange('type', 'Found')} />
        </View>
        <Input icon="cube" placeholder="Item Name" value={form.itemName} onChangeText={(value) => onChange('itemName', value)} />
        <Input icon="pricetag" placeholder="Category" value={form.category} onChangeText={(value) => onChange('category', value)} />
        <Input icon="document-text" placeholder="Description" value={form.description} onChangeText={(value) => onChange('description', value)} />
        <Input icon="location" placeholder="Location" value={form.location} onChangeText={(value) => onChange('location', value)} />
        <Input icon="calendar" placeholder="Date" value={form.date} onChangeText={(value) => onChange('date', value)} />
        <Input
          icon="call"
          placeholder="Phone Number"
          value={form.phone}
          onChangeText={(value) => onChange('phone', value)}
          keyboardType="phone-pad"
        />
        <View style={styles.uploadBox}>
          <Ionicons name="camera" size={30} color={blue} />
          <Text style={styles.uploadText}>Tap to add photo</Text>
        </View>
        <Pressable style={[styles.primaryButton, isLoading && styles.disabledButton]} onPress={onSubmit} disabled={isLoading}>
          <Text style={styles.primaryButtonText}>{isLoading ? 'Posting...' : 'Post'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function PostsScreen({
  title,
  posts,
  filter,
  searchText,
  onFilter,
  onSearch,
  isRefreshing,
  onRefresh,
  onBack,
  onOpenPost,
}: {
  title: string;
  posts: Post[];
  filter: 'All' | PostType;
  searchText: string;
  onFilter: (value: 'All' | PostType) => void;
  onSearch: (value: string) => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  onBack: () => void;
  onOpenPost: (post: Post) => void;
}) {
  return (
    <SafeAreaView style={styles.safe}>
      <TopBar title={title} onBack={onBack} />
      <View style={styles.listContent}>
        <SearchInput value={searchText} onChangeText={onSearch} placeholder="Search items..." />
        <View style={styles.chipRow}>
          {(['All', 'Lost', 'Found'] as const).map((item) => (
            <Pressable key={item} onPress={() => onFilter(item)} style={[styles.chip, filter === item && styles.activeChip]}>
              <Text style={[styles.chipText, filter === item && styles.activeChipText]}>{item}</Text>
            </Pressable>
          ))}
        </View>
        <PostList posts={posts} onOpenPost={onOpenPost} isRefreshing={isRefreshing} onRefresh={onRefresh} />
      </View>
    </SafeAreaView>
  );
}

function SearchScreen({
  posts,
  searchText,
  onSearch,
  onBack,
  onOpenPost,
}: {
  posts: Post[];
  searchText: string;
  onSearch: (value: string) => void;
  onBack: () => void;
  onOpenPost: (post: Post) => void;
}) {
  return (
    <SafeAreaView style={styles.safe}>
      <TopBar title="Search" onBack={onBack} />
      <View style={styles.listContent}>
        <SearchInput value={searchText} onChangeText={onSearch} placeholder="Search" clearable />
        <PostList posts={posts} onOpenPost={onOpenPost} />
      </View>
    </SafeAreaView>
  );
}

function DetailsScreen({ post, onBack }: { post: Post; onBack: () => void }) {
  return (
    <SafeAreaView style={styles.safe}>
      <TopBar title="Post Details" onBack={onBack} />
      <ScrollView>
        <View style={styles.detailImage}>
          <MaterialCommunityIcons name={postIcons[post.imageIcon]} size={108} color={post.type === 'Lost' ? red : green} />
        </View>
        <View style={styles.detailCard}>
          <View style={styles.detailTitleRow}>
            <Text style={styles.detailTitle}>{post.itemName}</Text>
            <Text style={[styles.badge, post.type === 'Found' && styles.foundBadge]}>{post.type}</Text>
          </View>
          <InfoRow icon="pricetag" label="Category" value={post.category} />
          <InfoRow icon="location" label="Location" value={post.location} />
          <InfoRow icon="calendar" label="Date" value={post.date} />
          <InfoRow icon="call" label="Phone" value={post.phone} />
          <Text style={styles.descriptionTitle}>Description</Text>
          <Text style={styles.description}>{post.description}</Text>
          <View style={styles.contactRow}>
            <Pressable style={[styles.contactButton, styles.callButton]} onPress={() => Linking.openURL(`tel:${post.phone}`)}>
              <Ionicons name="call" size={16} color="white" />
              <Text style={styles.contactText}>Call</Text>
            </Pressable>
            <Pressable style={[styles.contactButton, styles.messageButton]} onPress={() => Linking.openURL(`sms:${post.phone}`)}>
              <Ionicons name="chatbubble" size={16} color="white" />
              <Text style={styles.contactText}>Message</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function MyPostsScreen({
  posts,
  onOpenPost,
  onDeletePost,
  onBack,
  onTab,
}: {
  posts: Post[];
  onOpenPost: (post: Post) => void;
  onDeletePost: (post: Post) => void;
  onBack: () => void;
  onTab: (screen: Screen) => void;
}) {
  return (
    <SafeAreaView style={styles.safe}>
      <TopBar title="My Posts" onBack={onBack} />
      <View style={styles.myTabs}>
        <Text style={styles.myTabActive}>Lost ({posts.filter((post) => post.type === 'Lost').length})</Text>
        <Text style={styles.myTab}>Found ({posts.filter((post) => post.type === 'Found').length})</Text>
      </View>
      <View style={styles.listContent}>
        <PostList posts={posts} onOpenPost={onOpenPost} onDeletePost={onDeletePost} showMenu />
      </View>
      <BottomTabs active="myposts" onTab={onTab} />
    </SafeAreaView>
  );
}

function ProfileScreen({
  user,
  postCount,
  onLogout,
  onBack,
  onTab,
}: {
  user: User | null;
  postCount: number;
  onLogout: () => void;
  onBack: () => void;
  onTab: (screen: Screen) => void;
}) {
  return (
    <SafeAreaView style={styles.safe}>
      <TopBar title="Profile" onBack={onBack} />
      <View style={styles.profileContent}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={42} color="white" />
        </View>
        <Text style={styles.profileName}>{user?.fullName ?? 'Student'}</Text>
        <Text style={styles.profileText}>{user?.email}</Text>
        <Text style={styles.profileText}>{user?.phone}</Text>
        <View style={styles.profileStat}>
          <Text style={styles.profileStatNumber}>{postCount}</Text>
          <Text style={styles.profileStatLabel}>My Posts</Text>
        </View>
        <ProfileOption icon="create" label="Edit Profile" />
        <ProfileOption icon="lock-closed" label="Change Password" />
        <ProfileOption icon="clipboard" label="My Posts" onPress={() => onTab('myposts')} />
        <ProfileOption icon="information-circle" label="About Us" />
        <ProfileOption icon="log-out" label="Logout" danger onPress={onLogout} />
      </View>
      <BottomTabs active="profile" onTab={onTab} />
    </SafeAreaView>
  );
}

function PostList({
  posts,
  onOpenPost,
  onDeletePost,
  showMenu,
  isRefreshing,
  onRefresh,
}: {
  posts: Post[];
  onOpenPost: (post: Post) => void;
  onDeletePost?: (post: Post) => void;
  showMenu?: boolean;
  isRefreshing?: boolean;
  onRefresh?: () => void;
}) {
  if (posts.length === 0) {
    return (
      <View style={styles.emptyState}>
        <Ionicons name="search" size={42} color={gray} />
        <Text style={styles.emptyTitle}>No posts found</Text>
        <Text style={styles.emptyText}>Try another search or add a new item post.</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={posts}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <PostCard
          post={item}
          onPress={() => onOpenPost(item)}
          onDelete={onDeletePost ? () => onDeletePost(item) : undefined}
          showMenu={showMenu}
        />
      )}
      contentContainerStyle={styles.postList}
      refreshing={isRefreshing}
      onRefresh={onRefresh}
      showsVerticalScrollIndicator={false}
    />
  );
}

function PostCard({
  post,
  onPress,
  onDelete,
  showMenu,
}: {
  post: Post;
  onPress: () => void;
  onDelete?: () => void;
  showMenu?: boolean;
}) {
  return (
    <Pressable style={styles.postCard} onPress={onPress}>
      <View style={styles.postIconBox}>
        <MaterialCommunityIcons name={postIcons[post.imageIcon]} size={42} color={post.type === 'Lost' ? red : green} />
      </View>
      <View style={styles.postBody}>
        <Text style={styles.postTitle}>{post.itemName}</Text>
        <Text style={styles.postMeta}>
          <Text style={post.type === 'Lost' ? styles.lostText : styles.foundText}>{post.type}</Text>
          {' · '}
          {post.location}
        </Text>
        <Text style={styles.postDate}>{post.date}</Text>
      </View>
      {showMenu && (
        <Pressable onPress={onDelete} hitSlop={10} style={styles.deletePostButton}>
          <Ionicons name="trash-outline" size={20} color={red} />
        </Pressable>
      )}
    </Pressable>
  );
}

function TopBar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={styles.topBar}>
      <Pressable onPress={onBack} hitSlop={12} style={styles.backButton}>
        <Ionicons name="arrow-back" size={24} color="white" />
      </Pressable>
      <Text style={styles.topBarTitle}>{title}</Text>
      <View style={styles.topBarSpacer} />
    </View>
  );
}

function BottomTabs({ active, onTab }: { active: 'home' | 'myposts' | 'profile'; onTab: (screen: Screen) => void }) {
  const tabs = [
    { id: 'home' as const, label: 'Home', icon: 'home', screen: 'home' as Screen },
    { id: 'browse' as const, label: 'Browse', icon: 'search', screen: 'browse' as Screen },
    { id: 'add' as const, label: '', icon: 'add', screen: 'add' as Screen },
    { id: 'myposts' as const, label: 'My Posts', icon: 'clipboard', screen: 'myposts' as Screen },
    { id: 'profile' as const, label: 'Profile', icon: 'person-outline', screen: 'profile' as Screen },
  ];

  return (
    <View style={styles.bottomTabs}>
      {tabs.map((tab) => {
        const isAdd = tab.id === 'add';
        const isActive = active === tab.id;
        return (
          <Pressable
            key={tab.id}
            style={[styles.tabItem, isAdd && styles.addTab]}
            onPress={() => onTab(tab.screen)}>
            <Ionicons name={tab.icon as keyof typeof Ionicons.glyphMap} size={isAdd ? 26 : 21} color={isAdd || isActive ? blue : dark} />
            {tab.label && <Text style={[styles.tabLabel, isActive && styles.activeTabLabel]}>{tab.label}</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}

function ActionCard({ icon, color, label, onPress }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; color: string; label: string; onPress: () => void }) {
  return (
    <Pressable style={styles.actionCard} onPress={onPress}>
      <MaterialCommunityIcons name={icon} size={48} color={color} />
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

function Input(props: {
  icon: keyof typeof Ionicons.glyphMap;
  placeholder: string;
  value: string;
  onChangeText?: (value: string) => void;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
}) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const shouldHideText = props.secureTextEntry && !isPasswordVisible;

  return (
    <View style={styles.inputBox}>
      <Ionicons name={props.icon} size={18} color={blue} />
      <TextInput
        style={styles.input}
        placeholder={props.placeholder}
        placeholderTextColor="#8A8F9C"
        value={props.value}
        onChangeText={props.onChangeText}
        secureTextEntry={shouldHideText}
        keyboardType={props.keyboardType}
        autoCapitalize="none"
      />
      {props.secureTextEntry && (
        <Pressable onPress={() => setIsPasswordVisible((value) => !value)} hitSlop={10}>
          <Ionicons name={isPasswordVisible ? 'eye-off-outline' : 'eye-outline'} size={20} color={gray} />
        </Pressable>
      )}
    </View>
  );
}

function SearchInput({
  value,
  onChangeText,
  placeholder,
  clearable,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  clearable?: boolean;
}) {
  return (
    <View style={styles.searchInput}>
      <Ionicons name="search" size={18} color={gray} />
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor="#8A8F9C"
        value={value}
        onChangeText={onChangeText}
      />
      {clearable && value.length > 0 && (
        <Pressable onPress={() => onChangeText('')}>
          <Ionicons name="close" size={20} color={gray} />
        </Pressable>
      )}
    </View>
  );
}

function Radio({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable style={styles.radioItem} onPress={onPress}>
      <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={18} color={selected ? blue : gray} />
      <Text style={styles.radioLabel}>{label}</Text>
    </Pressable>
  );
}

function InfoRow({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={17} color={dark} />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function ProfileOption({ icon, label, danger, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; danger?: boolean; onPress?: () => void }) {
  return (
    <Pressable style={styles.profileOption} onPress={onPress}>
      <Ionicons name={icon} size={18} color={danger ? red : dark} />
      <Text style={[styles.profileOptionText, danger && styles.dangerText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  app: {
    flex: 1,
    backgroundColor: 'white',
  },
  appLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: blue,
  },
  appLoadingText: {
    color: 'white',
    fontWeight: '800',
    fontSize: 18,
  },
  flex: {
    flex: 1,
  },
  safe: {
    flex: 1,
    backgroundColor: 'white',
  },
  safeBlue: {
    flex: 1,
    backgroundColor: blue,
  },
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 34,
  },
  lockCircle: {
    width: 170,
    height: 170,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashSearchIcon: {
    position: 'absolute',
    right: 8,
    bottom: 18,
  },
  splashTitle: {
    color: 'white',
    fontSize: 22,
    fontWeight: '800',
    marginTop: 22,
  },
  splashText: {
    color: 'white',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 72,
  },
  whiteButton: {
    backgroundColor: 'white',
    width: '100%',
    borderRadius: 28,
    paddingVertical: 16,
    alignItems: 'center',
  },
  whiteButtonText: {
    color: dark,
    fontWeight: '700',
  },
  authContent: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'center',
  },
  authTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: dark,
  },
  authSubtitle: {
    color: gray,
    marginTop: 6,
    marginBottom: 24,
  },
  inputBox: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: '#DDE1EA',
    borderRadius: 10,
    paddingHorizontal: 14,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'white',
  },
  input: {
    flex: 1,
    color: dark,
    fontSize: 14,
  },
  forgotText: {
    color: blue,
    alignSelf: 'flex-end',
    marginBottom: 24,
    fontSize: 13,
    fontWeight: '600',
  },
  primaryButton: {
    backgroundColor: blue,
    borderRadius: 9,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryButtonText: {
    color: 'white',
    fontWeight: '800',
  },
  disabledButton: {
    opacity: 0.65,
  },
  demoLoginBox: {
    borderWidth: 1,
    borderColor: '#B8CCFF',
    borderRadius: 8,
    backgroundColor: '#F4F8FF',
    padding: 12,
    marginBottom: 12,
  },
  demoLoginTitle: {
    color: blue,
    fontWeight: '900',
    marginBottom: 4,
  },
  demoLoginText: {
    color: dark,
    fontSize: 13,
    lineHeight: 19,
  },
  orText: {
    textAlign: 'center',
    color: gray,
    marginVertical: 28,
    fontSize: 13,
  },
  socialRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
  },
  socialButton: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#E5E8EF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  googleText: {
    color: red,
    fontSize: 22,
    fontWeight: '900',
  },
  facebookText: {
    color: blue,
    fontSize: 26,
    fontWeight: '900',
  },
  switchAuth: {
    marginTop: 42,
    alignItems: 'center',
  },
  switchText: {
    color: dark,
    fontSize: 13,
  },
  switchLink: {
    color: blue,
    fontWeight: '800',
  },
  header: {
    minHeight: 170,
    paddingHorizontal: 22,
    paddingTop: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  headerTitle: {
    color: 'white',
    fontSize: 21,
    fontWeight: '800',
  },
  headerText: {
    color: 'white',
    marginTop: 5,
    fontSize: 13,
  },
  homePanel: {
    flex: 1,
    backgroundColor: 'white',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    marginTop: -34,
    paddingHorizontal: 18,
    paddingTop: 20,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 22,
  },
  actionCard: {
    flex: 1,
    height: 112,
    backgroundColor: 'white',
    borderRadius: 8,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  actionLabel: {
    color: dark,
    fontWeight: '800',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    color: dark,
    fontSize: 16,
    fontWeight: '800',
  },
  linkText: {
    color: blue,
    fontWeight: '800',
    fontSize: 13,
  },
  postCard: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  postIconBox: {
    width: 58,
    height: 58,
    borderRadius: 7,
    backgroundColor: light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postBody: {
    flex: 1,
  },
  postTitle: {
    color: dark,
    fontWeight: '800',
    fontSize: 14,
  },
  postMeta: {
    marginTop: 4,
    color: dark,
    fontSize: 12,
  },
  lostText: {
    color: red,
    fontWeight: '800',
  },
  foundText: {
    color: green,
    fontWeight: '800',
  },
  postDate: {
    marginTop: 4,
    color: gray,
    fontSize: 12,
  },
  topBar: {
    height: 58,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: blue,
  },
  backButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    color: 'white',
    fontWeight: '800',
    fontSize: 16,
  },
  topBarSpacer: {
    width: 24,
  },
  formContent: {
    padding: 18,
    paddingBottom: 42,
  },
  label: {
    color: dark,
    fontWeight: '700',
    marginBottom: 10,
  },
  radioRow: {
    flexDirection: 'row',
    gap: 28,
    marginBottom: 16,
  },
  radioItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  radioLabel: {
    color: dark,
    fontSize: 13,
  },
  uploadBox: {
    borderWidth: 1,
    borderColor: '#B8CCFF',
    borderStyle: 'dashed',
    borderRadius: 8,
    minHeight: 86,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
  uploadText: {
    color: gray,
    fontSize: 12,
    marginTop: 6,
  },
  listContent: {
    flex: 1,
    padding: 16,
  },
  searchInput: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#DDE1EA',
    borderRadius: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  chip: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#E5E8EF',
  },
  activeChip: {
    backgroundColor: blue,
    borderColor: blue,
  },
  chipText: {
    color: dark,
    fontWeight: '700',
  },
  activeChipText: {
    color: 'white',
  },
  postList: {
    paddingBottom: 90,
  },
  detailImage: {
    height: 210,
    backgroundColor: '#D8B184',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailCard: {
    backgroundColor: 'white',
    marginTop: -18,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 22,
  },
  detailTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  detailTitle: {
    color: dark,
    fontSize: 21,
    fontWeight: '900',
  },
  badge: {
    color: 'white',
    backgroundColor: red,
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 6,
    overflow: 'hidden',
    fontWeight: '800',
    fontSize: 12,
  },
  foundBadge: {
    backgroundColor: green,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  infoLabel: {
    color: dark,
    width: 85,
    fontWeight: '700',
  },
  infoValue: {
    color: dark,
    flex: 1,
  },
  descriptionTitle: {
    color: dark,
    fontWeight: '900',
    marginTop: 10,
    marginBottom: 8,
  },
  description: {
    color: dark,
    lineHeight: 21,
  },
  contactRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 28,
  },
  contactButton: {
    flex: 1,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  callButton: {
    backgroundColor: green,
  },
  messageButton: {
    backgroundColor: blue,
  },
  contactText: {
    color: 'white',
    fontWeight: '800',
  },
  bottomTabs: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 68,
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#E9ECF3',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingBottom: 6,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 54,
  },
  addTab: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'white',
    elevation: 5,
    marginTop: -24,
  },
  tabLabel: {
    color: dark,
    fontSize: 10,
    marginTop: 3,
  },
  activeTabLabel: {
    color: blue,
    fontWeight: '800',
  },
  myTabs: {
    height: 45,
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECF3',
  },
  myTabActive: {
    flex: 1,
    color: blue,
    textAlign: 'center',
    paddingTop: 14,
    fontWeight: '800',
    borderBottomWidth: 2,
    borderBottomColor: blue,
  },
  myTab: {
    flex: 1,
    color: dark,
    textAlign: 'center',
    paddingTop: 14,
    fontWeight: '700',
  },
  profileContent: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 34,
    paddingHorizontal: 22,
  },
  avatar: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: '#78B7F4',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  profileName: {
    color: dark,
    fontSize: 18,
    fontWeight: '900',
  },
  profileText: {
    color: gray,
    marginTop: 3,
  },
  profileStat: {
    marginTop: 18,
    marginBottom: 8,
    minWidth: 110,
    borderRadius: 8,
    backgroundColor: light,
    alignItems: 'center',
    paddingVertical: 12,
  },
  profileStatNumber: {
    color: blue,
    fontSize: 20,
    fontWeight: '900',
  },
  profileStatLabel: {
    color: gray,
    fontSize: 12,
    marginTop: 2,
  },
  profileOption: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F5',
  },
  profileOptionText: {
    color: dark,
    fontWeight: '600',
  },
  dangerText: {
    color: red,
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 80,
  },
  emptyTitle: {
    color: dark,
    fontWeight: '900',
    fontSize: 17,
    marginTop: 12,
  },
  emptyText: {
    color: gray,
    textAlign: 'center',
    marginTop: 6,
  },
  deletePostButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
  },
});
