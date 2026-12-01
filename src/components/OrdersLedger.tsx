import React from 'react';
import { RefreshCw, CheckCircle2, Clock } from 'lucide-react';
import type { StorefrontOrder } from '../types';

interface OrdersLedgerProps {
  orders: StorefrontOrder[];
  offlineOrders: StorefrontOrder[];
  isOnline: boolean;
  syncing: boolean;
  onSyncOfflineOrders: () => void;
  onBrowseCatalog: () => void;
}

export const OrdersLedger: React.FC<OrdersLedgerProps> = ({
  orders,
  offlineOrders,
  isOnline,
  syncing,
  onSyncOfflineOrders,
  onBrowseCatalog,
}) => {
  const combined = [...offlineOrders, ...orders];

  const formatMoney = (amount: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(amount);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-mono text-slate-500">
            _repo/orders.json · Offline-First Allocation Ledger
          </p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-slate-900">
            Hardware Allocations & Sync Queue
          </h1>
        </div>
        {offlineOrders.length > 0 && (
          <button
            type="button"
            disabled={!isOnline || syncing}
            onClick={onSyncOfflineOrders}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing
              ? 'Syncing Queue...'
              : `Sync ${offlineOrders.length} Queued Order${offlineOrders.length > 1 ? 's' : ''}`}
          </button>
        )}
      </div>

      {combined.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h2 className="text-lg font-semibold text-slate-900">No allocations recorded yet</h2>
          <p className="mt-2 text-sm text-slate-500 max-w-md mx-auto">
            Add Argon Dragon 9 hardware to your bag and complete verification to record an order
            online or in the offline PWA queue.
          </p>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="mt-6 min-h-[44px] px-5 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Explore Hardware Catalog
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-6">Order ID</th>
                  <th className="py-3 px-4">Recipient</th>
                  <th className="py-3 px-4">Hardware Line Items</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-6 text-right">Sync Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {combined.map((order) => (
                  <tr key={order.orderId} className="hover:bg-slate-50/70">
                    <td className="py-4 px-6 font-mono font-medium text-slate-900 whitespace-nowrap">
                      #{order.orderId}
                    </td>
                    <td className="py-4 px-4">
                      <div className="font-medium text-slate-900">{order.customerName}</div>
                      <div className="text-xs text-slate-500">{order.customerEmail}</div>
                    </td>
                    <td className="py-4 px-4 text-slate-600">
                      {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </td>
                    <td className="py-4 px-4 font-mono text-xs uppercase text-slate-600">
                      {order.paymentMethod}
                    </td>
                    <td className="py-4 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatMoney(order.total)}
                    </td>
                    <td className="py-4 px-6 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          order.status === 'Queued Offline'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {order.status === 'Queued Offline' ? (
                          <Clock className="w-3.5 h-3.5" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        {order.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
