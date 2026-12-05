import React, { useEffect, useState } from "react";
import {
  BarChart3,
  Boxes,
  DollarSign,
  Download,
  Edit3,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  Users,
} from "lucide-react";
import { marketApi } from "../api";
import type { AdminOverview, Category, OrderRecord, Product, User } from "../types";

interface Props {
  products: Product[];
  categories: Category[];
  onRefreshCatalog: () => Promise<void>;
  onSignInAdmin: () => void;
  user: User | null;
}

export const AdminDashboardView: React.FC<Props> = ({
  products,
  categories,
  onRefreshCatalog,
  onSignInAdmin,
  user,
}) => {
  const [tab, setTab] = useState<"overview" | "products" | "orders" | "customers" | "categories">("overview");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [stages, setStages] = useState<string[]>([]);
  const [customers, setCustomers] = useState<(User & { ordersCount: number; totalSpent: number })[]>([]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [brand, setBrand] = useState("Nuvé Atelier");
  const [category, setCategory] = useState("Outerwear");
  const [price, setPrice] = useState("199");
  const [mrp, setMrp] = useState("249");
  const [stock, setStock] = useState("20");
  const [image, setImage] = useState("/images/prod-blazer.jpg");
  const [description, setDescription] = useState("");

  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");

  const isAdmin = user?.role === "admin";

  const loadAll = async () => {
    if (!isAdmin) return;
    const [ov, ord, cust] = await Promise.all([
      marketApi.adminOverview(),
      marketApi.adminOrders(),
      marketApi.adminCustomers(),
    ]);
    setOverview(ov);
    setOrders(ord.orders);
    setStages(ord.stages);
    setCustomers(cust);
  };

  useEffect(() => {
    loadAll();
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-4">
        <BarChart3 className="w-10 h-10 text-[#6D28D9] mx-auto" />
        <h2 className="text-xl font-bold text-slate-900">Admin Console Access Required</h2>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Sign in with an administrator account (<code>admin@nuve.shop</code> / <code>Admin123!</code>) to manage inventory, orders, categories, and revenue reports.
        </p>
        <button
          type="button"
          onClick={onSignInAdmin}
          className="px-6 py-2.5 rounded-xl bg-[#6D28D9] text-white text-sm font-semibold cursor-pointer"
        >
          Sign In as Admin
        </button>
      </div>
    );
  }

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title,
      brand,
      category,
      price: Number(price),
      mrp: Number(mrp),
      stock: Number(stock),
      image,
      description,
    };
    if (editingId) {
      await marketApi.adminUpdateProduct(editingId, payload);
    } else {
      await marketApi.adminCreateProduct(payload);
    }
    setEditingId(null);
    setTitle("");
    setDescription("");
    await onRefreshCatalog();
    await loadAll();
  };

  const handleExportCsv = () => {
    const rows = [
      ["OrderId", "Customer", "Email", "Stage", "Total", "CreatedAt"].join(","),
      ...orders.map((o) =>
        [o.orderId, `"${o.customerName}"`, o.customerEmail || "", o.trackingStage || o.status, o.totalAmount, `"${o.createdAt}"`].join(",")
      ),
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nuve-sales-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { k: "overview", label: "Sales Overview" },
            { k: "products", label: `Products & Inventory (${products.length})` },
            { k: "orders", label: `Orders (${orders.length})` },
            { k: "customers", label: `Customers (${customers.length})` },
            { k: "categories", label: `Categories (${categories.length})` },
          ].map((t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => setTab(t.k as typeof tab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                tab === t.k ? "bg-[#6D28D9] text-white" : "bg-[#F4F5F8] text-slate-700 hover:bg-slate-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#6D28D9]" />
          <span>Export Sales Report (CSV)</span>
        </button>
      </div>

      {tab === "overview" && overview && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Total Revenue", val: `$${overview.totalRevenue.toLocaleString()}`, icon: DollarSign, bg: "bg-violet-50 text-[#6D28D9]" },
              { label: "Total Orders", val: String(overview.totalOrders), icon: ShoppingBag, bg: "bg-indigo-50 text-indigo-600" },
              { label: "Customers", val: String(overview.totalCustomers), icon: Users, bg: "bg-emerald-50 text-emerald-600" },
              { label: "Catalog SKUs", val: `${overview.totalProducts} (${overview.lowStockCount} low)`, icon: Boxes, bg: "bg-amber-50 text-amber-600" },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div key={kpi.label} className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
                    <div className="text-2xl font-extrabold text-slate-900 mt-1">{kpi.val}</div>
                  </div>
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${kpi.bg}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="text-sm font-bold text-slate-900">Weekly Revenue Trend</div>
              <div className="grid grid-cols-6 gap-3 items-end h-44 pt-4">
                {overview.revenueSeries.map((pt) => {
                  const maxRev = Math.max(1, ...overview.revenueSeries.map((x) => x.revenue));
                  const pct = Math.max(16, Math.round((pt.revenue / maxRev) * 100));
                  return (
                    <div key={pt.day} className="flex flex-col items-center gap-2 h-full justify-end">
                      <div className="text-[10px] font-semibold text-slate-500">${pt.revenue}</div>
                      <div
                        className="w-full rounded-t-lg bg-gradient-to-t from-[#6D28D9] to-[#8B5CF6]"
                        style={{ height: `${pct}%` }}
                      />
                      <div className="text-xs font-semibold text-slate-600">{pt.day}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="text-sm font-bold text-slate-900">Low Stock Inventory Alerts</div>
              {overview.lowStockItems.length === 0 ? (
                <div className="text-xs text-slate-500">All SKUs have healthy stock levels.</div>
              ) : (
                overview.lowStockItems.map((it) => (
                  <div key={it.id} className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex justify-between text-xs">
                    <span className="font-semibold text-slate-800">{it.title}</span>
                    <span className="font-bold text-amber-700">{it.stock} left</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "products" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleSaveProduct} className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
            <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#6D28D9]" />
              <span>{editingId ? "Edit Product" : "Add New Product"}</span>
            </div>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Product Title" className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs" required />
            <div className="grid grid-cols-2 gap-2">
              <input type="text" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Brand" className="px-3 py-2 rounded-lg border border-slate-200 text-xs" required />
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 text-xs">
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price" className="px-3 py-2 rounded-lg border border-slate-200 text-xs" required />
              <input type="number" step="0.01" value={mrp} onChange={(e) => setMrp(e.target.value)} placeholder="MRP" className="px-3 py-2 rounded-lg border border-slate-200 text-xs" required />
              <input type="number" value={stock} onChange={(e) => setStock(e.target.value)} placeholder="Stock" className="px-3 py-2 rounded-lg border border-slate-200 text-xs" required />
            </div>
            <select value={image} onChange={(e) => setImage(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs">
              <option value="/images/prod-blazer.jpg">Studio Blazer Photo</option>
              <option value="/images/prod-camel.jpg">Camel Jacket Photo</option>
              <option value="/images/prod-cashmere.jpg">Cashmere Knit Photo</option>
              <option value="/images/prod-watch.jpg">Gold Watch Ring Photo</option>
              <option value="/images/prod-bag.jpg">Saddle Bag Photo</option>
              <option value="/images/prod-cuff.jpg">Leather Cuff Photo</option>
            </select>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" rows={2} className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs" />
            <div className="flex gap-2">
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-[#6D28D9] text-white text-xs font-semibold cursor-pointer">
                {editingId ? "Update Product" : "Create Product"}
              </button>
              {editingId && (
                <button type="button" onClick={() => { setEditingId(null); setTitle(""); }} className="px-3 py-2 rounded-xl bg-slate-100 text-xs cursor-pointer">
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Product</th>
                  <th className="py-2">Category</th>
                  <th className="py-2">Price</th>
                  <th className="py-2">Stock</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 font-semibold text-slate-900">{p.title}</td>
                    <td className="py-2.5 text-slate-500">{p.category}</td>
                    <td className="py-2.5 font-bold">${p.price.toFixed(2)}</td>
                    <td className="py-2.5">{p.stock}</td>
                    <td className="py-2.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(p.id);
                          setTitle(p.title);
                          setBrand(p.brand);
                          setCategory(p.category);
                          setPrice(String(p.price));
                          setMrp(String(p.mrp));
                          setStock(String(p.stock));
                          setImage(p.image);
                          setDescription(p.description || "");
                        }}
                        className="p-1 text-indigo-600 hover:bg-indigo-50 rounded cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await marketApi.adminDeleteProduct(p.id);
                          await onRefreshCatalog();
                          await loadAll();
                        }}
                        className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "orders" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          {orders.map((o) => (
            <div key={o.orderId} className="p-4 rounded-xl bg-[#F4F5F8] border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-slate-900">
                  #{o.orderId} · {o.customerName} · ${o.totalAmount.toFixed(2)}
                </div>
                <div className="text-xs text-slate-500">{o.createdAt} · {o.address}</div>
              </div>
              <select
                value={o.trackingStage || o.status}
                onChange={async (e) => {
                  await marketApi.adminUpdateOrderStage(o.orderId, e.target.value);
                  await loadAll();
                }}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#6D28D9]"
              >
                {stages.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}

      {tab === "customers" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2">Name</th>
                <th className="py-2">Email</th>
                <th className="py-2">Role</th>
                <th className="py-2">Orders</th>
                <th className="py-2">Total Spent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customers.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 font-semibold">{c.name}</td>
                  <td className="py-2.5 text-slate-600">{c.email}</td>
                  <td className="py-2.5 uppercase text-[10px] font-bold text-[#6D28D9]">{c.role}</td>
                  <td className="py-2.5">{c.ordersCount}</td>
                  <td className="py-2.5 font-bold">${c.totalSpent.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "categories" && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await marketApi.adminCreateCategory(catName, catDesc);
              setCatName("");
              setCatDesc("");
              await onRefreshCatalog();
            }}
            className="md:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit"
          >
            <div className="text-sm font-bold text-slate-900">Add Category</div>
            <input type="text" value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Category Name" className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs" required />
            <input type="text" value={catDesc} onChange={(e) => setCatDesc(e.target.value)} placeholder="Description" className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs" />
            <button type="submit" className="w-full py-2 rounded-xl bg-[#6D28D9] text-white text-xs font-semibold cursor-pointer">
              Add Category
            </button>
          </form>

          <div className="md:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
            {categories.map((c) => (
              <div key={c.id} className="p-3 rounded-xl bg-[#F4F5F8] border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-[#6D28D9]" />
                    <span>{c.name}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">{c.description}</div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await marketApi.adminDeleteCategory(c.id);
                    await onRefreshCatalog();
                  }}
                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
