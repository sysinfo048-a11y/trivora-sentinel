import React, { useState } from "react";
import { Heart, KeyRound, MapPin, Package, Plus, Trash2, User as UserIcon } from "lucide-react";
import { marketApi } from "../api";
import { OrderTimeline } from "./CartCheckoutViews";
import type { Address, OrderRecord, Product, User } from "../types";

interface Props {
  user: User;
  addresses: Address[];
  orders: OrderRecord[];
  wishlist: Product[];
  recentlyViewed: Product[];
  onUserUpdated: (u: User) => void;
  onRefreshAddresses: () => Promise<void>;
  onAddToCart: (p: Product) => void;
  onOpenProduct: (p: Product) => void;
  onLogout: () => void;
}

export const AccountView: React.FC<Props> = ({
  user,
  addresses,
  orders,
  wishlist,
  recentlyViewed,
  onUserUpdated,
  onRefreshAddresses,
  onAddToCart,
  onOpenProduct,
  onLogout,
}) => {
  const [tab, setTab] = useState<"profile" | "addresses" | "orders" | "wishlist" | "recent" | "password">("profile");
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone || "");
  const [msg, setMsg] = useState<string | null>(null);

  const [addrLabel, setAddrLabel] = useState("Office");
  const [addrLine, setAddrLine] = useState("");
  const [addrCity, setAddrCity] = useState("");
  const [addrPostal, setAddrPostal] = useState("");

  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const u = await marketApi.updateProfile(name, phone);
    onUserUpdated(u);
    setMsg("Profile updated.");
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    await marketApi.addAddress({
      label: addrLabel,
      recipient: user.name,
      line1: addrLine,
      city: addrCity,
      postal: addrPostal,
      country: "United States",
    });
    setAddrLine("");
    setAddrCity("");
    setAddrPostal("");
    await onRefreshAddresses();
  };

  const handleChangePw = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await marketApi.changePassword(curPw, newPw);
      setCurPw("");
      setNewPw("");
      setMsg("Password changed successfully.");
    } catch {
      setMsg("Current password is incorrect.");
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-4 space-y-2 h-fit">
        <div className="p-3 rounded-xl bg-gradient-to-r from-violet-50 to-indigo-50 border border-violet-100 mb-3">
          <div className="text-sm font-bold text-slate-900">{user.name}</div>
          <div className="text-xs text-slate-500">{user.email}</div>
          <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full bg-[#6D28D9] text-white text-[10px] font-semibold uppercase">
            {user.role}
          </span>
        </div>

        {[
          { k: "profile", label: "Profile Info", icon: UserIcon },
          { k: "addresses", label: `Saved Addresses (${addresses.length})`, icon: MapPin },
          { k: "orders", label: `My Orders (${orders.length})`, icon: Package },
          { k: "wishlist", label: `Wishlist (${wishlist.length})`, icon: Heart },
          { k: "recent", label: `Recently Viewed (${recentlyViewed.length})`, icon: Package },
          { k: "password", label: "Password Settings", icon: KeyRound },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.k}
              type="button"
              onClick={() => {
                setMsg(null);
                setTab(item.k as typeof tab);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                tab === item.k
                  ? "bg-[#6D28D9] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onLogout}
          className="w-full mt-3 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold cursor-pointer"
        >
          Sign Out
        </button>
      </div>

      <div className="lg:col-span-9 bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        {msg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
            {msg}
          </div>
        )}

        {tab === "profile" && (
          <form onSubmit={handleSaveProfile} className="space-y-4 max-w-md">
            <h3 className="text-lg font-bold text-slate-900">Edit Profile</h3>
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#6D28D9] text-white text-xs font-semibold cursor-pointer"
            >
              Save Changes
            </button>
          </form>
        )}

        {tab === "addresses" && (
          <div className="space-y-5">
            <h3 className="text-lg font-bold text-slate-900">Saved Addresses</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {addresses.map((a) => (
                <div key={a.id} className="p-4 rounded-xl bg-[#F4F5F8] border border-slate-200 flex justify-between items-start gap-2">
                  <div className="text-xs space-y-0.5">
                    <div className="font-bold text-[#6D28D9] uppercase">{a.label}</div>
                    <div className="font-semibold text-slate-800">{a.recipient}</div>
                    <div className="text-slate-600">{a.line1}</div>
                    <div className="text-slate-500">{a.city} {a.postal}</div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await marketApi.deleteAddress(a.id);
                      await onRefreshAddresses();
                    }}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddAddress} className="p-4 rounded-xl border border-slate-200 space-y-3 max-w-lg">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-[#6D28D9]" />
                <span>Add New Address</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  placeholder="Label (Home / Office)"
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs"
                  required
                />
                <input
                  type="text"
                  value={addrPostal}
                  onChange={(e) => setAddrPostal(e.target.value)}
                  placeholder="Postal Code"
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs"
                  required
                />
              </div>
              <input
                type="text"
                value={addrLine}
                onChange={(e) => setAddrLine(e.target.value)}
                placeholder="Street Address"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
                required
              />
              <input
                type="text"
                value={addrCity}
                onChange={(e) => setAddrCity(e.target.value)}
                placeholder="City / State"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
                required
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#6D28D9] text-white text-xs font-semibold cursor-pointer"
              >
                Save Address
              </button>
            </form>
          </div>
        )}

        {tab === "orders" && (
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-slate-900">My Orders</h3>
            {orders.map((o) => (
              <div key={o.orderId} className="p-4 rounded-xl bg-[#F4F5F8] border border-slate-200 space-y-3">
                <div className="flex justify-between text-sm font-bold">
                  <span>Order #{o.orderId}</span>
                  <span className="text-[#6D28D9]">${Number(o.totalAmount).toFixed(2)}</span>
                </div>
                <div className="text-xs text-slate-500">{o.createdAt} · {o.address}</div>
                <OrderTimeline stage={o.trackingStage || o.status} />
              </div>
            ))}
          </div>
        )}

        {(tab === "wishlist" || tab === "recent") && (
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              {tab === "wishlist" ? "Saved Wishlist" : "Recently Viewed"}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {(tab === "wishlist" ? wishlist : recentlyViewed).map((p) => (
                <div key={p.id} className="p-3 rounded-xl border border-slate-200 space-y-2.5">
                  <button type="button" onClick={() => onOpenProduct(p)} className="w-full aspect-[4/5] rounded-lg overflow-hidden block cursor-pointer">
                    <img src={p.image} alt={p.title} className="w-full h-full object-cover" />
                  </button>
                  <div className="text-xs font-bold text-slate-900 truncate">{p.title}</div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#6D28D9]">${p.price.toFixed(2)}</span>
                    <button
                      type="button"
                      onClick={() => onAddToCart(p)}
                      className="px-3 py-1 rounded-lg bg-[#6D28D9] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Add to Cart
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "password" && (
          <form onSubmit={handleChangePw} className="space-y-4 max-w-md">
            <h3 className="text-lg font-bold text-slate-900">Password Settings</h3>
            <input
              type="password"
              value={curPw}
              onChange={(e) => setCurPw(e.target.value)}
              placeholder="Current Password"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              required
            />
            <input
              type="password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder="New Password (min 6 chars)"
              minLength={6}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              required
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#6D28D9] text-white text-xs font-semibold cursor-pointer"
            >
              Update Password
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
