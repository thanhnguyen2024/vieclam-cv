// Category slug → icon from the single inline-SVG set (Icon.astro).
// Keyed by the slugs seeded in migrations/0002_seed_taxonomy.sql; any new
// category falls back to the briefcase.
import type { IconName } from '../components/Icon.astro';

const CATEGORY_ICONS: Record<string, IconName> = {
  'cong-nghe-thong-tin': 'code',
  'ke-toan-kiem-toan': 'calculator',
  'kinh-doanh-ban-hang': 'trending-up',
  'marketing-truyen-thong': 'megaphone',
  'hanh-chinh-van-phong': 'clipboard',
  'nhan-su': 'users',
  'san-xuat-van-hanh': 'factory',
  'xay-dung': 'hard-hat',
  'logistics-kho-van': 'truck',
  'dich-vu-khach-hang': 'headphones',
  'nha-hang-khach-san-du-lich': 'utensils',
  'ban-le-sieu-thi': 'shopping-cart',
  'giao-duc-dao-tao': 'book-open',
  'y-te-cham-soc-suc-khoe': 'heart-pulse',
  'tai-chinh-ngan-hang-bao-hiem': 'landmark',
  'thiet-ke-sang-tao': 'pen-tool',
  'bat-dong-san': 'home',
  'lao-dong-pho-thong': 'briefcase',
};

export function categoryIcon(slug: string): IconName {
  return CATEGORY_ICONS[slug] ?? 'briefcase';
}
