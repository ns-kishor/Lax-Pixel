export type SellerPlanKey = 'NORMAL' | 'STANDARD' | 'BUSINESS';

export interface SellerPlanDefinition {
  key: SellerPlanKey;
  name: string;
  durationMonths: number;
  durationLabel: string;
  defaultPrice: number;
  settingKey: string;
  badge?: string;
  features: string[];
}

export const SELLER_PLANS: SellerPlanDefinition[] = [
  {
    key: 'NORMAL',
    name: 'Normal Plan',
    durationMonths: 6,
    durationLabel: '6 Months',
    defaultPrice: 635,
    settingKey: 'seller_plan_normal_price',
    features: [
      'Verified Seller Badge',
      'Standard Storefront & Product Listings',
      'Order & Payment Proof Management',
      '6 Months Active Seller Validity',
    ],
  },
  {
    key: 'STANDARD',
    name: 'Standard Plan',
    durationMonths: 12,
    durationLabel: '12 Months',
    defaultPrice: 850,
    settingKey: 'seller_plan_standard_price',
    badge: 'Popular',
    features: [
      'Everything in Normal Plan',
      'Store Coupon & Promo Management',
      'Official Business License Eligibility',
      '12 Months Active Seller Validity',
    ],
  },
  {
    key: 'BUSINESS',
    name: 'Business Plan',
    durationMonths: 24,
    durationLabel: '24 Months',
    defaultPrice: 1489,
    settingKey: 'seller_plan_business_price',
    badge: 'Best Value',
    features: [
      'Everything in Standard Plan',
      'Priority Account Verification',
      'Custom Storefront Share Link',
      '24 Months Active Seller Validity',
    ],
  },
];

export function resolveSellerPlans(settingsMap: Record<string, string>) {
  return SELLER_PLANS.map((plan) => {
    const raw = settingsMap[plan.settingKey];
    const parsed = raw !== undefined ? parseFloat(raw) : NaN;
    const price = !isNaN(parsed) && parsed >= 0 ? parsed : plan.defaultPrice;
    return {
      ...plan,
      price,
    };
  });
}

export function getSellerPlanDefinition(planType?: string | null): SellerPlanDefinition {
  const upper = String(planType || '').toUpperCase();
  return SELLER_PLANS.find((p) => p.key === upper) || SELLER_PLANS[0];
}
