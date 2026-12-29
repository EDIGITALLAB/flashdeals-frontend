export interface Product {
  id: number;
  name: string;
  description?: string | null;
  category: string;
  brand?: string;
  store: string;
  price: number;
  originalPrice: number;
  discount: number;
  rating: number;
  image: string;
  secondsLeft: number;
  timerString?: string;
  hasExpiry?: boolean;
  couponCode?: string | null;
  dealUrl?: string | null;
  verifiedStore?: boolean;
  verifiedBrand?: boolean;
  featured?: boolean;
  storeTypeLabel?: string;
  storeCity?: string | null;
  storeState?: string | null;
  clicksCount?: number;
}
