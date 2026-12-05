import axios from "axios";
import type { Address, AdminOverview, Category, OrderRecord, Product, User } from "./types";

const TOKEN_KEY = "nuve_market_token";

export function getAuthToken(): string {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function setAuthToken(tok: string): void {
  if (tok) localStorage.setItem(TOKEN_KEY, tok);
  else localStorage.removeItem(TOKEN_KEY);
}

const http = axios.create({ baseURL: "/api", timeout: 6000 });

http.interceptors.request.use((cfg) => {
  const tok = getAuthToken();
  if (tok) cfg.headers["Authorization"] = `Bearer ${tok}`;
  return cfg;
});

export const marketApi = {
  getProducts: async (params?: Record<string, string | number | boolean | undefined>) => {
    const { data } = await http.get<{
      ok: boolean;
      items: Product[];
      degraded?: boolean;
      warning?: string | null;
    }>("/products", { params });
    return data;
  },
  getProduct: async (id: string) => {
    const { data } = await http.get<Product>(`/products/${id}`);
    return data;
  },
  postReview: async (id: string, payload: { author: string; rating: number; comment: string }) => {
    const { data } = await http.post(`/products/${id}/reviews`, payload);
    return data;
  },
  getCategories: async () => {
    const { data } = await http.get<{ categories: Category[] }>("/categories");
    return data.categories;
  },
  login: async (email: string, password: string) => {
    const { data } = await http.post<{ ok: boolean; user: User; token: string }>("/auth/login", { email, password });
    setAuthToken(data.token);
    return data.user;
  },
  register: async (name: string, email: string, password: string) => {
    const { data } = await http.post<{ ok: boolean; user: User; token: string; verificationCode: string }>("/auth/register", { name, email, password });
    setAuthToken(data.token);
    return data;
  },
  verifyEmail: async (email: string, code: string) => {
    const { data } = await http.post<{ ok: boolean; verified: boolean }>("/auth/verify-email", { email, code });
    return data;
  },
  forgotPassword: async (email: string) => {
    const { data } = await http.post<{ ok: boolean; resetCode: string; message: string }>("/auth/forgot-password", { email });
    return data;
  },
  resetPassword: async (email: string, code: string, newPassword: string) => {
    const { data } = await http.post<{ ok: boolean }>("/auth/reset-password", { email, code, newPassword });
    return data;
  },
  me: async () => {
    const { data } = await http.get<{ user: User }>("/auth/me");
    return data.user;
  },
  updateProfile: async (name: string, phone: string) => {
    const { data } = await http.patch<{ ok: boolean; user: User }>("/auth/profile", { name, phone });
    return data.user;
  },
  changePassword: async (currentPassword: string, newPassword: string) => {
    const { data } = await http.post<{ ok: boolean }>("/auth/change-password", { currentPassword, newPassword });
    return data;
  },
  getAddresses: async () => {
    const { data } = await http.get<{ addresses: Address[] }>("/addresses");
    return data.addresses;
  },
  addAddress: async (payload: Omit<Address, "id">) => {
    const { data } = await http.post<{ ok: boolean; address: Address }>("/addresses", payload);
    return data.address;
  },
  deleteAddress: async (id: string) => {
    await http.delete(`/addresses/${id}`);
  },
  checkout: async (payload: {
    customerName: string;
    customerEmail?: string;
    address: string;
    shippingMethod: string;
    paymentMethod: string;
    promoCode: string;
    items: { productId: string; qty: number }[];
  }) => {
    const { data } = await http.post<{
      ok: boolean;
      orderId: string;
      subtotal: number;
      discount: number;
      deliveryFee: number;
      totalAmount: number;
    }>("/checkout", payload);
    return data;
  },
  getOrders: async () => {
    const { data } = await http.get<{ orders: OrderRecord[]; stages: string[] }>("/orders");
    return data;
  },
  // Admin endpoints
  adminOverview: async () => {
    const { data } = await http.get<AdminOverview>("/admin/overview");
    return data;
  },
  adminOrders: async () => {
    const { data } = await http.get<{ orders: OrderRecord[]; stages: string[] }>("/admin/orders");
    return data;
  },
  adminUpdateOrderStage: async (orderId: string, trackingStage: string) => {
    const { data } = await http.patch(`/admin/orders/${orderId}/status`, { trackingStage });
    return data;
  },
  adminCustomers: async () => {
    const { data } = await http.get<{ customers: (User & { ordersCount: number; totalSpent: number })[] }>("/admin/customers");
    return data.customers;
  },
  adminCreateProduct: async (payload: Partial<Product>) => {
    const { data } = await http.post("/products", payload);
    return data;
  },
  adminUpdateProduct: async (id: string, payload: Partial<Product>) => {
    const { data } = await http.put(`/products/${id}`, payload);
    return data;
  },
  adminDeleteProduct: async (id: string) => {
    await http.delete(`/products/${id}`);
  },
  adminCreateCategory: async (name: string, description: string) => {
    const { data } = await http.post("/categories", { name, description });
    return data;
  },
  adminDeleteCategory: async (id: string) => {
    await http.delete(`/categories/${id}`);
  },
};
