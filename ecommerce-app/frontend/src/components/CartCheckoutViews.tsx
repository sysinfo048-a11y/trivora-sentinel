import React, { useState } from "react";
import { CheckCircle2, Minus, Package, Plus, Tag, Trash2, Truck } from "lucide-react";
import type { Address, CartEntry, OrderRecord, User } from "../types";

const STAGES = [
  "Order Placed",
  "Confirmed",
  "Packed",
  "Shipped",
  "Out for Delivery",
  "Delivered",
];

export const OrderTimeline: React.FC<{ stage: string }> = ({ stage }) => {
  const idx = Math.max(1, STAGES.indexOf(stage));
  return (
    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-2">
      {STAGES.map((st, i) => {
        const done = i <= idx;
        return (
          <div
            key={st}
            className={`p-2 rounded-lg border text-center ${
              done
                ? "bg-violet-50 border-violet-300 text-[#5B21B6]"
                : "bg-slate-50 border-slate-200 text-slate-400"
            }`}
          >
            <div className="text-[10px] font-bold uppercase tracking-wide">{st}</div>
          </div>
        );
      })}
    </div>
  );
};

interface CartProps {
  cart: CartEntry[];
  user: User | null;
  addresses: Address[];
  onUpdateQty: (productId: string, delta: number) => void;
  onPlaceOrder: (payload: {
    customerName: string;
    customerEmail: string;
    address: string;
    shippingMethod: string;
    paymentMethod: string;
    promoCode: string;
  }) => Promise<void>;
  onContinueShopping: () => void;
}

