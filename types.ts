export interface Video {
  id: string;
  youtubeId: string;
  title: string;
  description: string;
  category: string;
  thumbnail: string;
  views: number;
  likesCount?: number;
  commentsCount?: number;
  isLiked?: boolean;
  createdAt: string;
}

export interface Comment {
  id: string;
  userId: string;
  userName: string;
  videoId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface VideoCategory {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
}

export const DEFAULT_VIDEO_CATEGORIES: VideoCategory[] = [
  { id: 'default-sermons', slug: 'Sermons', nameAr: 'العظات', nameEn: 'Sermons', isDefault: true, sortOrder: 1, createdAt: '' },
  { id: 'default-liturgies', slug: 'Liturgies', nameAr: 'القداسات', nameEn: 'Liturgies', isDefault: true, sortOrder: 2, createdAt: '' },
  { id: 'default-bible-study', slug: 'Bible Study', nameAr: 'دراسة الكتاب المقدس', nameEn: 'Bible Study', isDefault: true, sortOrder: 3, createdAt: '' },
  { id: 'default-el-hekaya', slug: 'El Hekaya', nameAr: 'الحكاية و ما فيها', nameEn: 'El Hekaya w Mafiha', isDefault: true, sortOrder: 4, createdAt: '' },
  { id: 'default-youth-meeting', slug: 'Youth Meeting', nameAr: 'اجتماع الشباب', nameEn: 'Youth Meeting', isDefault: true, sortOrder: 5, createdAt: '' },
  { id: 'default-ma3loma', slug: 'Ma3loma', nameAr: 'معلومة ع الماشي', nameEn: 'Ma3loma 3al Mashy', isDefault: true, sortOrder: 6, createdAt: '' },
  { id: 'default-kids', slug: 'Kids', nameAr: 'الأطفال', nameEn: 'Kids', isDefault: true, sortOrder: 7, createdAt: '' },
];

export type Category = string;

export const CATEGORIES: Category[] = ['All', ...DEFAULT_VIDEO_CATEGORIES.map((c) => c.slug)];

export interface User {
  id: string;
  email: string;
  phone?: string;
  name: string;
  role: 'admin' | 'user';
}

export type Language = 'en' | 'ar';
export type Theme = 'light' | 'dark';

export interface Notification {
  id: string;
  type: 'new_video';
  title: string;
  message: string;
  videoTitle?: string;
  videoId?: string;
  read: boolean;
  createdAt: string;
}

export interface ChurchEvent {
  id: string;
  title: string;
  eventDate: string; // ISO date-time string
  createdAt: string;
}
