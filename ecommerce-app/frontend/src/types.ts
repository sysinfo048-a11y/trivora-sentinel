export interface CustomerReview {
  id: string;
  product_id: string;
  author: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface Product {
  id: string;
  title: string;
  brand: string;
  category: string;
  price: number;
  mrp: number;
  discountPct?: number;
  rating: number;
  reviews: number;
  stock: number;
  tag: string;
  image: string;
  gallery?: string[];
  description?: string;
  specs: string[];
  featured?: boolean;
  customerReviews?: CustomerReview[];
  related?: Product[];
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: "customer" | "admin";
  verified: boolean;
  phone: string;
  createdAt: string;
}

export interface Address {
  id: string;
  label: string;
  recipient: string;
  line1: string;
  city: string;
  postal: string;
  country: string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
}

export interface CartEntry {
  product: Product;
  qty: number;
}

export interface OrderRecord {
  orderId: string;
  userId?: string;
  customerName: string;
  customerEmail?: string;
  address: string;
  shippingMethod?: string;
  paymentMethod: string;
  couponCode?: string;
  discountAmount?: number;
  deliveryFee?: number;
  totalAmount: number;
  items: { id: string; title: string; qty: number; price: number; image?: string }[];
  status: string;
  trackingStage?: string;
  createdAt: string;
}

export interface AdminOverview {
  totalRevenue: number;
  totalOrders: number;
  totalCustomers: number;
  totalProducts: number;
  lowStockCount: number;
  lowStockItems: { id: string; title: string; stock: number }[];
  categoryBreakdown: { category: string; count: number }[];
  revenueSeries: { day: string; revenue: number }[];
}
