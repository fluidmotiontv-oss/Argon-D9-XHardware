import React, { useState } from 'react';
import { Minus, Plus, Trash2, X, CheckCircle2, WifiOff } from 'lucide-react';
import type { CartItem, StorefrontOrder } from '../types';
import { ResilientImage } from './ResilientImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  isOnline: boolean;
  activeCollectionId: string;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onOrderCreated: (order: StorefrontOrder, queuedOffline: boolean) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  items,
  isOnline,
  activeCollectionId,
  onUpdateQuantity,
  onRemoveItem,
  onOrderCreated,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'wire' | 'cod' | 'invoice'>('wire');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<StorefrontOrder | null>(null);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const freeShippingThreshold = 1500;
  const shippingFee = items.length === 0 ? 0 : subtotal >= freeShippingThreshold ? 0 : 45;
  const total = subtotal + shippingFee;

  const formatMoney = (amount: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(amount);

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (items.length === 0) return;

    const payload = {
      orderId: `AD9-${Math.floor(10000 + Math.random() * 89999)}`,
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      shippingAddress: shippingAddress.trim(),
      postalCode: postalCode.trim(),
      paymentMethod,
      items: items.map((item) => ({
        productId: item.product.id,
        quantity: item.quantity,
      })),
    };

    if (!payload.customerName || !payload.customerEmail || !payload.shippingAddress || !payload.postalCode) {
      setErrorMessage('Complete all recipient verification fields before submitting.');
      return;
    }

    setSubmitting(true);

    const buildOfflineOrder = (): StorefrontOrder => ({
      orderId: payload.orderId,
      collectionId: activeCollectionId,
      customerName: payload.customerName,
      customerEmail: payload.customerEmail,
      shippingAddress: payload.shippingAddress,
      postalCode: payload.postalCode,
      paymentMethod: payload.paymentMethod,
      items: items.map((i) => ({
        productId: i.product.id,
        sku: i.product.sku,
        name: i.product.name,
        quantity: i.quantity,
        unitPrice: i.product.price,
      })),
      subtotal,
      shippingFee,
      total,
      status: 'Queued Offline',
      createdAt: new Date().toISOString(),
    });

    if (!isOnline) {
      const offlineOrder = buildOfflineOrder();
      setConfirmedOrder(offlineOrder);
      onOrderCreated(offlineOrder, true);
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Unable to submit order.');
      }
      const created = (await res.json()) as StorefrontOrder;
      setConfirmedOrder(created);
      onOrderCreated(created, false);
    } catch (err) {
      // If network drops mid-request, queue offline cleanly
      if (!navigator.onLine) {
        const offlineOrder = buildOfflineOrder();
        setConfirmedOrder(offlineOrder);
        onOrderCreated(offlineOrder, true);
      } else {
        setErrorMessage(err instanceof Error ? err.message : 'Checkout failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setConfirmedOrder(null);
    setErrorMessage(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bag-drawer-title"
    >
      <div className="w-full max-w-lg bg-white h-full flex flex-col border-l border-slate-200 shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="bag-drawer-title" className="text-lg font-semibold text-slate-900">
              Allocation Bag
            </h2>
            <p className="text-xs text-slate-500 font-mono">
              Collection {activeCollectionId.slice(0, 8)} · Free insured shipping over $1,500
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close bag drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {confirmedOrder ? (
            <div className="space-y-5">
              <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-2.5 text-slate-900">
                  {confirmedOrder.status === 'Queued Offline' ? (
                    <WifiOff className="w-5 h-5 text-amber-700" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                  )}
                  <h3 className="text-base font-semibold">
                    Order #{confirmedOrder.orderId} — {confirmedOrder.status}
                  </h3>
                </div>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {confirmedOrder.status === 'Queued Offline'
                    ? 'Network offline. Your hardware allocation is saved in local PWA storage and will sync automatically when connectivity resumes.'
                    : 'Your allocation is persisted in _repo/orders.json and queued for hardware provisioning.'}
                </p>
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Recipient</span>
                  <span className="font-medium text-slate-900">{confirmedOrder.customerName}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Settlement</span>
                  <span className="font-mono text-slate-900 uppercase">
                    {confirmedOrder.paymentMethod}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Total</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatMoney(confirmedOrder.total)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className="w-full min-h-[44px] px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Return to Storefront
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-base font-medium text-slate-900">Your allocation bag is empty</p>
              <p className="mt-1.5 text-sm text-slate-500">
                Select sovereign compute hardware or security modules from the catalog.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="mt-6 min-h-[44px] px-5 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Browse Hardware
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <ul className="divide-y divide-slate-200">
                {items.map((item) => (
                  <li key={item.product.id} className="py-4 first:pt-0 flex gap-4">
                    <div className="w-20 h-20 rounded-lg overflow-hidden bg-slate-100 shrink-0 border border-slate-200">
                      <ResilientImage
                        src={item.product.image}
                        alt={item.product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 truncate">
                          {item.product.name}
                        </h3>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.product.id)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 transition-colors cursor-pointer"
                          aria-label={`Remove ${item.product.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs font-mono text-slate-500">{item.product.sku}</p>
                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center border border-slate-300 rounded-md bg-slate-50">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.product.id, item.quantity - 1)}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-700 hover:text-slate-950 cursor-pointer"
                            aria-label="Decrease item quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-mono font-medium tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.product.id, item.quantity + 1)}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-700 hover:text-slate-950 cursor-pointer"
                            aria-label="Increase item quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                          {formatMoney(item.product.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <form onSubmit={handleSubmitOrder} className="border-t border-slate-200 pt-5 space-y-4">
                <h3 className="text-sm font-semibold text-slate-900">Recipient & Dispatch Verification</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-slate-600">Full Name</span>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Elena Vance"
                      className="mt-1 w-full min-h-[44px] px-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-blue-700"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-600">Dispatch Email</span>
                    <input
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="ops@argon-node.org"
                      className="mt-1 w-full min-h-[44px] px-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-blue-700"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block sm:col-span-2">
                    <span className="text-xs font-medium text-slate-600">Facility Address</span>
                    <input
                      type="text"
                      required
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="410 Sovereign Way, Suite 4B"
                      className="mt-1 w-full min-h-[44px] px-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-blue-700"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-600">Postal Code</span>
                    <input
                      type="text"
                      required
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="94107"
                      className="mt-1 w-full min-h-[44px] px-3 rounded-lg border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:border-blue-700"
                    />
                  </label>
                </div>

                <div>
                  <span className="text-xs font-medium text-slate-600 block mb-1.5">
                    Settlement Method
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                    {(
                      [
                        { id: 'wire', label: 'Wire' },
                        { id: 'cod', label: 'Cash on Delivery' },
                        { id: 'invoice', label: 'Net-30' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPaymentMethod(opt.id)}
                        className={`min-h-[40px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                          paymentMethod === opt.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {errorMessage && (
                  <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {errorMessage}
                  </p>
                )}

                <div className="border-t border-slate-200 pt-4 space-y-1.5 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">{formatMoney(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Insured Freight</span>
                    <span className="font-mono tabular-nums">
                      {shippingFee === 0 ? 'Complimentary' : formatMoney(shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-semibold text-slate-900 pt-1">
                    <span>Total</span>
                    <span className="font-mono tabular-nums">{formatMoney(total)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] px-5 py-3 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'Confirming Allocation...'
                    : isOnline
                      ? 'Confirm Allocation'
                      : 'Queue Order Offline'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
