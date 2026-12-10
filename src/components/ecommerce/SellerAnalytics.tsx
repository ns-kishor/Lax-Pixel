'use client';

import { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts';
import {
  TrendingUp,
  CheckCircle2,
  Package,
  DollarSign,
  Percent,
  PieChart as PieIcon,
  BarChart3,
  CreditCard,
} from 'lucide-react';
import type { Product } from '@/lib/store';

interface SellerAnalyticsProps {
  stats: {
    productCount: number;
    totalRevenue: number;
    totalSales?: number;
    totalOrders: number;
    pendingOrders: number;
    conversionRate?: number;
  };
  products: Product[];
  orders: any[];
  paymentProofs: any[];
}

const STATUS_COLORS: Record<string, string> = {
  DELIVERED: '#10b981',
  SHIPPED: '#0ea5e9',
  PROCESSING: '#8b5cf6',
  CONFIRMED: '#3b82f6',
  PENDING: '#f59e0b',
  CANCELLED: '#f43f5e',
};

const BAR_COLORS = ['#c5a059', '#1e293b', '#10b981', '#0ea5e9', '#6366f1'];

export function SellerAnalytics({
  stats,
  products,
  orders,
  paymentProofs,
}: SellerAnalyticsProps) {
  const analytics = useMemo(() => {
    const safeOrders = Array.isArray(orders) ? orders : [];
    const safeProducts = Array.isArray(products) ? products : [];
    const safeProofs = Array.isArray(paymentProofs) ? paymentProofs : [];

    const totalOrders = safeOrders.length;
    const deliveredOrders = safeOrders.filter((o) => o.status === 'DELIVERED').length;
    const cancelledOrders = safeOrders.filter((o) => o.status === 'CANCELLED').length;
    const activeOrders = Math.max(0, totalOrders - cancelledOrders);

    const fulfillmentRate = totalOrders > 0 ? Math.round((deliveredOrders / totalOrders) * 100) : 0;
    const cancellationRate = totalOrders > 0 ? Math.round((cancelledOrders / totalOrders) * 100) : 0;
    const avgOrderValue = activeOrders > 0 ? Math.round((stats.totalRevenue || 0) / activeOrders) : 0;

    const totalProducts = safeProducts.length;
    const activeProducts = safeProducts.filter((p) => p.active !== false && p.stock > 0).length;
    const catalogHealthRate = totalProducts > 0 ? Math.round((activeProducts / totalProducts) * 100) : 0;

    // 1. Revenue & Orders over last 7 days
    const dayMap = new Map<string, { date: string; revenue: number; orders: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      dayMap.set(key, { date: label, revenue: 0, orders: 0 });
    }

    for (const o of safeOrders) {
      if (!o.createdAt || o.status === 'CANCELLED') continue;
      const key = new Date(o.createdAt).toISOString().slice(0, 10);
      const entry = dayMap.get(key);
      if (entry) {
        entry.revenue += Number(o.sellerTotal || 0);
        entry.orders += 1;
      }
    }
    const revenueTrend = Array.from(dayMap.values());

    // 2. Order status distribution
    const statusCounts: Record<string, number> = {};
    for (const o of safeOrders) {
      const st = String(o.status || 'PENDING').toUpperCase();
      statusCounts[st] = (statusCounts[st] || 0) + 1;
    }
    const statusBreakdown = Object.entries(statusCounts)
      .map(([name, value]) => ({
        name,
        value,
        percentage: totalOrders > 0 ? Math.round((value / totalOrders) * 100) : 0,
        color: STATUS_COLORS[name] || '#64748b',
      }))
      .sort((a, b) => b.value - a.value);

    // 3. Top performing products by sales / revenue
    const productPerf = new Map<string, { name: string; revenue: number; units: number }>();
    for (const o of safeOrders) {
      if (o.status === 'CANCELLED') continue;
      for (const item of o.items || []) {
        const key = item.productId || item.productName;
        const curr = productPerf.get(key) || {
          name: item.productName || 'Product',
          revenue: 0,
          units: 0,
        };
        curr.revenue += Number(item.price || 0) * Number(item.quantity || 1);
        curr.units += Number(item.quantity || 1);
        productPerf.set(key, curr);
      }
    }

    // Fallback to product.salesCount if no recent order items
    if (productPerf.size === 0 && safeProducts.length > 0) {
      for (const p of safeProducts.slice(0, 5)) {
        productPerf.set(p.id, {
          name: p.name,
          revenue: (p.salesCount || 0) * p.price,
          units: p.salesCount || 0,
        });
      }
    }

    const topProductsRaw = Array.from(productPerf.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
    const totalTopRev = topProductsRaw.reduce((s, p) => s + p.revenue, 0);
    const topProducts = topProductsRaw.map((p, idx) => ({
      ...p,
      shortName: p.name.length > 18 ? p.name.slice(0, 17) + '…' : p.name,
      percentage: totalTopRev > 0 ? Math.round((p.revenue / totalTopRev) * 100) : 0,
      color: BAR_COLORS[idx % BAR_COLORS.length],
    }));

    // 4. Payment method & proof breakdown
    const methodCounts = new Map<string, number>();
    for (const o of safeOrders) {
      const pm = o.paymentMethod || 'cash_on_delivery';
      const label = pm === 'cash_on_delivery' ? 'Cash on Delivery' : pm;
      methodCounts.set(label, (methodCounts.get(label) || 0) + 1);
    }
    const paymentBreakdown = Array.from(methodCounts.entries())
      .map(([name, count]) => ({
        name,
        count,
        percentage: totalOrders > 0 ? Math.round((count / totalOrders) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const verifiedProofs = safeProofs.filter((p) => p.status === 'VERIFIED').length;
    const pendingProofs = safeProofs.filter((p) => p.status === 'PENDING').length;
    const proofVerificationRate =
      safeProofs.length > 0 ? Math.round((verifiedProofs / safeProofs.length) * 100) : 100;

    return {
      totalOrders,
      deliveredOrders,
      fulfillmentRate,
      cancellationRate,
      avgOrderValue,
      totalProducts,
      activeProducts,
      catalogHealthRate,
      revenueTrend,
      statusBreakdown,
      topProducts,
      paymentBreakdown,
      verifiedProofs,
      pendingProofs,
      totalProofs: safeProofs.length,
      proofVerificationRate,
    };
  }, [stats, products, orders, paymentProofs]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-border">
        <div>
          <h2 className="text-lg font-medium tracking-wide flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-primary" /> Store Performance Analytics
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time overview of your revenue, order fulfillment percentages, and top-performing products.
          </p>
        </div>
      </div>

      {/* Top Percentage & KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-card border border-border space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
              Net Revenue
            </span>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <p className="text-2xl font-light">৳ {(stats.totalRevenue || 0).toLocaleString()}</p>
            <span className="text-[11px] font-medium text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded-full">
              Avg ৳{analytics.avgOrderValue.toLocaleString()}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground">
            {stats.totalSales || 0} units sold across {analytics.totalOrders} orders
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-card border border-border space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
              Fulfillment Rate
            </span>
            <div className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-500" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <p className="text-2xl font-light">{analytics.fulfillmentRate}%</p>
            <span className="text-[11px] text-muted-foreground">
              {analytics.deliveredOrders}/{analytics.totalOrders} delivered
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-secondary overflow-hidden">
            <div
              className="h-full rounded-full bg-blue-500 transition-all duration-500"
              style={{ width: `${analytics.fulfillmentRate}%` }}
            />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-card border border-border space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
              Active Catalog Health
            </span>
            <div className="w-7 h-7 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <Package className="w-3.5 h-3.5 text-amber-500" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <p className="text-2xl font-light">{analytics.catalogHealthRate}%</p>
            <span className="text-[11px] text-muted-foreground">
              {analytics.activeProducts}/{analytics.totalProducts} in stock
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-secondary overflow-hidden">
            <div
              className="h-full rounded-full bg-amber-500 transition-all duration-500"
              style={{ width: `${analytics.catalogHealthRate}%` }}
            />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-card border border-border space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
              Proof Verification Rate
            </span>
            <div className="w-7 h-7 rounded-lg bg-purple-500/10 flex items-center justify-center">
              <Percent className="w-3.5 h-3.5 text-purple-500" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <p className="text-2xl font-light">{analytics.proofVerificationRate}%</p>
            <span className="text-[11px] text-muted-foreground">
              {analytics.pendingProofs} pending
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-secondary overflow-hidden">
            <div
              className="h-full rounded-full bg-purple-500 transition-all duration-500"
              style={{ width: `${analytics.proofVerificationRate}%` }}
            />
          </div>
        </div>
      </div>

      {/* Charts Row 1: 7-Day Revenue Trend + Order Status Donut */}
      <div className="grid lg:grid-cols-3 gap-5">
        {/* Revenue Trend Area Chart */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-card border border-border">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-medium flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" /> 7-Day Revenue Trend
              </h3>
              <p className="text-[11px] text-muted-foreground">Daily store earnings in BDT (৳)</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.revenueTrend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="sellerRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#c5a059" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#c5a059" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `৳${v}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  formatter={(value: any) => [`৳${Number(value).toLocaleString()}`, 'Revenue']}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#c5a059"
                  strokeWidth={2.2}
                  fillOpacity={1}
                  fill="url(#sellerRevGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Order Status Breakdown Donut + Percentages */}
        <div className="p-5 rounded-2xl bg-card border border-border flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-medium flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-primary" /> Order Status Share
            </h3>
            <p className="text-[11px] text-muted-foreground mb-3">Percentage distribution by status</p>
          </div>

          {analytics.statusBreakdown.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-muted-foreground py-12">
              No order data available yet
            </div>
          ) : (
            <>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.statusBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={44}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {analytics.statusBreakdown.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                      formatter={(val: any, name: any) => [`${val} orders`, name]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 mt-2">
                {analytics.statusBreakdown.map((s) => (
                  <div key={s.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                      <span className="text-muted-foreground">{s.name}</span>
                    </div>
                    <span className="font-medium">
                      {s.value} <span className="text-muted-foreground font-normal">({s.percentage}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Charts Row 2: Top Products Bar Chart + Payment Methods Share */}
      <div className="grid lg:grid-cols-2 gap-5">
        {/* Top Products */}
        <div className="p-5 rounded-2xl bg-card border border-border">
          <h3 className="text-sm font-medium flex items-center gap-2 mb-1">
            <BarChart3 className="w-4 h-4 text-primary" /> Top Performing Products
          </h3>
          <p className="text-[11px] text-muted-foreground mb-4">Revenue contribution & share percentage</p>

          {analytics.topProducts.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              No product sales recorded yet
            </div>
          ) : (
            <div className="space-y-4">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.topProducts} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" vertical={false} />
                    <XAxis dataKey="shortName" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(v) => `৳${v}`} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                      formatter={(value: any) => [`৳${Number(value).toLocaleString()}`, 'Revenue']}
                    />
                    <Bar dataKey="revenue" radius={[6, 6, 0, 0]}>
                      {analytics.topProducts.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-border/60">
                {analytics.topProducts.map((p) => (
                  <div key={p.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-medium max-w-[210px]">{p.name}</span>
                      <span className="text-muted-foreground">
                        ৳{p.revenue.toLocaleString()} · <strong className="text-foreground">{p.percentage}%</strong>
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-secondary overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${p.percentage}%`, backgroundColor: p.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Payment Method & Cancellation Insights */}
        <div className="p-5 rounded-2xl bg-card border border-border flex flex-col justify-between space-y-5">
          <div>
            <h3 className="text-sm font-medium flex items-center gap-2 mb-1">
              <CreditCard className="w-4 h-4 text-primary" /> Customer Payment Preferences
            </h3>
            <p className="text-[11px] text-muted-foreground mb-4">
              Breakdown of payment methods chosen by your customers
            </p>

            {analytics.paymentBreakdown.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                No payment method data yet
              </div>
            ) : (
              <div className="space-y-3">
                {analytics.paymentBreakdown.map((pm, idx) => (
                  <div key={pm.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">{pm.name}</span>
                      <span className="text-muted-foreground">
                        {pm.count} orders ({pm.percentage}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-secondary overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${pm.percentage}%`,
                          backgroundColor: BAR_COLORS[idx % BAR_COLORS.length],
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cancellation & Conversion Summary */}
          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-border/60">
            <div className="p-3.5 rounded-xl bg-secondary/40 border border-border">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Cancellation Rate</p>
              <p className="text-xl font-light mt-1 text-rose-500">{analytics.cancellationRate}%</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">Lower is healthier</p>
            </div>
            <div className="p-3.5 rounded-xl bg-secondary/40 border border-border">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Est. Conversion</p>
              <p className="text-xl font-light mt-1 text-emerald-500">{stats.conversionRate || 0}%</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">Catalog to sales ratio</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