export const CartCheckoutView: React.FC<CartProps> = ({
  cart,
  user,
  addresses,
  onUpdateQty,
  onPlaceOrder,
  onContinueShopping,
}) => {
  const [customerName, setCustomerName] = useState(user?.name || "Elena Vance");
  const [customerEmail, setCustomerEmail] = useState(user?.email || "elena@nuve.shop");
  const [address, setAddress] = useState(
    addresses[0]
      ? `${addresses[0].line1}, ${addresses[0].city} ${addresses[0].postal}`
      : "742 Mercer St, SoHo, New York 10012"
  );
  const [shippingMethod, setShippingMethod] = useState("Express Courier");
  const [paymentMethod, setPaymentMethod] = useState("Pay on Delivery / Atelier Invoice");
  const [coupon, setCoupon] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [placing, setPlacing] = useState(false);

  const subtotal = cart.reduce((acc, c) => acc + c.product.price * c.qty, 0);
  const discount = appliedCoupon ? Number((subtotal * 0.2).toFixed(2)) : 0;
  const afterDisc = Math.max(0, subtotal - discount);
  const deliveryFee =
    shippingMethod === "Same-Day Priority" ? 25 : afterDisc >= 150 || shippingMethod === "Standard Free" ? 0 : 15;
  const total = afterDisc + deliveryFee;

  const handleApplyCoupon = () => {
    const up = coupon.trim().toUpperCase();
    if (up === "SAVE20" || up === "NUVE20" || up === "VELORA20") {
      setAppliedCoupon(up);
    } else {
      setAppliedCoupon("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart.length) return;
    setPlacing(true);
    try {
      await onPlaceOrder({
        customerName,
        customerEmail,
        address,
        shippingMethod,
        paymentMethod,
        promoCode: appliedCoupon,
      });
    } finally {
      setPlacing(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4">
        <Package className="w-10 h-10 text-violet-400 mx-auto" />
        <h2 className="text-xl font-bold text-slate-900">Your shopping cart is empty</h2>
        <p className="text-sm text-slate-500">Add curated products from the marketplace to continue to checkout.</p>
        <button
          type="button"
          onClick={onContinueShopping}
          className="px-6 py-2.5 rounded-xl bg-[#6D28D9] text-white text-sm font-semibold cursor-pointer"
        >
          Browse Marketplace
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Cart Items */}
      <div className="lg:col-span-7 space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Shopping Cart ({cart.reduce((a, c) => a + c.qty, 0)} items)</h2>
          <div className="divide-y divide-slate-100">
            {cart.map((entry) => (
              <div key={entry.product.id} className="py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <img
                    src={entry.product.image}
                    alt={entry.product.title}
                    className="w-16 h-20 rounded-xl object-cover bg-slate-100 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#6D28D9]">{entry.product.brand}</div>
                    <div className="text-sm font-bold text-slate-900 truncate">{entry.product.title}</div>
                    <div className="text-sm font-semibold text-slate-700 mt-1">
                      ${(entry.product.price * entry.qty).toFixed(2)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="flex items-center border border-slate-200 rounded-lg">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(entry.product.id, -1)}
                      className="p-1.5 hover:bg-slate-100 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center text-xs font-bold">{entry.qty}</span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(entry.product.id, 1)}
                      className="p-1.5 hover:bg-slate-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateQty(entry.product.id, -entry.qty)}
                    className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Checkout Form & Summary */}
      <form onSubmit={handleSubmit} className="lg:col-span-5 space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Checkout &amp; Delivery</h2>

          {addresses.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-600">Saved Address</div>
              <div className="flex flex-wrap gap-2">
                {addresses.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAddress(`${a.line1}, ${a.city} ${a.postal}`)}
                    className="px-3 py-1.5 rounded-lg bg-violet-50 border border-violet-200 text-xs font-medium text-[#6D28D9] cursor-pointer"
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Recipient Name"
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
              required
            />
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="Email"
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
              required
            />
          </div>

          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Full Delivery Address"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Shipping Method</label>
              <select
                value={shippingMethod}
                onChange={(e) => setShippingMethod(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
              >
                <option value="Express Courier">Express Courier (Free &gt; $150)</option>
                <option value="Standard Free">Standard Free (4-6 days)</option>
                <option value="Same-Day Priority">Same-Day Priority ($25)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
              >
                <option value="Pay on Delivery / Atelier Invoice">Pay on Delivery (No Gateway)</option>
                <option value="Corporate Invoice">Corporate Invoice</option>
                <option value="Store Credit">Store Credit</option>
              </select>
            </div>
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={coupon}
                onChange={(e) => setCoupon(e.target.value)}
                placeholder="Coupon (SAVE20 or NUVE20)"
                className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={handleApplyCoupon}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
            >
              Apply
            </button>
          </div>
          {appliedCoupon && (
            <div className="text-xs text-emerald-700 font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Coupon {appliedCoupon} applied (-20%)!</span>
            </div>
          )}

          <div className="p-4 rounded-xl bg-[#F4F5F8] border border-slate-200 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>${subtotal.toFixed(2)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Coupon Discount</span>
                <span>-${discount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Delivery Charges</span>
              <span>{deliveryFee === 0 ? "Free" : `$${deliveryFee.toFixed(2)}`}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
              <span>Final Total</span>
              <span>${total.toFixed(2)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={placing}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#6D28D9] to-[#4F46E5] hover:from-[#5B21B6] hover:to-[#4338CA] text-white text-sm font-bold shadow-md cursor-pointer disabled:opacity-50"
          >
            {placing ? "Placing Order..." : `Place Order · $${total.toFixed(2)}`}
          </button>
        </div>
      </form>
    </div>
  );
};

export const OrdersTrackingView: React.FC<{ orders: OrderRecord[] }> = ({ orders }) => (
  <div className="space-y-4">
    <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Orders &amp; Live Tracking</h2>
        <p className="text-xs text-slate-500">6-stage fulfillment timeline across all placed orders</p>
      </div>
      <Truck className="w-6 h-6 text-[#6D28D9]" />
    </div>

    {orders.length === 0 ? (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
        No orders placed yet.
      </div>
    ) : (
      orders.map((o) => (
        <div key={o.orderId} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-slate-900">
                Order #{o.orderId} · <span className="text-[#6D28D9]">${Number(o.totalAmount).toFixed(2)}</span>
              </div>
              <div className="text-xs text-slate-500">
                {o.createdAt} · {o.customerName} · {o.address}
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-violet-50 border border-violet-200 text-xs font-bold text-[#6D28D9]">
              {o.trackingStage || o.status}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {o.items.map((it, idx) => (
              <div key={idx} className="px-3 py-1.5 rounded-lg bg-[#F4F5F8] border border-slate-200 text-xs text-slate-700">
                {it.qty}× {it.title} (${Number(it.price).toFixed(2)})
              </div>
            ))}
          </div>

          <OrderTimeline stage={o.trackingStage || o.status} />
        </div>
      ))
    )}
  </div>
);
