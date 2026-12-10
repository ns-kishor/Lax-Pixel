'use client';

import { useEffect, useState, useMemo } from 'react';
import { useStore, authHeaders, safeImgSrc, buildSellerShareUrl } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { SellerAnalytics } from './SellerAnalytics';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import {
  Store, DollarSign, Package, Clock, Plus, CheckCircle2,
  XCircle, TrendingUp, Upload, User, MapPin, Phone, Mail, FileText,
  AlertCircle, ShieldCheck, Eye, EyeOff, Loader2, Save, Settings, Check, CreditCard,
  MessageCircle, ExternalLink, HelpCircle, FileCheck, CheckCheck, Filter,
  Share2, Ticket, Power, PowerOff, Trash2, Pencil, Copy, X,
  Award, KeyRound, ChevronLeft, Shield, Sparkles, BarChart3, ShoppingBag
} from 'lucide-react';
import { motion } from 'framer-motion';
import Image from 'next/image';
import type { Product } from '@/lib/store';
import { getSubcategoriesForCategory } from '@/lib/categories';
import { SELLER_PLANS, type SellerPlanKey } from '@/lib/seller-plans';

export interface SellerPaymentConfigItem {
  name: string;
  icon?: string;
  active: boolean;
  accountNumber: string;
  accountType: 'PERSONAL' | 'AGENT' | 'MERCHANT';
  instructions: string;
}

const DEFAULT_METHODS: SellerPaymentConfigItem[] = [
  { name: 'bKash', icon: '/payment-methods/bkash.png', active: true, accountNumber: '', accountType: 'PERSONAL', instructions: '' },
  { name: 'Nagad', icon: '/payment-methods/nagad.png', active: false, accountNumber: '', accountType: 'PERSONAL', instructions: '' },
  { name: 'Rocket', icon: '/payment-methods/rocket.png', active: false, accountNumber: '', accountType: 'PERSONAL', instructions: '' },
  { name: 'Upay', icon: '/payment-methods/upay.png', active: false, accountNumber: '', accountType: 'PERSONAL', instructions: '' },
  { name: 'mCash', icon: '/payment-methods/mcash.webp', active: false, accountNumber: '', accountType: 'PERSONAL', instructions: '' },
  { name: 'GPay', icon: '/payment-methods/gpay.png', active: false, accountNumber: '', accountType: 'PERSONAL', instructions: '' },
  { name: 'Cellfin', icon: '/payment-methods/cellfin.jpg', active: false, accountNumber: '', accountType: 'PERSONAL', instructions: '' },
  { name: 'Mukto-Pay', icon: '/payment-methods/muktopay.webp', active: false, accountNumber: '', accountType: 'PERSONAL', instructions: '' },
  { name: 'Nexus-Pay', icon: '/payment-methods/nexuspay.png', active: false, accountNumber: '', accountType: 'PERSONAL', instructions: '' },
  { name: 'Pathao-Pay', icon: '/payment-methods/pathaopay.png', active: false, accountNumber: '', accountType: 'PERSONAL', instructions: '' },
  { name: 'cash_on_delivery', icon: '/payment-methods/cash_on_delivery.jpg', active: true, accountNumber: '', accountType: 'PERSONAL', instructions: 'Cash on delivery applicable' },
];

export function SellerDashboard() {
  const { user, sellerStats, sellerProducts, sellerOrders, setSellerData, categories, setView, selectProduct, showToast, sellerProfile } = useStore();
  const [approved, setApproved] = useState<boolean>(() => {
    return Boolean(sellerProfile?.approved);
  });
  const [verification, setVerification] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [addProductOpen, setAddProductOpen] = useState(false);
  const [activeSellerTab, setActiveSellerTab] = useState<'products' | 'orders' | 'proofs' | 'coupons' | 'analytics' | 'profile'>('products');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submittingVerification, setSubmittingVerification] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [selectedSellerOrder, setSelectedSellerOrder] = useState<any>(null);

  // Order status & payment proof management state
  const [sellerPaymentProofs, setSellerPaymentProofs] = useState<any[]>([]);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [processingProofId, setProcessingProofId] = useState<string | null>(null);
  const [proofFilter, setProofFilter] = useState<'ALL' | 'PENDING' | 'VERIFIED' | 'REJECTED'>('ALL');
  const [rejectingProofId, setRejectingProofId] = useState<string | null>(null);
  const [rejectNotes, setRejectNotes] = useState('');
  const [statusChangeState, setStatusChangeState] = useState<{ status: string; trackingNumber: string; notes: string }>({
    status: 'PENDING',
    trackingNumber: '',
    notes: '',
  });

  // License System State
  const [licenses, setLicenses] = useState<any[]>([]);
  const [softCopyLicense, setSoftCopyLicense] = useState<any | null>(null);
  const [hardCopyLicense, setHardCopyLicense] = useState<any | null>(null);
  const [licenseFee, setLicenseFee] = useState<number>(1000);
  const [licensePaymentMethods, setLicensePaymentMethods] = useState<any[]>([]);
  const [licenseModalOpen, setLicenseModalOpen] = useState(false);
  const [licenseModalView, setLicenseModalView] = useState<'SELECT' | 'HARD_PAYMENT'>('SELECT');
  const [selectedLicenseMethod, setSelectedLicenseMethod] = useState<any | null>(null);
  const [licenseTrxId, setLicenseTrxId] = useState('');
  const [licenseSenderNum, setLicenseSenderNum] = useState('');
  const [requestingLicense, setRequestingLicense] = useState(false);

  // Delivery verification modal state (for Hard Copy 7-digit code)
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [verificationCodeInput, setVerificationCodeInput] = useState('');
  const [submittingVerifyCode, setSubmittingVerifyCode] = useState(false);

  const [newProduct, setNewProduct] = useState({
    name: '',
    price: '',
    comparePrice: '',
    categoryId: '',
    subcategory: '',
    stock: '',
    description: '',
    tags: '',
    image: '',
    images: '',
    colors: '',
    sizes: '',
    specs: [] as { label: string; value: string }[],
  });

  // Edit & Delete & Toggle Product states
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [updatingProduct, setUpdatingProduct] = useState(false);
  const [uploadingEditImage, setUploadingEditImage] = useState(false);
  const [deleteConfirmProduct, setDeleteConfirmProduct] = useState<any | null>(null);
  const [deletingProduct, setDeletingProduct] = useState(false);
  const [togglingProductId, setTogglingProductId] = useState<string | null>(null);

  const openEditProduct = (p: Product, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingProduct({
      id: p.id,
      name: p.name || '',
      price: String(p.price || ''),
      comparePrice: p.comparePrice ? String(p.comparePrice) : '',
      categoryId: p.categoryId || (p.category?.id || ''),
      subcategory: p.subcategory || '',
      stock: String(p.stock ?? 0),
      description: p.description || '',
      tags: p.tags || '',
      image: p.image || '',
      images: p.images || p.image || '',
      colors: p.colors || '',
      sizes: p.sizes || '',
      active: p.active !== false,
      specs: Array.isArray(p.specs) ? p.specs.map((s: any) => ({ label: s.label || '', value: s.value || '' })) : [],
    });
  };

  const handleEditImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!user || !files || files.length === 0) return;
    setUploadingEditImage(true);
    try {
      const newUrls: string[] = [];
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/upload', {
          method: 'POST',
          headers: { 'x-user-id': user.id },
          body: fd,
        });
        const data = await res.json();
        if (res.ok && data.url) {
          newUrls.push(data.url);
        }
      }
      if (newUrls.length > 0) {
        setEditingProduct((prev: any) => {
          if (!prev) return null;
          const currentList = prev.images ? prev.images.split(',').filter(Boolean) : (prev.image ? [prev.image] : []);
          const merged = [...currentList, ...newUrls];
          return {
            ...prev,
            image: merged[0] || '',
            images: merged.join(','),
          };
        });
        showToast(`${newUrls.length} image(s) uploaded successfully`);
      }
    } catch {
      showToast('Image upload failed', 'error');
    } finally {
      setUploadingEditImage(false);
    }
  };

  const removeEditProductImage = (idx: number) => {
    setEditingProduct((prev: any) => {
      if (!prev) return null;
      const list = prev.images ? prev.images.split(',').filter(Boolean) : (prev.image ? [prev.image] : []);
      list.splice(idx, 1);
      return {
        ...prev,
        image: list[0] || '',
        images: list.join(','),
      };
    });
  };

  const addEditProductSpec = () => {
    setEditingProduct((prev: any) => {
      if (!prev) return null;
      return {
        ...prev,
        specs: [...(prev.specs || []), { label: '', value: '' }],
      };
    });
  };

  const updateEditProductSpec = (idx: number, field: 'label' | 'value', val: string) => {
    setEditingProduct((prev: any) => {
      if (!prev) return null;
      const updated = [...(prev.specs || [])];
      if (updated[idx]) {
        updated[idx] = { ...updated[idx], [field]: val };
      }
      return { ...prev, specs: updated };
    });
  };

  const removeEditProductSpec = (idx: number) => {
    setEditingProduct((prev: any) => {
      if (!prev) return null;
      return {
        ...prev,
        specs: (prev.specs || []).filter((_: any, i: number) => i !== idx),
      };
    });
  };

  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    if (!editingProduct.name.trim() || !editingProduct.price || !editingProduct.categoryId) {
      showToast('Name, price and category are required', 'error');
      return;
    }
    setUpdatingProduct(true);
    try {
      const filteredSpecs = (editingProduct.specs || []).filter((s: any) => s.label.trim() && s.value.trim());
      const primaryImg = editingProduct.image || (editingProduct.images ? editingProduct.images.split(',')[0].trim() : '') || '/products/hero.png';
      const allImages = editingProduct.images || primaryImg;

      const res = await fetch('/api/products', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(useStore.getState),
        },
        body: JSON.stringify({
          id: editingProduct.id,
          name: editingProduct.name.trim(),
          price: parseFloat(editingProduct.price) || 0,
          comparePrice: editingProduct.comparePrice ? parseFloat(editingProduct.comparePrice) : null,
          categoryId: editingProduct.categoryId,
          subcategory: editingProduct.subcategory || null,
          stock: parseInt(editingProduct.stock, 10) || 0,
          description: editingProduct.description || '',
          tags: editingProduct.tags || '',
          colors: editingProduct.colors || '',
          sizes: editingProduct.sizes || '',
          image: primaryImg,
          images: allImages,
          active: editingProduct.active !== false,
          specs: filteredSpecs,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast('Product updated successfully!');
        setEditingProduct(null);
        loadSellerData();
      } else {
        showToast(data.error || 'Failed to update product', 'error');
      }
    } catch {
      showToast('Error updating product', 'error');
    } finally {
      setUpdatingProduct(false);
    }
  };

  const handleToggleProductActive = async (p: Product, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const newActiveState = p.active === false ? true : false;
    setTogglingProductId(p.id);
    try {
      const res = await fetch('/api/products', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(useStore.getState),
        },
        body: JSON.stringify({
          id: p.id,
          active: newActiveState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(newActiveState ? 'Product enabled and visible in store' : 'Product disabled (hidden from store)');
        loadSellerData();
      } else {
        showToast(data.error || 'Failed to update product status', 'error');
      }
    } catch {
      showToast('Error updating product status', 'error');
    } finally {
      setTogglingProductId(null);
    }
  };

  const confirmDeleteProduct = async () => {
    if (!deleteConfirmProduct) return;
    setDeletingProduct(true);
    try {
      const res = await fetch(`/api/products?id=${deleteConfirmProduct.id}`, {
        method: 'DELETE',
        headers: authHeaders(useStore.getState),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'Product deleted successfully');
        setDeleteConfirmProduct(null);
        loadSellerData();
      } else {
        showToast(data.error || 'Failed to delete product', 'error');
      }
    } catch {
      showToast('Error deleting product', 'error');
    } finally {
      setDeletingProduct(false);
    }
  };

  const addProductSpec = () => {
    setNewProduct(prev => ({
      ...prev,
      specs: [...(prev.specs || []), { label: '', value: '' }],
    }));
  };

  const updateProductSpec = (idx: number, field: 'label' | 'value', val: string) => {
    setNewProduct(prev => {
      const updated = [...(prev.specs || [])];
      if (updated[idx]) {
        updated[idx] = { ...updated[idx], [field]: val };
      }
      return { ...prev, specs: updated };
    });
  };

  const removeProductSpec = (idx: number) => {
    setNewProduct(prev => ({
      ...prev,
      specs: (prev.specs || []).filter((_, i) => i !== idx),
    }));
  };

  const [verificationForm, setVerificationForm] = useState({
    businessName: '',
    businessType: 'Retailer',
    businessAddress: '',
    businessCity: '',
    businessCountry: 'Bangladesh',
    nidNumber: '',
    phone: '',
    whatsapp: '',
    email: '',
    website: '',
    description: '',
    paymentMethod: 'bKash',
    transactionId: '',
    senderNumber: '',
  });

  const [storeProfileForm, setStoreProfileForm] = useState({
    companyName: '',
    phone: '',
    whatsapp: '',
    email: '',
    address: '',
    city: '',
    country: 'Bangladesh',
    website: '',
    description: '',
  });

  const [verificationPlans, setVerificationPlans] = useState(
    SELLER_PLANS.map((p) => ({ ...p, price: p.defaultPrice }))
  );
  const [selectedPlan, setSelectedPlan] = useState<SellerPlanKey>('NORMAL');
  const [verificationFee, setVerificationFee] = useState<number>(635);
  const [digitalPaymentMethods, setDigitalPaymentMethods] = useState<any[]>([]);
  const [sellerPaymentMethods, setSellerPaymentMethods] = useState<SellerPaymentConfigItem[]>(DEFAULT_METHODS);
  const [sellerProfileData, setSellerProfileData] = useState<any>(null);

  // Verification fee coupon state
  const [verificationCouponInput, setVerificationCouponInput] = useState('');
  const [checkingVerificationCoupon, setCheckingVerificationCoupon] = useState(false);
  const [appliedVerificationCoupon, setAppliedVerificationCoupon] = useState<{
    code: string;
    discountAmount: number;
  } | null>(null);

  // Seller store product coupons
  const [sellerCoupons, setSellerCoupons] = useState<any[]>([]);
  const [loadingSellerCoupons, setLoadingSellerCoupons] = useState(false);
  const [couponDialogOpen, setCouponDialogOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<any>(null);
  const [couponForm, setCouponForm] = useState({
    code: '',
    discountType: 'PERCENTAGE',
    discountValue: '',
    minOrderAmount: '',
    maxUses: '',
    startDate: '',
    endDate: '',
    active: true,
  });
  const [savingCoupon, setSavingCoupon] = useState(false);

  const shareProfileUrl = useMemo(() => {
    const activeProf = sellerProfileData || sellerProfile;
    return buildSellerShareUrl(user, activeProf, storeProfileForm.companyName || verificationForm.businessName);
  }, [sellerProfileData, sellerProfile, storeProfileForm.companyName, verificationForm.businessName, user]);

  const copyShareProfileLink = () => {
    if (!shareProfileUrl) return;
    navigator.clipboard.writeText(shareProfileUrl);
    showToast('Profile link copied!', 'success');
  };

  const loadSellerCoupons = async () => {
    try {
      setLoadingSellerCoupons(true);
      const res = await fetch('/api/seller/coupons', { headers: authHeaders(useStore.getState) });
      if (res.ok) {
        const d = await res.json();
        setSellerCoupons(d.coupons || []);
      }
    } catch {
      showToast('Failed to load store coupons', 'error');
    } finally {
      setLoadingSellerCoupons(false);
    }
  };

  const applyVerificationCoupon = async () => {
    if (!verificationCouponInput.trim()) return;
    setCheckingVerificationCoupon(true);
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: verificationCouponInput.trim(),
          type: 'SELLER_VERIFICATION',
          subtotal: verificationFee,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        showToast(d.error || 'Invalid verification coupon', 'error');
        return;
      }
      setAppliedVerificationCoupon({
        code: d.coupon.code,
        discountAmount: d.coupon.discountAmount,
      });
      showToast(`Verification coupon '${d.coupon.code}' applied! Saved ৳${d.coupon.discountAmount}`);
    } catch {
      showToast('Failed to validate coupon', 'error');
    } finally {
      setCheckingVerificationCoupon(false);
    }
  };

  const removeVerificationCoupon = () => {
    setAppliedVerificationCoupon(null);
    setVerificationCouponInput('');
    showToast('Coupon removed');
  };

  const openAddCouponDialog = () => {
    setEditingCoupon(null);
    setCouponForm({
      code: '',
      discountType: 'PERCENTAGE',
      discountValue: '',
      minOrderAmount: '',
      maxUses: '',
      startDate: '',
      endDate: '',
      active: true,
    });
    setCouponDialogOpen(true);
  };

  const openEditCouponDialog = (c: any) => {
    setEditingCoupon(c);
    setCouponForm({
      code: c.code,
      discountType: c.discountType,
      discountValue: String(c.discountValue),
      minOrderAmount: String(c.minOrderAmount),
      maxUses: c.maxUses !== null ? String(c.maxUses) : '',
      startDate: c.startDate ? c.startDate.slice(0, 10) : '',
      endDate: c.endDate ? c.endDate.slice(0, 10) : '',
      active: c.active,
    });
    setCouponDialogOpen(true);
  };

  const handleSaveSellerCoupon = async () => {
    if (!couponForm.code.trim()) {
      showToast('Coupon code is required', 'error');
      return;
    }
    const val = parseFloat(couponForm.discountValue);
    if (isNaN(val) || val <= 0) {
      showToast('Please enter a valid positive discount value', 'error');
      return;
    }
    if (couponForm.discountType === 'PERCENTAGE' && val > 100) {
      showToast('Percentage cannot exceed 100', 'error');
      return;
    }

    setSavingCoupon(true);
    try {
      const url = editingCoupon ? `/api/seller/coupons?id=${editingCoupon.id}` : '/api/seller/coupons';
      const method = editingCoupon ? 'PATCH' : 'POST';
      const payload: Record<string, unknown> = {
        code: couponForm.code.trim().toUpperCase(),
        discountType: couponForm.discountType,
        discountValue: val,
        minOrderAmount: parseFloat(couponForm.minOrderAmount) || 0,
        maxUses: couponForm.maxUses ? parseInt(couponForm.maxUses, 10) : null,
        startDate: couponForm.startDate ? new Date(couponForm.startDate).toISOString() : null,
        endDate: couponForm.endDate ? new Date(couponForm.endDate).toISOString() : null,
        active: couponForm.active,
      };

      const res = await fetch(url, {
        method,
        headers: { ...authHeaders(useStore.getState), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const d = await res.json();
      if (!res.ok) {
        showToast(d.error || 'Failed to save coupon', 'error');
        return;
      }

      showToast(editingCoupon ? 'Coupon updated!' : 'Store coupon created!');
      setCouponDialogOpen(false);
      loadSellerCoupons();
    } catch {
      showToast('Failed to save coupon', 'error');
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleDeleteSellerCoupon = async (id: string) => {
    try {
      const res = await fetch(`/api/seller/coupons?id=${id}`, {
        method: 'DELETE',
        headers: authHeaders(useStore.getState),
      });
      if (res.ok) {
        showToast('Coupon deleted');
        loadSellerCoupons();
      } else {
        const d = await res.json();
        showToast(d.error || 'Delete failed', 'error');
      }
    } catch {
      showToast('Failed to delete coupon', 'error');
    }
  };

  const handleToggleSellerCouponActive = async (c: any) => {
    try {
      const res = await fetch(`/api/seller/coupons?id=${c.id}`, {
        method: 'PATCH',
        headers: { ...authHeaders(useStore.getState), 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !c.active }),
      });
      if (res.ok) {
        showToast(c.active ? 'Coupon deactivated' : 'Coupon activated');
        loadSellerCoupons();
      }
    } catch {
      showToast('Failed to toggle coupon status', 'error');
    }
  };

  const loadSellerData = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const res = await fetch('/api/seller', { headers: authHeaders(useStore.getState) });
      if (res.ok) {
        const data = await res.json();
        setSellerData(data);
        setSellerProfileData(data.profile || null);
        if (data.profile) {
          useStore.getState().setSellerProfile(data.profile);
        }
        const isUserSellerApproved = Boolean(data.approved || data.profile?.approved);
        setApproved(isUserSellerApproved);
        setVerification(data.verification || null);
        if (Array.isArray(data.plans) && data.plans.length > 0) {
          setVerificationPlans(data.plans);
          const matchedPlan = data.plans.find((p: any) => p.key === selectedPlan) || data.plans[0];
          if (matchedPlan) setVerificationFee(matchedPlan.price);
        } else if (data.feeAmount !== undefined) {
          setVerificationFee(data.feeAmount);
        }
        if (data.paymentMethods && Array.isArray(data.paymentMethods)) {
          setDigitalPaymentMethods(data.paymentMethods);
        }
        if (data.paymentProofs && Array.isArray(data.paymentProofs)) {
          setSellerPaymentProofs(data.paymentProofs);
        }

        // Initialize seller payment methods config
        const platformMethods = (data.allPaymentMethods && data.allPaymentMethods.length > 0)
          ? data.allPaymentMethods
          : DEFAULT_METHODS;

        let savedConfig: any[] = [];
        if (data.profile?.paymentMethodsConfig) {
          try {
            savedConfig = JSON.parse(data.profile.paymentMethodsConfig);
          } catch {}
        } else if (data.verification?.paymentMethodsData) {
          try {
            savedConfig = JSON.parse(data.verification.paymentMethodsData);
          } catch {}
        }

        const savedMap = new Map((Array.isArray(savedConfig) ? savedConfig : []).map(m => [String(m.name).toLowerCase(), m]));

        const initializedMethods: SellerPaymentConfigItem[] = platformMethods.map((pm: any) => {
          const saved = savedMap.get(String(pm.name).toLowerCase());
          const isCod = ['cash_on_delivery', 'Cash on Delivery', 'COD'].includes(pm.name);
          return {
            name: pm.name,
            icon: pm.icon || `/payment-methods/${pm.name.toLowerCase().replace(/[^a-z0-9]/g, '')}.png`,
            active: saved ? Boolean(saved.active) : (pm.name === 'bKash' || isCod),
            accountNumber: saved?.accountNumber || (isCod ? '' : (data.verification?.phone || user.phone || '')),
            accountType: (saved?.accountType as any) || 'PERSONAL',
            instructions: saved?.instructions || (isCod ? 'Cash on delivery applicable' : ''),
          };
        });

        setSellerPaymentMethods(initializedMethods);

        // Verification Form state
        if (data.verification) {
          setVerificationForm({
            businessName: data.verification.businessName || '',
            businessType: data.verification.businessType || 'Retailer',
            businessAddress: data.verification.businessAddress || '',
            businessCity: data.verification.businessCity || '',
            businessCountry: data.verification.businessCountry || 'Bangladesh',
            nidNumber: data.verification.nidNumber || '',
            phone: data.verification.phone || user.phone || '',
            whatsapp: data.verification.whatsapp || '',
            email: data.verification.email || user.email || '',
            website: data.verification.website || '',
            description: data.verification.description || '',
            paymentMethod: data.verification.paymentMethod || (data.paymentMethods?.[0]?.name ?? 'bKash'),
            transactionId: data.verification.transactionId || '',
            senderNumber: data.verification.senderNumber || '',
          });
        } else {
          setVerificationForm(prev => ({
            ...prev,
            phone: prev.phone || user.phone || '',
            email: prev.email || user.email || '',
          }));
        }

        // Store profile state
        setStoreProfileForm({
          companyName: data.profile?.companyName || data.verification?.businessName || '',
          phone: data.profile?.phone || data.verification?.phone || user.phone || '',
          whatsapp: data.profile?.whatsapp || data.verification?.whatsapp || '',
          email: data.profile?.email || data.verification?.email || user.email || '',
          address: data.profile?.address || data.verification?.businessAddress || '',
          city: data.profile?.city || data.verification?.businessCity || '',
          country: data.profile?.country || data.verification?.businessCountry || 'Bangladesh',
          website: data.profile?.website || data.verification?.website || '',
          description: data.profile?.description || data.verification?.description || '',
        });

        if (isUserSellerApproved) {
          fetchLicenseData();
        }
      }
    } catch (e) {
      console.error('Failed to load seller info:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchLicenseData = async () => {
    try {
      const res = await fetch('/api/seller/license', { headers: authHeaders(useStore.getState) });
      if (res.ok) {
        const data = await res.json();
        setLicenses(data.licenses || []);
        setSoftCopyLicense(data.softCopy || null);
        setHardCopyLicense(data.hardCopy || null);
        if (data.licenseFee) setLicenseFee(data.licenseFee);
        if (data.paymentMethods && Array.isArray(data.paymentMethods)) {
          setLicensePaymentMethods(data.paymentMethods);
          if (data.paymentMethods.length > 0) {
            setSelectedLicenseMethod(data.paymentMethods[0]);
          }
        }
      }
    } catch (e) {
      console.error('Fetch license data error:', e);
    }
  };

  const handleRequestSoftCopy = async () => {
    setRequestingLicense(true);
    try {
      const res = await fetch('/api/seller/license', {
        method: 'POST',
        headers: { ...authHeaders(useStore.getState), 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'SOFT_COPY' }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'Soft copy license request submitted successfully.');
        setLicenseModalOpen(false);
        fetchLicenseData();
      } else {
        showToast(data.error || 'Failed to submit request', 'error');
      }
    } catch {
      showToast('Server error, please try again', 'error');
    } finally {
      setRequestingLicense(false);
    }
  };

  const handleRequestHardCopy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLicenseMethod) {
      showToast('Please select a payment method', 'error');
      return;
    }
    if (!licenseTrxId.trim()) {
      showToast('Transaction ID is required', 'error');
      return;
    }
    if (!licenseSenderNum.trim()) {
      showToast('Sender phone number is required', 'error');
      return;
    }

    setRequestingLicense(true);
    try {
      const res = await fetch('/api/seller/license', {
        method: 'POST',
        headers: { ...authHeaders(useStore.getState), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'HARD_COPY',
          paymentMethod: selectedLicenseMethod.name,
          transactionId: licenseTrxId.trim(),
          senderNumber: licenseSenderNum.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'Hard copy license order submitted successfully.');
        setLicenseModalOpen(false);
        setLicenseTrxId('');
        setLicenseSenderNum('');
        fetchLicenseData();
      } else {
        showToast(data.error || 'Failed to submit request', 'error');
      }
    } catch {
      showToast('Server error, please try again', 'error');
    } finally {
      setRequestingLicense(false);
    }
  };

  const handleVerifyDeliveryCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationCodeInput.trim()) {
      showToast('7-digit verification code is required', 'error');
      return;
    }

    setSubmittingVerifyCode(true);
    try {
      const res = await fetch('/api/seller/license/verify', {
        method: 'POST',
        headers: { ...authHeaders(useStore.getState), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          licenseId: hardCopyLicense?.id,
          verificationCode: verificationCodeInput.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'Congratulations! Your hard copy license has been verified successfully.');
        setVerifyModalOpen(false);
        setVerificationCodeInput('');
        fetchLicenseData();
      } else {
        showToast(data.error || 'Verification code does not match', 'error');
      }
    } catch {
      showToast('Server error, please try again', 'error');
    } finally {
      setSubmittingVerifyCode(false);
    }
  };

  useEffect(() => {
    loadSellerData();
    loadSellerCoupons();
    if (sellerProfile?.approved) {
      fetchLicenseData();
    }
  }, [user?.id]);

  if (!user) {
    return (
      <div className="min-h-screen pt-24 flex items-center justify-center">
        <div className="text-center">
          <Store className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <p className="text-lg font-light">Sign in to access Seller Dashboard</p>
          <Button className="mt-4 bg-foreground text-background text-xs tracking-wider" onClick={() => setView('auth')}>
            Sign In / Register
          </Button>
        </div>
      </div>
    );
  }

  const updateSellerMethod = (index: number, patch: Partial<SellerPaymentConfigItem>) => {
    setSellerPaymentMethods(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], ...patch };
      return copy;
    });
  };

  // Handle Order Status Change by Seller
  const handleUpdateOrderStatus = async (orderId: string, status: string, trackingNumber?: string, notes?: string) => {
    setUpdatingOrderId(orderId);
    try {
      const res = await fetch('/api/seller/orders', {
        method: 'PATCH',
        headers: { ...authHeaders(useStore.getState), 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, status, trackingNumber, notes }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || `Order status updated to ${status}`);
        loadSellerData();
        if (selectedSellerOrder && selectedSellerOrder.id === orderId) {
          setSelectedSellerOrder((prev: any) => ({
            ...prev,
            status,
            trackingNumber: trackingNumber || prev.trackingNumber,
          }));
        }
      } else {
        showToast(data.error || 'Failed to update order status', 'error');
      }
    } catch {
      showToast('Failed to update order status', 'error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Handle Payment Proof Approve or Reject by Seller
  const handlePaymentProofAction = async (proofId: string, action: 'APPROVE' | 'REJECT', notes?: string) => {
    setProcessingProofId(proofId);
    try {
      const res = await fetch('/api/seller/payment-proofs', {
        method: 'PATCH',
        headers: { ...authHeaders(useStore.getState), 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: proofId, action, notes }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || `Payment proof ${action === 'APPROVE' ? 'approved' : 'rejected'}`);
        setRejectingProofId(null);
        setRejectNotes('');
        loadSellerData();
        if (selectedSellerOrder) {
          setSelectedSellerOrder((prev: any) => ({
            ...prev,
            paymentStatus: action === 'APPROVE' ? 'PAID' : 'FAILED',
            paymentProofs: (prev.paymentProofs || []).map((p: any) =>
              p.id === proofId ? { ...p, status: action === 'APPROVE' ? 'VERIFIED' : 'REJECTED' } : p
            ),
          }));
        }
      } else {
        showToast(data.error || 'Failed to update payment proof', 'error');
      }
    } catch {
      showToast('Failed to update payment proof', 'error');
    } finally {
      setProcessingProofId(null);
    }
  };

  // Handle image upload for product (multiple supported)
  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingImage(true);
    try {
      const newUrls: string[] = [];
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/upload', {
          method: 'POST',
          headers: { 'x-user-id': user.id },
          body: fd,
        });
        const data = await res.json();
        if (res.ok && data.url) {
          newUrls.push(data.url);
        }
      }
      if (newUrls.length > 0) {
        setNewProduct(prev => {
          const currentList = prev.images ? prev.images.split(',').filter(Boolean) : (prev.image ? [prev.image] : []);
          const merged = [...currentList, ...newUrls];
          return {
            ...prev,
            image: merged[0] || '',
            images: merged.join(','),
          };
        });
        showToast(`${newUrls.length} image(s) uploaded successfully`);
      }
    } catch {
      showToast('Image upload failed', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const removeProductImage = (idx: number) => {
    setNewProduct(prev => {
      const list = prev.images ? prev.images.split(',').filter(Boolean) : (prev.image ? [prev.image] : []);
      list.splice(idx, 1);
      return {
        ...prev,
        image: list[0] || '',
        images: list.join(','),
      };
    });
  };

  // Submit business verification form
  const handleVerificationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationForm.businessName || !verificationForm.businessType || !verificationForm.phone || !verificationForm.nidNumber || !verificationForm.businessAddress) {
      showToast('Please fill all required business fields', 'error');
      return;
    }

    if (!verificationForm.whatsapp.trim()) {
      showToast('Please enter your WhatsApp number for communication', 'error');
      return;
    }

    if (!verificationForm.email.trim()) {
      showToast('Please enter your contact email address', 'error');
      return;
    }

    const activeMethods = sellerPaymentMethods.filter(m => m.active);
    if (activeMethods.length === 0) {
      showToast('Please select at least one payment method for your products', 'error');
      return;
    }

    for (const m of activeMethods) {
      const isCod = ['cash_on_delivery', 'Cash on Delivery', 'COD'].includes(m.name);
      if (!isCod && !m.accountNumber.trim()) {
        showToast(`Please enter the account number for ${m.name}`, 'error');
        return;
      }
    }

    if (!verificationForm.paymentMethod || !verificationForm.transactionId.trim() || !verificationForm.senderNumber.trim()) {
      showToast('Please select payment method and provide Transaction ID (TrxID) and Sender Phone Number for verification fee', 'error');
      return;
    }

    setSubmittingVerification(true);
    try {
      const res = await fetch('/api/seller/verification', {
        method: 'POST',
        headers: { ...authHeaders(useStore.getState), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...verificationForm,
          planType: selectedPlan,
          couponCode: appliedVerificationCoupon?.code || undefined,
          paymentMethodsData: sellerPaymentMethods,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast('Verification and profile details submitted! Admin will review your account.');
        loadSellerData();
      } else {
        showToast(data.error || 'Submission failed', 'error');
      }
    } catch {
      showToast('Failed to submit verification', 'error');
    } finally {
      setSubmittingVerification(false);
    }
  };

  // Save profile and payment methods (for approved sellers)
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeProfileForm.companyName.trim()) {
      showToast('Store name is required', 'error');
      return;
    }

    const activeMethods = sellerPaymentMethods.filter(m => m.active);
    if (activeMethods.length === 0) {
      showToast('Please enable at least one payment method for your products', 'error');
      return;
    }

    for (const m of activeMethods) {
      const isCod = ['cash_on_delivery', 'Cash on Delivery', 'COD'].includes(m.name);
      if (!isCod && !m.accountNumber.trim()) {
        showToast(`Please enter the account number for ${m.name}`, 'error');
        return;
      }
    }

    setSavingProfile(true);
    try {
      const res = await fetch('/api/seller', {
        method: 'PUT',
        headers: { ...authHeaders(useStore.getState), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...storeProfileForm,
          paymentMethodsConfig: sellerPaymentMethods,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast('Store profile & payment methods saved successfully!');
        loadSellerData();
      } else {
        showToast(data.error || 'Failed to update profile', 'error');
      }
    } catch {
      showToast('Failed to update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const createProduct = async () => {
    if (!approved) {
      showToast('You must be verified by admin before uploading products', 'error');
      return;
    }
    if (!newProduct.name || !newProduct.price || !newProduct.categoryId) {
      showToast('Name, price and category are required', 'error');
      return;
    }
    const filteredSpecs = (newProduct.specs || []).filter(s => s.label.trim() && s.value.trim());
    const primaryImg = newProduct.image || (newProduct.images ? newProduct.images.split(',')[0].trim() : '') || '/products/hero.png';
    const allImages = newProduct.images || primaryImg;

    const res = await fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...newProduct,
        specs: filteredSpecs,
        sellerId: user.id,
        price: parseFloat(newProduct.price) || 0,
        comparePrice: newProduct.comparePrice ? parseFloat(newProduct.comparePrice) : null,
        stock: parseInt(newProduct.stock, 10) || 0,
        image: primaryImg,
        images: allImages,
        colors: newProduct.colors || '',
        sizes: newProduct.sizes || '',
        featured: false,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      showToast('Product created successfully!');
      setAddProductOpen(false);
      setNewProduct({ name: '', price: '', comparePrice: '', categoryId: '', subcategory: '', stock: '', description: '', tags: '', image: '', images: '', colors: '', sizes: '', specs: [] });
      loadSellerData();
    } else {
      showToast(data.error || 'Failed to create product', 'error');
    }
  };

  const stats = sellerStats || {
    productCount: 0,
    totalRevenue: 0,
    totalSales: 0,
    totalOrders: 0,
    pendingOrders: 0,
    conversionRate: 0,
  };

  const statCards = [
    { label: 'Total Revenue', value: `৳ ${(stats.totalRevenue || 0).toLocaleString()}`, icon: DollarSign, color: 'text-green-500' },
    { label: 'Items Sold', value: (stats.totalSales || 0).toLocaleString(), icon: TrendingUp, color: 'text-blue-500' },
    { label: 'Products', value: stats.productCount || 0, icon: Package, color: 'text-purple-500' },
    { label: 'Orders', value: `${stats.totalOrders || 0} (${stats.pendingOrders || 0} Pending)`, icon: Clock, color: 'text-amber-500' },
  ];

  const statusColors: Record<string, string> = {
    PENDING: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
    CONFIRMED: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
    PROCESSING: 'bg-purple-500/10 text-purple-500 border-purple-500/20',
    SHIPPED: 'bg-cyan-500/10 text-cyan-500 border-cyan-500/20',
    DELIVERED: 'bg-green-500/10 text-green-500 border-green-500/20',
    CANCELLED: 'bg-red-500/10 text-red-500 border-red-500/20',
  };

  const proofStatusColors: Record<string, string> = {
    PENDING: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
    VERIFIED: 'bg-green-500/10 text-green-500 border-green-500/20',
    REJECTED: 'bg-red-500/10 text-red-500 border-red-500/20',
  };

  const pendingProofsCount = sellerPaymentProofs.filter(p => p.status === 'PENDING').length;

  const filteredProofs = proofFilter === 'ALL'
    ? sellerPaymentProofs
    : sellerPaymentProofs.filter(p => p.status === proofFilter);

  // Reusable Component: Payment Methods Config List
  const renderPaymentMethodsManager = () => {
    return (
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
          <div>
            <h4 className="text-sm font-medium text-foreground flex items-center gap-2">
              <CreditCard className="w-4 h-4" /> Configure Product Payment Methods
            </h4>
            <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
              Specify how customers can pay for your products. Ensure your account number and type (Personal / Agent) are correct.
            </p>
          </div>
          <Badge variant="secondary" className="self-start sm:self-auto text-[10px] font-mono">
            {sellerPaymentMethods.filter(m => m.active).length} methods active
          </Badge>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 pt-1">
          {sellerPaymentMethods.map((m, idx) => {
            const isCod = ['cash_on_delivery', 'Cash on Delivery', 'COD'].includes(m.name);
            return (
              <div
                key={m.name}
                className={`p-3.5 rounded-xl border transition-all ${
                  m.active
                    ? 'border-foreground/40 bg-background shadow-sm ring-1 ring-foreground/10'
                    : 'border-border bg-secondary/30 opacity-75 hover:opacity-100'
                }`}
              >
                {/* Header row: Icon, Name, and Toggle */}
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {m.icon ? (
                      <div className="w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center shrink-0 bg-secondary/60 border border-border">
                        <img src={m.icon} alt={m.name} className="w-6 h-6 object-contain" />
                      </div>
                    ) : null}
                    <div>
                      <span className="font-semibold text-xs tracking-tight block truncate text-foreground">{m.name}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {isCod ? 'Cash on Delivery' : 'Mobile / Digital Payment'}
                      </span>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer select-none shrink-0">
                    <input
                      type="checkbox"
                      checked={m.active}
                      onChange={e => updateSellerMethod(idx, { active: e.target.checked })}
                      className="w-4 h-4 rounded text-foreground accent-foreground cursor-pointer"
                    />
                    <span className="text-[11px] font-medium text-foreground">
                      {m.active ? 'Active' : 'Inactive'}
                    </span>
                  </label>
                </div>

                {/* Sub-inputs when active */}
                {m.active && (
                  <div className="space-y-2 pt-2 border-t border-border/60">
                    {isCod ? (
                      <p className="text-[11px] text-green-600 dark:text-green-400 font-medium">
                        ✓ Cash on Delivery active (Customer pays cash upon delivery)
                      </p>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <Label className="text-[9px] uppercase tracking-wider text-muted-foreground">
                              Account Number *
                            </Label>
                            <Input
                              required={m.active}
                              value={m.accountNumber}
                              onChange={e => updateSellerMethod(idx, { accountNumber: e.target.value })}
                              placeholder="e.g. 017XXXXXXXX"
                              className="mt-1 h-8 bg-secondary/60 border-border text-xs font-mono"
                            />
                          </div>

                          <div>
                            <Label className="text-[9px] uppercase tracking-wider text-muted-foreground">
                              Account Type *
                            </Label>
                            <select
                              value={m.accountType}
                              onChange={e => updateSellerMethod(idx, { accountType: e.target.value as any })}
                              className="mt-1 h-8 w-full px-2 bg-secondary/60 border border-border rounded-md text-xs font-medium"
                            >
                              <option value="PERSONAL">Personal</option>
                              <option value="AGENT">Agent</option>
                              <option value="MERCHANT">Merchant</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <Label className="text-[9px] uppercase tracking-wider text-muted-foreground">
                            Special Instructions (Optional)
                          </Label>
                          <Input
                            value={m.instructions}
                            onChange={e => updateSellerMethod(idx, { instructions: e.target.value })}
                            placeholder={`e.g. Send money to ${m.name} number...`}
                            className="mt-1 h-8 bg-secondary/60 border-border text-xs"
                          />
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 xl:px-12 2xl:px-16">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-4 pb-6 border-b border-border">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-light tracking-tight">Seller Dashboard</h1>
              {approved ? (
                <Badge className="bg-green-500/10 text-green-600 border border-green-500/20 gap-1.5 py-1 px-2.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> Verified Seller
                </Badge>
              ) : verification?.status === 'PENDING' ? (
                <Badge className="bg-amber-500/10 text-amber-500 border border-amber-500/20 gap-1.5 py-1 px-2.5">
                  <Clock className="w-3.5 h-3.5" /> Verification Pending Review
                </Badge>
              ) : (
                <Badge className="bg-destructive/10 text-destructive border border-destructive/20 gap-1.5 py-1 px-2.5">
                  <AlertCircle className="w-3.5 h-3.5" /> Verification Required
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Store: <span className="text-foreground font-medium">{storeProfileForm.companyName || verificationForm.businessName || user.name}</span> • Manage your exclusive catalog, payment proofs, and customer orders
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {shareProfileUrl && (
              <Button
                variant="outline"
                className="text-xs tracking-wider h-10 px-4 border-foreground/30 hover:border-foreground"
                onClick={copyShareProfileLink}
                title="Copy share profile link"
              >
                <Share2 className="w-4 h-4 mr-2" />
                Share Profile
              </Button>
            )}

            {/* ─── Business License Header Quick Actions ─── */}
            {approved && (
              <div className="flex flex-wrap items-center gap-2">
                {/* Pending State */}
                {hardCopyLicense?.status === 'PENDING' ? (
                  <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs px-3.5 h-10 gap-1.5 flex items-center font-medium shadow-sm">
                    <Clock className="w-3.5 h-3.5 animate-pulse" />
                    <span>Pending (Hard Copy)</span>
                  </Badge>
                ) : softCopyLicense?.status === 'PENDING' && !hardCopyLicense ? (
                  <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs px-3.5 h-10 gap-1.5 flex items-center font-medium shadow-sm">
                    <Clock className="w-3.5 h-3.5 animate-pulse" />
                    <span>Pending (Soft Copy)</span>
                  </Badge>
                ) : null}

                {/* Hard Copy Approved */}
                {hardCopyLicense?.status === 'APPROVED' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {hardCopyLicense.licenseUrl && (
                      <Button
                        variant="outline"
                        className="text-xs tracking-wider h-10 px-4 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 gap-1.5 font-medium shadow-sm"
                        onClick={() => window.open(hardCopyLicense.licenseUrl, '_blank')}
                        title="View your official license"
                      >
                        <ExternalLink className="w-4 h-4" /> View
                      </Button>
                    )}

                    {!hardCopyLicense.isDeliveryVerified ? (
                      <Button
                        className="bg-blue-600 hover:bg-blue-700 text-white text-xs tracking-wider h-10 px-4 gap-1.5 font-medium shadow-sm"
                        onClick={() => {
                          setVerificationCodeInput('');
                          setVerifyModalOpen(true);
                        }}
                        title="Verify with 7-digit code from hard copy certificate"
                      >
                        <KeyRound className="w-4 h-4" /> Verify
                      </Button>
                    ) : (
                      <Badge className="bg-emerald-600 text-white text-xs h-10 px-3.5 gap-1.5 font-medium flex items-center shadow-sm">
                        <ShieldCheck className="w-4 h-4" /> Verified
                      </Badge>
                    )}
                  </div>
                ) : softCopyLicense?.status === 'APPROVED' ? (
                  /* Soft Copy Approved */
                  <div className="flex flex-wrap items-center gap-2">
                    {softCopyLicense.licenseUrl && (
                      <Button
                        variant="outline"
                        className="text-xs tracking-wider h-10 px-4 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 gap-1.5 font-medium shadow-sm"
                        onClick={() => window.open(softCopyLicense.licenseUrl, '_blank')}
                        title="View your soft copy license"
                      >
                        <ExternalLink className="w-4 h-4" /> View
                      </Button>
                    )}

                    {(!hardCopyLicense || hardCopyLicense.status === 'REJECTED') && (
                      <Button
                        variant="outline"
                        className="text-xs tracking-wider h-10 px-4 border-primary/40 text-primary hover:bg-primary/10 gap-1.5 font-medium shadow-sm"
                        onClick={() => {
                          setLicenseModalView('HARD_PAYMENT');
                          setLicenseModalOpen(true);
                        }}
                        title="Order official hard copy certificate"
                      >
                        <Award className="w-4 h-4" /> Get Hard Copy
                      </Button>
                    )}
                  </div>
                ) : (!softCopyLicense && !hardCopyLicense) ? (
                  /* Initial State: No license yet */
                  <Button
                    className="bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 text-xs tracking-wider h-10 px-4 gap-1.5 font-medium shadow-sm"
                    onClick={() => {
                      setLicenseModalView('SELECT');
                      setLicenseModalOpen(true);
                    }}
                  >
                    <Award className="w-4 h-4" /> Get License
                  </Button>
                ) : null}
              </div>
            )}

            {approved ? (
              <Button
                className="bg-foreground text-background text-xs tracking-wider h-10 px-5"
                onClick={() => setAddProductOpen(!addProductOpen)}
              >
                <Plus className="w-4 h-4 mr-2" /> {addProductOpen ? 'Cancel' : 'Add New Product'}
              </Button>
            ) : (
              <Button
                disabled
                className="bg-secondary text-muted-foreground text-xs tracking-wider h-10 px-5 opacity-70"
                title="Complete account verification to upload products"
              >
                <Plus className="w-4 h-4 mr-2" /> Verification Required to Add Products
              </Button>
            )}
          </div>
        </div>

        {/* ─── Verification State Banner (When not approved) ───────────────── */}
        {!approved && !loading && (
          <div className="mb-10">
            {verification?.status === 'PENDING' ? (
              <div className="p-6 rounded-2xl bg-amber-500/5 border border-amber-500/20">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5 text-amber-500" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-base font-medium text-foreground">
                      Verification Request Submitted (Under Review)
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      Your business details and product payment methods have been submitted for admin review. Once approved, you can start uploading products and selling immediately.
                    </p>

                    <div className="mt-4 p-4 rounded-xl bg-secondary/50 border border-border grid sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase">Business Name</span>
                        <span className="font-medium">{verification.businessName}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase">Business Type</span>
                        <span className="font-medium">{verification.businessType}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase">Phone / Mobile</span>
                        <span className="font-mono">{verification.phone}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase">WhatsApp</span>
                        <span className="font-mono text-green-600 dark:text-green-400 font-medium">{verification.whatsapp || '—'}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase">Email</span>
                        <span>{verification.email || user.email}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase">NID / Trade License</span>
                        <span className="font-mono font-medium">{verification.nidNumber}</span>
                      </div>
                      <div className="sm:col-span-3">
                        <span className="text-muted-foreground block text-[10px] uppercase">Address</span>
                        <span>{verification.businessAddress}, {verification.businessCity}, {verification.businessCountry}</span>
                      </div>

                      {/* Display summary of chosen seller payment methods */}
                      <div className="sm:col-span-3 pt-2 border-t border-border/60">
                        <span className="text-muted-foreground block text-[10px] uppercase mb-1.5">Selected Payment Methods For Your Products</span>
                        <div className="flex flex-wrap gap-2">
                          {sellerPaymentMethods.filter(m => m.active).map(m => (
                            <Badge key={m.name} variant="secondary" className="text-[10px] px-2 py-0.5">
                              {m.name} {m.accountType ? `(${m.accountType})` : ''}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      {verification.paymentMethod && (
                        <div className="sm:col-span-3 p-3 rounded-lg bg-background/60 border border-border mt-1 grid sm:grid-cols-3 gap-2">
                          <div>
                            <span className="text-muted-foreground block text-[10px] uppercase">Approval Fee</span>
                            <span className="font-medium text-foreground">{verification.feeAmount ? `৳ ${verification.feeAmount}` : 'Paid'}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground block text-[10px] uppercase">Method</span>
                            <span className="font-medium text-foreground">{verification.paymentMethod}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground block text-[10px] uppercase">TrxID / Sender</span>
                            <span className="font-mono text-foreground">{verification.transactionId || '—'} ({verification.senderNumber || '—'})</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-6 sm:p-8 rounded-2xl bg-secondary/60 border border-border shadow-sm">
                <div className="max-w-4xl">
                  <div className="flex items-center gap-2 mb-2">
                    <ShieldCheck className="w-5 h-5 text-foreground" />
                    <h2 className="text-lg font-medium">Seller Account Verification & Profile Form</h2>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed mb-6">
                    To become a verified seller on Lax Pixel, please complete your contact information, store details, and payment collection methods.
                  </p>

                  {verification?.status === 'REJECTED' && (
                    <div className="mb-6 p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive">
                      <p className="font-semibold mb-1">Previous Application Was Rejected:</p>
                      <p>{verification.rejectReason || 'Provided information was not verified. Please submit with valid details.'}</p>
                    </div>
                  )}

                  <form onSubmit={handleVerificationSubmit} className="space-y-6">
                    {/* 1. Contact Information Section */}
                    <div className="p-5 rounded-xl bg-background border border-border space-y-4">
                      <div className="flex items-center gap-2 pb-2 border-b border-border">
                        <Phone className="w-4 h-4 text-foreground" />
                        <h3 className="text-sm font-medium">1. Seller Contact Information</h3>
                      </div>
                      <div className="grid sm:grid-cols-3 gap-4">
                        <div>
                          <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Mobile Phone Number *</Label>
                          <Input
                            required
                            value={verificationForm.phone}
                            onChange={e => setVerificationForm({ ...verificationForm, phone: e.target.value })}
                            placeholder="e.g. 017XXXXXXXX"
                            className="mt-1.5 h-10 bg-secondary/50 border-border text-xs font-mono"
                          />
                          <p className="text-[10px] text-muted-foreground mt-1">Phone number for direct phone calls</p>
                        </div>

                        <div>
                          <Label className="text-[10px] tracking-wider uppercase text-muted-foreground flex items-center gap-1">
                            <MessageCircle className="w-3 h-3 text-green-500" /> WhatsApp Number *
                          </Label>
                          <Input
                            required
                            value={verificationForm.whatsapp}
                            onChange={e => setVerificationForm({ ...verificationForm, whatsapp: e.target.value })}
                            placeholder="e.g. 017XXXXXXXX"
                            className="mt-1.5 h-10 bg-secondary/50 border-border text-xs font-mono"
                          />
                          <p className="text-[10px] text-muted-foreground mt-1">WhatsApp number for customer and admin chats</p>
                        </div>

                        <div>
                          <Label className="text-[10px] tracking-wider uppercase text-muted-foreground flex items-center gap-1">
                            <Mail className="w-3 h-3" /> Email Address *
                          </Label>
                          <Input
                            required
                            type="email"
                            value={verificationForm.email}
                            onChange={e => setVerificationForm({ ...verificationForm, email: e.target.value })}
                            placeholder="seller@example.com"
                            className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                          />
                          <p className="text-[10px] text-muted-foreground mt-1">Email for notifications and correspondence</p>
                        </div>
                      </div>
                    </div>

                    {/* 2. Business Details Section */}
                    <div className="p-5 rounded-xl bg-background border border-border space-y-4">
                      <div className="flex items-center gap-2 pb-2 border-b border-border">
                        <Store className="w-4 h-4 text-foreground" />
                        <h3 className="text-sm font-medium">2. Store & Business Details</h3>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Business / Store Name *</Label>
                          <Input
                            required
                            value={verificationForm.businessName}
                            onChange={e => setVerificationForm({ ...verificationForm, businessName: e.target.value })}
                            placeholder="e.g. Royal Fashion Boutique"
                            className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                          />
                        </div>
                        <div>
                          <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Business Type *</Label>
                          <select
                            value={verificationForm.businessType}
                            onChange={e => setVerificationForm({ ...verificationForm, businessType: e.target.value })}
                            className="mt-1.5 h-10 w-full px-3 bg-secondary/50 border border-border rounded-md text-xs font-medium"
                          >
                            <option value="Retailer">Retailer</option>
                            <option value="Wholesaler">Wholesaler</option>
                            <option value="Brand / Manufacturer">Brand / Manufacturer</option>
                            <option value="Artisan / Designer">Artisan / Designer</option>
                            <option value="Individual Seller">Individual Seller</option>
                          </select>
                        </div>

                        <div>
                          <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">NID / Trade License / Tax ID *</Label>
                          <Input
                            required
                            value={verificationForm.nidNumber}
                            onChange={e => setVerificationForm({ ...verificationForm, nidNumber: e.target.value })}
                            placeholder="National ID or Trade License #"
                            className="mt-1.5 h-10 bg-secondary/50 border-border text-xs font-mono"
                          />
                        </div>

                        <div>
                          <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Website / Facebook Page (Optional)</Label>
                          <Input
                            value={verificationForm.website}
                            onChange={e => setVerificationForm({ ...verificationForm, website: e.target.value })}
                            placeholder="https://..."
                            className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Full Business / Pickup Address *</Label>
                          <Input
                            required
                            value={verificationForm.businessAddress}
                            onChange={e => setVerificationForm({ ...verificationForm, businessAddress: e.target.value })}
                            placeholder="Shop/Office number, Street, Area"
                            className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                          />
                        </div>

                        <div>
                          <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">City / District *</Label>
                          <Input
                            required
                            value={verificationForm.businessCity}
                            onChange={e => setVerificationForm({ ...verificationForm, businessCity: e.target.value })}
                            placeholder="Dhaka, Chittagong, Sylhet, etc."
                            className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                          />
                        </div>

                        <div>
                          <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Country *</Label>
                          <Input
                            required
                            value={verificationForm.businessCountry}
                            onChange={e => setVerificationForm({ ...verificationForm, businessCountry: e.target.value })}
                            placeholder="Bangladesh"
                            className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Business Description / Bio</Label>
                          <textarea
                            rows={3}
                            value={verificationForm.description}
                            onChange={e => setVerificationForm({ ...verificationForm, description: e.target.value })}
                            placeholder="Tell us about the products you intend to sell, your business background, etc."
                            className="mt-1.5 w-full p-3 bg-secondary/50 border border-border rounded-md text-xs resize-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* 3. Product Payment Methods Section */}
                    <div className="p-5 rounded-xl bg-background border border-border">
                      {renderPaymentMethodsManager()}
                    </div>

                    {/* 4. Choose Verification Plan & Pay Approval Fee */}
                    <div className="p-5 rounded-xl bg-background border border-border space-y-5">
                      <div className="pb-2 border-b border-border">
                        <h3 className="text-sm font-medium text-foreground">4. Choose Seller Verification Plan</h3>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          Select a verification plan with your preferred active validity period before submitting payment.
                        </p>
                      </div>

                      <div className="grid sm:grid-cols-3 gap-3.5">
                        {verificationPlans.map((plan) => {
                          const isSelected = selectedPlan === plan.key;
                          return (
                            <button
                              key={plan.key}
                              type="button"
                              onClick={() => {
                                setSelectedPlan(plan.key);
                                setVerificationFee(plan.price);
                                setAppliedVerificationCoupon(null);
                              }}
                              className={`p-4 rounded-xl border-2 text-left transition-all flex flex-col justify-between relative ${
                                isSelected
                                  ? 'border-primary bg-primary/5 shadow-sm'
                                  : 'border-border bg-secondary/30 hover:border-muted-foreground/40'
                              }`}
                            >
                              {plan.badge && (
                                <span className="absolute top-0 right-0 bg-primary text-primary-foreground text-[9px] font-bold px-2.5 py-0.5 rounded-bl-lg uppercase tracking-wider">
                                  {plan.badge}
                                </span>
                              )}
                              <div>
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <span className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                    {plan.name}
                                  </span>
                                </div>
                                <div className="flex items-baseline gap-1.5 mb-2">
                                  <span className="text-2xl font-bold text-primary">৳ {plan.price}</span>
                                  <span className="text-[11px] font-medium text-muted-foreground">
                                    / {plan.durationLabel}
                                  </span>
                                </div>
                                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-background border border-border text-[10px] font-medium text-foreground mb-3">
                                  <Clock className="w-3 h-3 text-primary" /> Validity: {plan.durationLabel}
                                </div>
                                <ul className="space-y-1.5 text-[11px] text-muted-foreground">
                                  {plan.features.map((feat, fIdx) => (
                                    <li key={fIdx} className="flex items-start gap-1.5">
                                      <Check className="w-3.5 h-3.5 text-green-500 shrink-0 mt-0.5" />
                                      <span>{feat}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                              <div className="mt-4 pt-2.5 border-t border-border/60 flex items-center justify-between text-[11px] font-semibold">
                                <span className={isSelected ? 'text-primary' : 'text-muted-foreground'}>
                                  {isSelected ? '✓ Selected Plan' : 'Select Plan'}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-border">
                        <div>
                          <h4 className="text-sm font-medium text-foreground">5. Platform Verification & Approval Fee Payment</h4>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            Pay the selected plan fee and enter the Transaction ID and sender phone number below.
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {appliedVerificationCoupon ? (
                            <div className="text-right">
                              <span className="text-xs text-muted-foreground line-through mr-1.5">৳ {verificationFee}</span>
                              <Badge className="bg-green-500/10 text-green-600 border border-green-500/30 text-sm font-bold">
                                ৳ {Math.max(0, verificationFee - appliedVerificationCoupon.discountAmount)}
                              </Badge>
                            </div>
                          ) : (
                            <div className="px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 font-semibold text-sm self-start sm:self-auto shrink-0">
                              Payable Fee: ৳ {verificationFee}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Coupon input for verification fee */}
                      <div className="p-3 rounded-lg bg-secondary/50 border border-border space-y-2">
                        <Label className="text-[10px] tracking-wider uppercase text-muted-foreground flex items-center gap-1.5">
                          <Ticket className="w-3.5 h-3.5" /> Verification Fee Coupon
                        </Label>
                        {appliedVerificationCoupon ? (
                          <div className="flex items-center justify-between p-2 rounded-md bg-green-500/10 border border-green-500/30">
                            <span className="text-xs font-mono font-medium text-green-700 dark:text-green-300">
                              ✓ {appliedVerificationCoupon.code} (-৳{appliedVerificationCoupon.discountAmount})
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={removeVerificationCoupon}
                              className="text-xs h-7 px-2 text-destructive hover:bg-destructive/10"
                            >
                              Remove
                            </Button>
                          </div>
                        ) : (
                          <div className="flex gap-2">
                            <Input
                              value={verificationCouponInput}
                              onChange={e => setVerificationCouponInput(e.target.value.toUpperCase())}
                              placeholder="Enter coupon code..."
                              className="h-9 bg-background border-border text-xs font-mono uppercase"
                            />
                            <Button
                              type="button"
                              size="sm"
                              disabled={checkingVerificationCoupon || !verificationCouponInput.trim()}
                              onClick={applyVerificationCoupon}
                              className="h-9 px-4 text-xs shrink-0"
                            >
                              {checkingVerificationCoupon ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Apply'}
                            </Button>
                          </div>
                        )}
                      </div>

                      {/* Payment Method Selector Grid */}
                      <div className="space-y-2 mb-4">
                        <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Select Admin Fee Payment Method *</Label>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                          {digitalPaymentMethods.map((m) => {
                            const isSelected = verificationForm.paymentMethod === m.name;
                            return (
                              <button
                                key={m.id || m.name}
                                type="button"
                                onClick={() => setVerificationForm({ ...verificationForm, paymentMethod: m.name })}
                                className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all text-center ${
                                  isSelected
                                    ? 'border-foreground bg-secondary ring-1 ring-foreground'
                                    : 'border-border bg-card hover:border-muted-foreground/40'
                                }`}
                              >
                                {m.icon && (
                                  <div className="w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center shrink-0">
                                    <img src={m.icon} alt={m.name} className="w-full h-full object-contain" />
                                  </div>
                                )}
                                <span className="text-[11px] font-medium leading-tight">{m.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Selected Method Instructions */}
                      {(() => {
                        const activeMethod = digitalPaymentMethods.find(m => m.name === verificationForm.paymentMethod);
                        return activeMethod?.instructions ? (
                          <div className="p-3 rounded-lg bg-secondary/80 border border-border text-xs text-muted-foreground mb-4">
                            <p className="font-medium text-foreground mb-1">{activeMethod.name} Payment Instructions:</p>
                            <p className="leading-relaxed">{activeMethod.instructions}</p>
                          </div>
                        ) : null;
                      })()}

                      {/* TrxID & Sender Phone Number inputs */}
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">
                            Transaction ID (TrxID) *
                          </Label>
                          <Input
                            required
                            value={verificationForm.transactionId}
                            onChange={e => setVerificationForm({ ...verificationForm, transactionId: e.target.value })}
                            placeholder="e.g. 9J8B7C6D5E"
                            className="mt-1.5 h-10 bg-secondary/50 border-border font-mono text-xs uppercase"
                          />
                          <p className="text-[10px] text-muted-foreground mt-1">Enter the Transaction ID received after payment</p>
                        </div>
                        <div>
                          <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">
                            Sender Phone Number *
                          </Label>
                          <Input
                            required
                            value={verificationForm.senderNumber}
                            onChange={e => setVerificationForm({ ...verificationForm, senderNumber: e.target.value })}
                            placeholder="e.g. 017XXXXXXXX"
                            className="mt-1.5 h-10 bg-secondary/50 border-border font-mono text-xs"
                          />
                          <p className="text-[10px] text-muted-foreground mt-1">Phone number from which you paid the fee</p>
                        </div>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      disabled={submittingVerification}
                      className="bg-foreground text-background text-xs tracking-wider h-11 px-8 rounded-lg mt-2"
                    >
                      {submittingVerification ? (
                        <span className="flex items-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin" /> Submitting...
                        </span>
                      ) : (
                        'Submit Verification & Profile to Admin'
                      )}
                    </Button>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── Official Business License Status Banner ───────────────────────── */}
        {approved && (
          <div className="mb-8 p-5 sm:p-6 rounded-2xl bg-secondary/40 border border-border/80 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none" />
            
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                  <Award className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h3 className="text-base font-semibold tracking-wide">Official Merchant & Business License</h3>
                    {hardCopyLicense?.isDeliveryVerified ? (
                      <Badge className="bg-emerald-600 text-white text-[10px] h-5 px-2 gap-1 font-medium flex items-center">
                        <ShieldCheck className="w-3 h-3" /> Fully Verified Merchant
                      </Badge>
                    ) : hardCopyLicense?.status === 'APPROVED' ? (
                      <Badge className="bg-blue-600 text-white text-[10px] h-5 px-2 gap-1 font-medium flex items-center">
                        <Sparkles className="w-3 h-3" /> Hard Copy Approved
                      </Badge>
                    ) : softCopyLicense?.status === 'APPROVED' ? (
                      <Badge className="bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-[10px] h-5 px-2 gap-1 font-medium flex items-center">
                        <CheckCircle2 className="w-3 h-3" /> Soft Copy Active
                      </Badge>
                    ) : (hardCopyLicense?.status === 'PENDING' || softCopyLicense?.status === 'PENDING') ? (
                      <Badge className="bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[10px] h-5 px-2 gap-1 font-medium flex items-center">
                        <Clock className="w-3 h-3 animate-pulse" /> Under Review
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] h-5 px-2 text-muted-foreground border-border">
                        License Optional
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground max-w-2xl leading-relaxed">
                    Obtain an official business license to maximize customer trust and credibility on Lax Pixel.
                    Digital soft copy is completely free. Physical hard copy delivered via courier requires certification fee.
                  </p>

                  {/* Active Licenses List */}
                  <div className="flex flex-wrap items-center gap-4 mt-3">
                    {softCopyLicense && (
                      <div className="flex items-center gap-2 text-xs bg-background/60 border border-border/60 px-3 py-1.5 rounded-lg">
                        <span className="text-muted-foreground">Soft Copy:</span>
                        <span className={`font-medium ${softCopyLicense.status === 'APPROVED' ? 'text-emerald-600 dark:text-emerald-400' : softCopyLicense.status === 'PENDING' ? 'text-amber-500' : 'text-rose-500'}`}>
                          {softCopyLicense.status === 'APPROVED' ? 'Approved' : softCopyLicense.status === 'PENDING' ? 'Pending' : 'Rejected'}
                        </span>
                        {softCopyLicense.licenseUrl && softCopyLicense.status === 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => window.open(softCopyLicense.licenseUrl, '_blank')}
                            className="text-primary hover:underline font-medium inline-flex items-center gap-1 ml-1"
                          >
                            <Eye className="w-3 h-3" /> View
                          </button>
                        )}
                      </div>
                    )}

                    {hardCopyLicense && (
                      <div className="flex items-center gap-2 text-xs bg-background/60 border border-border/60 px-3 py-1.5 rounded-lg">
                        <span className="text-muted-foreground">Hard Copy:</span>
                        <span className={`font-medium ${hardCopyLicense.status === 'APPROVED' ? 'text-emerald-600 dark:text-emerald-400' : hardCopyLicense.status === 'PENDING' ? 'text-amber-500' : 'text-rose-500'}`}>
                          {hardCopyLicense.status === 'APPROVED' ? 'Approved' : hardCopyLicense.status === 'PENDING' ? 'Pending' : 'Rejected'}
                        </span>
                        {hardCopyLicense.licenseUrl && hardCopyLicense.status === 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => window.open(hardCopyLicense.licenseUrl, '_blank')}
                            className="text-primary hover:underline font-medium inline-flex items-center gap-1 ml-1"
                          >
                            <Eye className="w-3 h-3" /> View
                          </button>
                        )}
                        {hardCopyLicense.status === 'APPROVED' && (
                          hardCopyLicense.isDeliveryVerified ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1 ml-1">
                              <ShieldCheck className="w-3.5 h-3.5" /> Verified
                            </span>
                          ) : (
                            <Button
                              size="sm"
                              className="h-6 text-[10px] px-2 bg-blue-600 hover:bg-blue-700 text-white ml-1 gap-1"
                              onClick={() => {
                                setVerificationCodeInput('');
                                setVerifyModalOpen(true);
                              }}
                            >
                              <KeyRound className="w-3 h-3" /> Verify Code
                            </Button>
                          )
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* When no soft copy or hard copy is requested yet */}
                {!softCopyLicense && !hardCopyLicense && (
                  <Button
                    className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs tracking-wider h-10 px-5 gap-2 font-medium shadow-sm"
                    onClick={() => {
                      setLicenseModalView('SELECT');
                      setLicenseModalOpen(true);
                    }}
                  >
                    <Award className="w-4 h-4" /> Get License
                  </Button>
                )}

                {/* If soft copy is pending */}
                {softCopyLicense?.status === 'PENDING' && !hardCopyLicense && (
                  <Button
                    disabled
                    variant="outline"
                    className="border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs tracking-wider h-10 px-5 gap-2 font-medium"
                  >
                    <Clock className="w-4 h-4 animate-pulse" /> Pending (Under Review)
                  </Button>
                )}

                {/* If soft copy is approved, can view soft copy and order hard copy */}
                {softCopyLicense?.status === 'APPROVED' && !hardCopyLicense && (
                  <>
                    {softCopyLicense.licenseUrl && (
                      <Button
                        variant="outline"
                        className="text-xs tracking-wider h-10 px-4 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 gap-1.5 font-medium"
                        onClick={() => window.open(softCopyLicense.licenseUrl, '_blank')}
                      >
                        <ExternalLink className="w-4 h-4" /> View License
                      </Button>
                    )}
                    <Button
                      className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs tracking-wider h-10 px-4 gap-1.5 font-medium shadow-sm"
                      onClick={() => {
                        setLicenseModalView('HARD_PAYMENT');
                        setLicenseModalOpen(true);
                      }}
                    >
                      <Award className="w-4 h-4" /> Get Hard Copy
                    </Button>
                  </>
                )}

                {/* If hard copy is pending */}
                {hardCopyLicense?.status === 'PENDING' && (
                  <Button
                    disabled
                    variant="outline"
                    className="border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs tracking-wider h-10 px-5 gap-2 font-medium"
                  >
                    <Clock className="w-4 h-4 animate-pulse" /> Pending (Hard Copy Review)
                  </Button>
                )}

                {/* If hard copy is approved */}
                {hardCopyLicense?.status === 'APPROVED' && (
                  <div className="flex flex-wrap items-center gap-2">
                    {hardCopyLicense.licenseUrl && (
                      <Button
                        variant="outline"
                        className="text-xs tracking-wider h-10 px-4 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 gap-1.5 font-medium"
                        onClick={() => window.open(hardCopyLicense.licenseUrl, '_blank')}
                      >
                        <ExternalLink className="w-4 h-4" /> View
                      </Button>
                    )}
                    {!hardCopyLicense.isDeliveryVerified ? (
                      <Button
                        className="bg-blue-600 hover:bg-blue-700 text-white text-xs tracking-wider h-10 px-4 gap-1.5 font-medium shadow-sm"
                        onClick={() => {
                          setVerificationCodeInput('');
                          setVerifyModalOpen(true);
                        }}
                      >
                        <KeyRound className="w-4 h-4" /> Verify
                      </Button>
                    ) : (
                      <Badge className="bg-emerald-600 text-white text-xs h-10 px-4 gap-1.5 font-medium flex items-center shadow-sm">
                        <ShieldCheck className="w-4 h-4" /> Verified
                      </Badge>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ─── Seller Personal Stats ───────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {statCards.map((s, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="p-5 rounded-xl bg-secondary/60 border border-border/80"
            >
              <div className="flex items-center justify-between">
                <s.icon className={`w-5 h-5 ${s.color}`} />
                <span className="text-[10px] text-muted-foreground uppercase tracking-widest">My Store</span>
              </div>
              <p className="text-2xl font-light mt-3">{s.value}</p>
              <p className="text-[10px] tracking-wider uppercase text-muted-foreground mt-1">{s.label}</p>
            </motion.div>
          ))}
        </div>

        {/* ─── Add Product Modal Form ──────────────────────────────────────── */}
        {addProductOpen && approved && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mb-8 p-6 rounded-2xl bg-secondary/80 border border-border shadow-sm"
          >
            <h3 className="text-sm font-medium tracking-wide mb-5 flex items-center gap-2">
              <Plus className="w-4 h-4" /> Add Product Under Your Store
            </h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Product Name *</Label>
                <Input
                  value={newProduct.name}
                  onChange={e => setNewProduct({ ...newProduct, name: e.target.value })}
                  placeholder="e.g. Handmade Silk Scarf"
                  className="mt-1.5 h-10 bg-background border-border text-sm"
                />
              </div>

              <div>
                <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Category *</Label>
                <select
                  value={newProduct.categoryId}
                  onChange={e => setNewProduct({ ...newProduct, categoryId: e.target.value, subcategory: '' })}
                  className="mt-1.5 h-10 w-full px-3 bg-background border border-border rounded-md text-sm"
                >
                  <option value="">Select Category...</option>
                  {(categories || []).map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              {/* Subcategory selector when Category has subcategories */}
              {(() => {
                const selectedCat = (categories || []).find(c => c.id === newProduct.categoryId);
                const subcats = getSubcategoriesForCategory(selectedCat?.slug || selectedCat?.name);
                if (subcats.length === 0) return null;
                return (
                  <div className="sm:col-span-2 p-3.5 rounded-xl bg-background/80 border border-primary/30">
                    <div className="flex items-center justify-between mb-1.5">
                      <Label className="text-[10px] tracking-wider uppercase text-primary font-semibold">
                        Subcategory *
                      </Label>
                      <span className="text-[10px] text-muted-foreground">
                        Applicable for {selectedCat?.name}
                      </span>
                    </div>
                    <select
                      value={newProduct.subcategory}
                      onChange={e => setNewProduct({ ...newProduct, subcategory: e.target.value })}
                      className="h-10 w-full px-3 bg-secondary/50 border border-border rounded-md text-sm"
                    >
                      <option value="">Select subcategory...</option>
                      {subcats.map(sc => (
                        <option key={sc.slug} value={sc.name}>
                          {sc.name}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })()}

              <div>
                <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Price (৳) *</Label>
                <Input
                  type="number"
                  value={newProduct.price}
                  onChange={e => setNewProduct({ ...newProduct, price: e.target.value })}
                  className="mt-1.5 h-10 bg-background border-border text-sm"
                />
              </div>

              <div>
                <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Compare Price (৳)</Label>
                <Input
                  type="number"
                  value={newProduct.comparePrice}
                  onChange={e => setNewProduct({ ...newProduct, comparePrice: e.target.value })}
                  className="mt-1.5 h-10 bg-background border-border text-sm"
                />
              </div>

              <div>
                <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Stock Available</Label>
                <Input
                  type="number"
                  value={newProduct.stock}
                  onChange={e => setNewProduct({ ...newProduct, stock: e.target.value })}
                  className="mt-1.5 h-10 bg-background border-border text-sm"
                />
              </div>

              {/* Colors & Sizes (Optional) - Placed directly below price/stock */}
              <div>
                <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Colors (Optional)</Label>
                <Input
                  value={newProduct.colors}
                  onChange={e => setNewProduct({ ...newProduct, colors: e.target.value })}
                  className="mt-1.5 h-10 bg-background border-border text-sm"
                  placeholder="e.g. Black, White, Navy Blue"
                />
                <p className="text-[10px] text-muted-foreground mt-1">Separate multiple colors with comma</p>
              </div>

              <div>
                <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Sizes (Optional)</Label>
                <Input
                  value={newProduct.sizes}
                  onChange={e => setNewProduct({ ...newProduct, sizes: e.target.value })}
                  className="mt-1.5 h-10 bg-background border-border text-sm"
                  placeholder="e.g. S, M, L, XL, XXL"
                />
                <p className="text-[10px] text-muted-foreground mt-1">Separate multiple sizes with comma</p>
              </div>

              {/* Multiple Images Upload Component */}
              <div className="sm:col-span-2">
                <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Product Images * (Multiple allowed)</Label>
                <div className="mt-1.5 space-y-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <label className="flex items-center gap-2 px-4 h-10 rounded-md border border-border bg-background cursor-pointer hover:bg-secondary text-xs transition-colors shrink-0">
                      <Upload className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>{uploadingImage ? 'Uploading...' : 'Choose Images'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={handleProductImageUpload}
                        disabled={uploadingImage}
                      />
                    </label>
                    <span className="text-[11px] text-muted-foreground">
                      Select one or multiple photos (JPG, PNG, WebP)
                    </span>
                  </div>

                  {/* Uploaded Images Thumbnails */}
                  {(newProduct.images || newProduct.image) && (
                    <div className="flex gap-2.5 flex-wrap pt-1">
                      {(newProduct.images ? newProduct.images.split(',').filter(Boolean) : [newProduct.image]).map((imgUrl, idx) => (
                        <div key={idx} className="relative w-16 h-16 rounded-lg overflow-hidden border border-border bg-background group shrink-0">
                          <Image src={safeImgSrc(imgUrl)} alt={`Product ${idx + 1}`} fill className="object-cover" />
                          <button
                            type="button"
                            onClick={() => removeProductImage(idx)}
                            className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white"
                            title="Remove photo"
                          >
                            <X className="w-4 h-4" />
                          </button>
                          {idx === 0 && (
                            <span className="absolute bottom-0 inset-x-0 bg-foreground/80 text-background text-[8px] text-center font-medium py-0.5">
                              Main
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="sm:col-span-2">
                <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Description</Label>
                <textarea
                  value={newProduct.description}
                  onChange={e => setNewProduct({ ...newProduct, description: e.target.value })}
                  rows={3}
                  className="mt-1.5 w-full p-3 bg-background border border-border rounded-md text-sm resize-none"
                  placeholder="Describe craftsmanship, materials, dimensions..."
                />
              </div>

              <div className="sm:col-span-2">
                <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Tags</Label>
                <Input
                  value={newProduct.tags}
                  onChange={e => setNewProduct({ ...newProduct, tags: e.target.value })}
                  className="mt-1.5 h-10 bg-background border-border text-sm"
                  placeholder="luxury, handmade, authentic"
                />
              </div>

              {/* Product Specifications (Optional) */}
              <div className="sm:col-span-2 pt-2 border-t border-border/60">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <Label className="text-[10px] tracking-wider uppercase text-muted-foreground font-semibold">
                      Product Specifications (Optional)
                    </Label>
                    <p className="text-[11px] text-muted-foreground">Add custom details like Material, Color, Size, Warranty, etc.</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs gap-1 border-border"
                    onClick={addProductSpec}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Specification
                  </Button>
                </div>

                {(newProduct.specs || []).length > 0 && (
                  <div className="space-y-2 mt-3">
                    {newProduct.specs.map((spec, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <Input
                          placeholder="Label (e.g. Material)"
                          value={spec.label}
                          onChange={e => updateProductSpec(idx, 'label', e.target.value)}
                          className="h-9 bg-background border-border text-xs flex-1"
                        />
                        <Input
                          placeholder="Value (e.g. 100% Cotton)"
                          value={spec.value}
                          onChange={e => updateProductSpec(idx, 'value', e.target.value)}
                          className="h-9 bg-background border-border text-xs flex-1"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 text-muted-foreground hover:text-destructive shrink-0"
                          onClick={() => removeProductSpec(idx)}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 mt-6 pt-4 border-t border-border">
              <Button className="bg-foreground text-background text-xs tracking-wider h-10 px-6 rounded-lg" onClick={createProduct}>
                Create Product
              </Button>
              <Button variant="outline" className="h-10 text-xs px-4 rounded-lg" onClick={() => setAddProductOpen(false)}>
                Cancel
              </Button>
            </div>
          </motion.div>
        )}

        {/* ─── Main Sidebar + Content Layout ──────────────────────────────── */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Left Vertical Sidebar */}
          <aside className="w-full lg:w-64 shrink-0 bg-card border border-border rounded-2xl p-3 lg:sticky lg:top-24">
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground px-3 py-2 font-medium">
              Seller Menu
            </p>
            <nav className="flex flex-col gap-1" aria-label="Seller Dashboard Navigation">
              {[
                { key: 'products' as const, label: 'My Products', icon: Package, count: sellerProducts.length },
                { key: 'orders' as const, label: 'Customer Orders', icon: ShoppingBag, count: sellerOrders.length },
                { key: 'proofs' as const, label: 'Payment Proofs', icon: FileCheck, badge: pendingProofsCount },
                { key: 'coupons' as const, label: 'Store Coupons', icon: Ticket, count: sellerCoupons.length },
                { key: 'analytics' as const, label: 'Analytics', icon: BarChart3 },
                { key: 'profile' as const, label: 'Store Profile & Payments', icon: Settings },
              ].map((item) => {
                const isActive = activeSellerTab === item.key;
                const IconComp = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveSellerTab(item.key)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all text-left ${
                      isActive
                        ? 'bg-foreground text-background shadow-xs'
                        : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <IconComp className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 ? (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-amber-500 text-white text-[10px] flex items-center justify-center font-bold shrink-0">
                        {item.badge}
                      </span>
                    ) : typeof item.count === 'number' ? (
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full shrink-0 ${
                          isActive ? 'bg-background/20 text-background' : 'bg-secondary text-muted-foreground'
                        }`}
                      >
                        {item.count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Main Content */}
          <div className="flex-1 min-w-0 w-full">
            <Tabs value={activeSellerTab} onValueChange={(v) => setActiveSellerTab(v as any)}>

          {/* Tab 1: Products Content */}
          <TabsContent value="products" className="mt-0">
            {sellerProducts.length === 0 ? (
              <div className="text-center py-16 border border-dashed border-border rounded-2xl">
                <Package className="w-10 h-10 mx-auto text-muted-foreground mb-3 opacity-50" />
                <p className="text-sm font-medium">No products listed yet</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                  {approved
                    ? 'Click "Add New Product" above to list your first luxury item for customers worldwide.'
                    : 'Once your seller verification is approved by admin, you will be able to upload products.'}
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {sellerProducts.map((p, i) => {
                  const isProductActive = p.active !== false;
                  return (
                    <motion.div
                      key={p.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.03 }}
                      className={`p-4 rounded-2xl bg-secondary/60 border transition-all flex flex-col justify-between group ${
                        isProductActive ? 'border-border hover:border-foreground/30' : 'border-dashed border-amber-500/40 bg-amber-500/5'
                      }`}
                    >
                      <div>
                        {/* Image with badges */}
                        <div
                          className="w-full aspect-[16/10] rounded-xl overflow-hidden bg-background relative mb-3 cursor-pointer"
                          onClick={() => selectProduct(p)}
                          title="Click to preview in store"
                        >
                          <Image src={safeImgSrc(p.image)} alt={p.name} fill className="object-cover group-hover:scale-105 transition-transform duration-300" />
                          <div className="absolute top-2 left-2 flex items-center gap-1.5">
                            {isProductActive ? (
                              <Badge className="bg-emerald-600/90 text-white text-[10px] gap-1 px-2 py-0.5 shadow-sm backdrop-blur-xs">
                                <CheckCircle2 className="w-3 h-3" /> Active
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="bg-background/90 text-amber-600 dark:text-amber-400 border-amber-500/40 text-[10px] gap-1 px-2 py-0.5 shadow-sm backdrop-blur-xs">
                                <XCircle className="w-3 h-3" /> Disabled
                              </Badge>
                            )}
                          </div>
                          {p.subcategory && (
                            <div className="absolute top-2 right-2">
                              <Badge variant="secondary" className="text-[9px] bg-background/85 backdrop-blur-xs border border-border/60">
                                {p.subcategory}
                              </Badge>
                            </div>
                          )}
                        </div>

                        {/* Product Info */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[10px] tracking-wider uppercase text-muted-foreground">{p.category?.name}</p>
                            <h4
                              className="text-sm font-medium tracking-wide truncate mt-0.5 hover:underline cursor-pointer text-foreground"
                              onClick={() => selectProduct(p)}
                              title={p.name}
                            >
                              {p.name}
                            </h4>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-sm font-semibold">৳ {p.price.toLocaleString()}</span>
                              {p.comparePrice && <span className="text-xs text-muted-foreground line-through">৳ {p.comparePrice.toLocaleString()}</span>}
                            </div>
                          </div>
                          <Badge variant="outline" className="text-[10px] shrink-0 font-mono">
                            Stock: {p.stock}
                          </Badge>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted-foreground">
                          <span>{p.salesCount || 0} sold</span>
                          <span>Rating: {p.rating} ★</span>
                        </div>
                      </div>

                      {/* Action Buttons: Edit, Toggle Active/Disabled, Delete, View */}
                      <div className="mt-3.5 pt-3 border-t border-border flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          {/* Edit Button */}
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2.5 text-xs gap-1 bg-background hover:bg-secondary border-border"
                            onClick={(e) => openEditProduct(p, e)}
                            title="Edit product"
                          >
                            <Pencil className="w-3 h-3 text-primary" />
                            <span>Edit</span>
                          </Button>

                          {/* Enable / Disable Button */}
                          <Button
                            size="sm"
                            variant="outline"
                            className={`h-7 px-2.5 text-xs gap-1 ${
                              isProductActive
                                ? 'text-muted-foreground hover:text-amber-600 hover:border-amber-500/40 bg-background'
                                : 'text-emerald-600 dark:text-emerald-400 border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20'
                            }`}
                            onClick={(e) => handleToggleProductActive(p, e)}
                            disabled={togglingProductId === p.id}
                            title={isProductActive ? 'Click to disable product' : 'Click to enable product'}
                          >
                            {togglingProductId === p.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : isProductActive ? (
                              <>
                                <PowerOff className="w-3 h-3" />
                                <span>Disable</span>
                              </>
                            ) : (
                              <>
                                <Power className="w-3 h-3" />
                                <span>Enable</span>
                              </>
                            )}
                          </Button>

                          {/* Delete Button */}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteConfirmProduct(p);
                            }}
                            title="Delete product"
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>

                        {/* View in Store Preview */}
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground gap-1"
                          onClick={() => selectProduct(p)}
                          title="View product in store"
                        >
                          <Eye className="w-3 h-3" />
                        </Button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Tab 2: Orders Content */}
          <TabsContent value="orders" className="mt-6">
            {sellerOrders.length === 0 ? (
              <div className="text-center py-16 border border-dashed border-border rounded-2xl">
                <Clock className="w-10 h-10 mx-auto text-muted-foreground mb-3 opacity-50" />
                <p className="text-sm font-medium">No customer orders yet</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                  When customers purchase your listed products, their orders and items will appear right here.
                </p>
              </div>
            ) : (
              <div className="border border-border rounded-2xl overflow-hidden bg-secondary/40 shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-secondary/80 text-muted-foreground border-b border-border">
                      <tr>
                        <th className="p-3 text-left font-medium">Order Number</th>
                        <th className="p-3 text-left font-medium">Customer</th>
                        <th className="p-3 text-left font-medium">Your Items</th>
                        <th className="p-3 text-right font-medium">Your Total</th>
                        <th className="p-3 text-center font-medium">Payment Proof</th>
                        <th className="p-3 text-center font-medium">Status / Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {sellerOrders.map((order: any) => {
                        const proof = order.paymentProofs?.[0];
                        return (
                          <tr key={order.id} className="hover:bg-secondary/60 transition-colors">
                            <td className="p-3 font-mono font-medium">
                              {order.orderNumber}
                              <span className="block text-[10px] text-muted-foreground font-normal">
                                {new Date(order.createdAt).toLocaleDateString()}
                              </span>
                            </td>
                            <td className="p-3">
                              <span className="font-medium text-foreground">{order.user?.name || 'Customer'}</span>
                              <span className="block text-[10px] text-muted-foreground">{order.shippingCity}, {order.shippingCountry}</span>
                              {order.user?.phone && (
                                <span className="block text-[10px] font-mono text-muted-foreground">{order.user.phone}</span>
                              )}
                            </td>
                            <td className="p-3">
                              <span className="font-medium">{order.items?.length || 0} item(s)</span>
                              <div className="space-y-1 mt-1">
                                {order.items?.map((i: any) => (
                                  <div key={i.id} className="text-[11px] text-muted-foreground truncate max-w-[240px]">
                                    <span className="font-medium text-foreground">{i.productName}</span> (×{i.quantity})
                                    {(i.selectedColor || i.selectedSize) && (
                                      <span className="ml-1 text-[10px] text-foreground font-medium bg-secondary px-1.5 py-0.5 rounded border border-border">
                                        {[i.selectedColor && `Color: ${i.selectedColor}`, i.selectedSize && `Size: ${i.selectedSize}`].filter(Boolean).join(' | ')}
                                      </span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </td>
                            <td className="p-3 text-right font-semibold text-green-500">
                              ৳ {(order.sellerTotal || 0).toLocaleString()}
                            </td>
                            <td className="p-3 text-center">
                              {proof ? (
                                <Badge
                                  variant="outline"
                                  className={`text-[9px] uppercase px-2 py-0.5 cursor-pointer ${
                                    proofStatusColors[proof.status] || ''
                                  }`}
                                  onClick={() => setSelectedSellerOrder(order)}
                                >
                                  {proof.status === 'PENDING' ? 'Proof: Pending' : proof.status === 'VERIFIED' ? 'Proof: Approved' : 'Proof: Rejected'}
                                </Badge>
                              ) : (
                                <span className="text-[10px] text-muted-foreground">COD / No Proof</span>
                              )}
                            </td>
                            <td className="p-3 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                {/* Quick status select */}
                                <select
                                  disabled={updatingOrderId === order.id}
                                  value={order.status}
                                  onChange={e => handleUpdateOrderStatus(order.id, e.target.value)}
                                  className={`h-7 px-2 text-[11px] rounded-lg border bg-background font-medium ${
                                    statusColors[order.status] || ''
                                  }`}
                                >
                                  <option value="PENDING">PENDING</option>
                                  <option value="CONFIRMED">CONFIRMED</option>
                                  <option value="PROCESSING">PROCESSING</option>
                                  <option value="SHIPPED">SHIPPED</option>
                                  <option value="DELIVERED">DELIVERED</option>
                                  <option value="CANCELLED">CANCELLED</option>
                                </select>

                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 w-7 p-0 hover:bg-secondary"
                                  onClick={() => {
                                    setSelectedSellerOrder(order);
                                    setStatusChangeState({
                                      status: order.status,
                                      trackingNumber: order.trackingNumber || '',
                                      notes: '',
                                    });
                                  }}
                                  title="View order details"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </TabsContent>

          {/* Tab 3: Dedicated Payment Proofs Content */}
          <TabsContent value="proofs" className="mt-6">
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-border">
                <div>
                  <h3 className="text-base font-medium text-foreground flex items-center gap-2">
                    <FileCheck className="w-5 h-5 text-foreground" />
                    Customer Payment Proof Verification
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Review Transaction IDs and sender numbers submitted by customers and approve or reject payment.
                  </p>
                </div>

                {/* Filter Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(['ALL', 'PENDING', 'VERIFIED', 'REJECTED'] as const).map(f => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setProofFilter(f)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        proofFilter === f
                          ? 'bg-foreground text-background shadow-sm'
                          : 'bg-secondary/70 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {f === 'ALL' ? 'All' : f === 'PENDING' ? `Pending (${pendingProofsCount})` : f}
                    </button>
                  ))}
                </div>
              </div>

              {filteredProofs.length === 0 ? (
                <div className="text-center py-16 border border-dashed border-border rounded-2xl bg-secondary/20">
                  <FileCheck className="w-10 h-10 mx-auto text-muted-foreground mb-3 opacity-40" />
                  <p className="text-sm font-medium">No payment proofs found</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {proofFilter === 'PENDING'
                      ? 'No pending payment proofs right now. All proofs are up to date!'
                      : 'When buyers submit payment transaction IDs, they will appear here.'}
                  </p>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredProofs.map((p) => {
                    const isPending = p.status === 'PENDING';
                    const isRejecting = rejectingProofId === p.id;
                    const isProcessing = processingProofId === p.id;

                    return (
                      <div
                        key={p.id}
                        className="p-4 rounded-2xl bg-secondary/50 border border-border shadow-sm flex flex-col justify-between space-y-3"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {p.paymentMethod?.icon ? (
                                <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 flex items-center justify-center bg-background border border-border">
                                  <img src={p.paymentMethod.icon} alt={p.paymentMethod.name || "Payment method"} className="w-6 h-6 object-contain" />
                                </div>
                              ) : null}
                              <div>
                                <h4 className="font-semibold text-xs text-foreground">{p.paymentMethod?.name || 'Digital Payment'}</h4>
                                <span className="font-mono text-[10px] text-muted-foreground">Order: {p.orderNumber || p.order?.orderNumber}</span>
                              </div>
                            </div>

                            <Badge variant="outline" className={`text-[10px] uppercase font-semibold ${proofStatusColors[p.status] || ''}`}>
                              {p.status}
                            </Badge>
                          </div>

                          <div className="p-3 rounded-xl bg-background border border-border/80 space-y-1.5 text-xs">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Buyer:</span>
                              <span className="font-medium text-foreground">{p.buyer?.name || p.user?.name}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Total:</span>
                              <span className="font-semibold text-green-500">৳ {(p.amount || p.orderTotal || 0).toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Date:</span>
                              <span className="text-[11px] text-muted-foreground">{new Date(p.createdAt).toLocaleString()}</span>
                            </div>
                            <div className="pt-1.5 mt-1 border-t border-border/60">
                              <span className="text-muted-foreground block text-[10px] uppercase font-semibold mb-0.5">TrxID & Sender Details:</span>
                              <p className="font-mono text-xs text-foreground bg-secondary/70 p-1.5 rounded select-all break-all">
                                {p.notes || 'No TrxID details attached'}
                              </p>
                            </div>

                            {p.proofImage && (
                              <div className="pt-1">
                                <a href={p.proofImage} target="_blank" rel="noreferrer" className="text-[10px] text-blue-500 hover:underline inline-flex items-center gap-1">
                                  View Screenshot Image <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Action buttons */}
                        <div className="pt-2 border-t border-border/60">
                          {isPending ? (
                            isRejecting ? (
                              <div className="space-y-2">
                                <Input
                                  value={rejectNotes}
                                  onChange={e => setRejectNotes(e.target.value)}
                                  placeholder="Rejection reason (e.g. invalid TrxID / payment not received)..."
                                  className="h-8 text-xs bg-background"
                                />
                                <div className="flex gap-2">
                                  <Button
                                    size="sm"
                                    disabled={isProcessing}
                                    className="flex-1 bg-red-600 hover:bg-red-700 text-white text-xs h-8"
                                    onClick={() => handlePaymentProofAction(p.id, 'REJECT', rejectNotes)}
                                  >
                                    {isProcessing ? 'Rejecting...' : 'Confirm Reject'}
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="text-xs h-8"
                                    onClick={() => { setRejectingProofId(null); setRejectNotes(''); }}
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  disabled={isProcessing}
                                  className="flex-1 bg-green-600 hover:bg-green-700 text-white text-xs h-8 gap-1.5"
                                  onClick={() => handlePaymentProofAction(p.id, 'APPROVE')}
                                >
                                  {isProcessing ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <CheckCheck className="w-3.5 h-3.5" />
                                  )}
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={isProcessing}
                                  className="flex-1 text-destructive hover:bg-destructive/10 text-xs h-8 border-destructive/30 gap-1"
                                  onClick={() => setRejectingProofId(p.id)}
                                >
                                  <XCircle className="w-3.5 h-3.5" /> Reject
                                </Button>
                              </div>
                            )
                          ) : (
                            <div className="text-center py-1">
                              <span className="text-[11px] text-muted-foreground flex items-center justify-center gap-1">
                                {p.status === 'VERIFIED' ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                                    Payment Verified & Approved
                                  </>
                                ) : (
                                  <>
                                    <XCircle className="w-3.5 h-3.5 text-red-500" />
                                    Payment Rejected
                                  </>
                                )}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </TabsContent>

          {/* Tab 4: Seller Store Coupons */}
          <TabsContent value="coupons" className="mt-6">
            <div className="p-6 sm:p-8 rounded-2xl bg-secondary/40 border border-border space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-medium text-foreground flex items-center gap-2">
                    <Ticket className="w-5 h-5 text-foreground" />
                    Store Product Coupons
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    These coupons can only be applied by customers to products from your store at checkout.
                  </p>
                </div>
                <Button
                  onClick={openAddCouponDialog}
                  disabled={!approved}
                  className="bg-foreground text-background text-xs tracking-wider h-10 px-5 shrink-0"
                >
                  <Plus className="w-4 h-4 mr-2" /> Create New Coupon
                </Button>
              </div>

              {!approved && (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300">
                  Once your seller account is approved, you can create discount coupons for your products.
                </div>
              )}

              {loadingSellerCoupons ? (
                <div className="py-12 text-center text-muted-foreground">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                  <p className="text-xs">Loading coupons...</p>
                </div>
              ) : sellerCoupons.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-border rounded-xl">
                  <Ticket className="w-8 h-8 mx-auto text-muted-foreground mb-2 opacity-50" />
                  <p className="text-sm font-medium">No coupons created yet</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Click &quot;Create New Coupon&quot; to offer special discounts to your buyers.
                  </p>
                </div>
              ) : (
                <div className="border border-border rounded-xl overflow-hidden bg-background">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-secondary/60 text-muted-foreground uppercase text-[10px] tracking-wider border-b border-border">
                        <tr>
                          <th className="p-3 text-left">Coupon Code</th>
                          <th className="p-3 text-left">Discount</th>
                          <th className="p-3 text-left">Min Order</th>
                          <th className="p-3 text-left">Usage</th>
                          <th className="p-3 text-left">Validity</th>
                          <th className="p-3 text-left">Status</th>
                          <th className="p-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {sellerCoupons.map((c) => (
                          <tr key={c.id} className="hover:bg-secondary/30 transition-colors">
                            <td className="p-3 font-mono font-bold text-foreground">
                              {c.code}
                            </td>
                            <td className="p-3 font-semibold text-green-600 dark:text-green-400">
                              {c.discountType === 'PERCENTAGE' ? `${c.discountValue}% OFF` : `৳${c.discountValue} OFF`}
                            </td>
                            <td className="p-3 text-muted-foreground">
                              {c.minOrderAmount ? `৳${c.minOrderAmount}` : 'No minimum'}
                            </td>
                            <td className="p-3 text-muted-foreground font-mono">
                              {c.usedCount || 0} {c.maxUses ? `/ ${c.maxUses}` : 'uses'}
                            </td>
                            <td className="p-3 text-muted-foreground">
                              {c.startDate || c.endDate ? (
                                <span className="text-[11px]">
                                  {c.startDate ? new Date(c.startDate).toLocaleDateString() : '—'} to{' '}
                                  {c.endDate ? new Date(c.endDate).toLocaleDateString() : 'Unlimited'}
                                </span>
                              ) : (
                                'Lifetime'
                              )}
                            </td>
                            <td className="p-3">
                              {c.banned ? (
                                <Badge variant="destructive" className="text-[10px]">
                                  Banned by Admin
                                </Badge>
                              ) : c.active ? (
                                <Badge className="bg-green-500/10 text-green-600 border border-green-500/20 text-[10px]">
                                  Active
                                </Badge>
                              ) : (
                                <Badge variant="secondary" className="text-[10px]">
                                  Inactive
                                </Badge>
                              )}
                            </td>
                            <td className="p-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={c.banned}
                                  onClick={() => handleToggleSellerCouponActive(c)}
                                  className="h-8 w-8 p-0"
                                  title={c.active ? 'Deactivate' : 'Activate'}
                                >
                                  {c.active ? <Power className="w-3.5 h-3.5 text-amber-500" /> : <PowerOff className="w-3.5 h-3.5 text-muted-foreground" />}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={c.banned}
                                  onClick={() => openEditCouponDialog(c)}
                                  className="h-8 w-8 p-0"
                                  title="Edit"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDeleteSellerCoupon(c.id)}
                                  className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                                  title="Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          {/* Tab 5: Store Profile & Payment Methods Settings */}
          <TabsContent value="profile" className="mt-6">
            <div className="p-6 sm:p-8 rounded-2xl bg-secondary/40 border border-border space-y-8">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Settings className="w-5 h-5 text-foreground" />
                  <h3 className="text-lg font-medium text-foreground">Store Profile & Payment Method Settings</h3>
                </div>
                <p className="text-xs text-muted-foreground">
                  Update your contact details, store information, and the payment methods shown at checkout anytime.
                </p>
              </div>

              {/* Public Store Link Card */}
              {shareProfileUrl && (
                <div className="p-4 rounded-xl bg-background border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Share2 className="w-4 h-4 text-foreground" />
                      <span className="text-xs font-semibold uppercase tracking-wider">Your Public Store Link (Share Profile Link)</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1 font-mono break-all">{shareProfileUrl}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={copyShareProfileLink}
                    className="shrink-0 text-xs h-9 gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy Link
                  </Button>
                </div>
              )}

              <form onSubmit={handleSaveProfile} className="space-y-6">
                {/* Contact info */}
                <div className="p-5 rounded-xl bg-background border border-border space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-border">
                    <Phone className="w-4 h-4 text-foreground" />
                    <h4 className="text-sm font-medium">Contact Information</h4>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-4">
                    <div>
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Mobile Phone Number *</Label>
                      <Input
                        required
                        value={storeProfileForm.phone}
                        onChange={e => setStoreProfileForm({ ...storeProfileForm, phone: e.target.value })}
                        placeholder="e.g. 017XXXXXXXX"
                        className="mt-1.5 h-10 bg-secondary/50 border-border text-xs font-mono"
                      />
                    </div>

                    <div>
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground flex items-center gap-1">
                        <MessageCircle className="w-3.5 h-3.5 text-green-500" /> WhatsApp Number *
                      </Label>
                      <Input
                        required
                        value={storeProfileForm.whatsapp}
                        onChange={e => setStoreProfileForm({ ...storeProfileForm, whatsapp: e.target.value })}
                        placeholder="e.g. 017XXXXXXXX"
                        className="mt-1.5 h-10 bg-secondary/50 border-border text-xs font-mono"
                      />
                    </div>

                    <div>
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5" /> Email Address *
                      </Label>
                      <Input
                        required
                        type="email"
                        value={storeProfileForm.email}
                        onChange={e => setStoreProfileForm({ ...storeProfileForm, email: e.target.value })}
                        placeholder="seller@example.com"
                        className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Store info */}
                <div className="p-5 rounded-xl bg-background border border-border space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-border">
                    <Store className="w-4 h-4 text-foreground" />
                    <h4 className="text-sm font-medium">Store Details</h4>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Store / Company Name *</Label>
                      <Input
                        required
                        value={storeProfileForm.companyName}
                        onChange={e => setStoreProfileForm({ ...storeProfileForm, companyName: e.target.value })}
                        placeholder="e.g. Royal Fashion Boutique"
                        className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                      />
                    </div>

                    <div>
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Website / Social Page (Optional)</Label>
                      <Input
                        value={storeProfileForm.website}
                        onChange={e => setStoreProfileForm({ ...storeProfileForm, website: e.target.value })}
                        placeholder="https://..."
                        className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Business / Pickup Address</Label>
                      <Input
                        value={storeProfileForm.address}
                        onChange={e => setStoreProfileForm({ ...storeProfileForm, address: e.target.value })}
                        placeholder="Shop/Office number, Street, Area"
                        className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                      />
                    </div>

                    <div>
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">City / District</Label>
                      <Input
                        value={storeProfileForm.city}
                        onChange={e => setStoreProfileForm({ ...storeProfileForm, city: e.target.value })}
                        placeholder="Dhaka, Chittagong, etc."
                        className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                      />
                    </div>

                    <div>
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Country</Label>
                      <Input
                        value={storeProfileForm.country}
                        onChange={e => setStoreProfileForm({ ...storeProfileForm, country: e.target.value })}
                        placeholder="Bangladesh"
                        className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Store Bio / Description</Label>
                      <textarea
                        rows={3}
                        value={storeProfileForm.description}
                        onChange={e => setStoreProfileForm({ ...storeProfileForm, description: e.target.value })}
                        placeholder="Describe your brand, craftsmanship, customer guarantee..."
                        className="mt-1.5 w-full p-3 bg-secondary/50 border border-border rounded-md text-xs resize-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Payment Methods Config */}
                <div className="p-5 rounded-xl bg-background border border-border">
                  {renderPaymentMethodsManager()}
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <Button
                    type="submit"
                    disabled={savingProfile}
                    className="bg-foreground text-background text-xs tracking-wider h-11 px-8 rounded-lg gap-2"
                  >
                    {savingProfile ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" /> Save Profile & Payment Methods
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </div>
          </TabsContent>
          {/* Tab 5: Analytics Content */}
          <TabsContent value="analytics" className="mt-0">
            <SellerAnalytics
              stats={stats}
              products={sellerProducts}
              orders={sellerOrders}
              paymentProofs={sellerPaymentProofs}
            />
          </TabsContent>
            </Tabs>
          </div>
        </div>

        {/* ─── Order Detail Modal for Seller ───────────────────────────────── */}
        <Dialog open={Boolean(selectedSellerOrder)} onOpenChange={() => setSelectedSellerOrder(null)}>
          <DialogContent className="max-w-xl bg-card border-border max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-base font-medium flex items-center justify-between">
                <span>Order #{selectedSellerOrder?.orderNumber}</span>
                <Badge variant="outline" className={`text-xs ${selectedSellerOrder ? statusColors[selectedSellerOrder.status] : ''}`}>
                  {selectedSellerOrder?.status}
                </Badge>
              </DialogTitle>
            </DialogHeader>

            {selectedSellerOrder && (
              <div className="space-y-4 text-xs mt-2">
                {/* 1. Update Order Status Controls */}
                <div className="p-3.5 bg-background border border-border rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[11px] tracking-wider uppercase text-foreground font-semibold flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" /> Update Order Status
                    </h4>
                    <span className="text-[10px] text-muted-foreground font-mono">
                      Current: <span className="font-semibold text-foreground">{selectedSellerOrder.status}</span>
                    </span>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <div>
                      <Label className="text-[9px] uppercase tracking-wider text-muted-foreground">Select New Status</Label>
                      <select
                        value={statusChangeState.status || selectedSellerOrder.status}
                        onChange={e => setStatusChangeState({ ...statusChangeState, status: e.target.value })}
                        className="mt-1 h-9 w-full px-2.5 bg-secondary border border-border rounded-lg text-xs font-medium"
                      >
                        <option value="PENDING">PENDING (Pending)</option>
                        <option value="CONFIRMED">CONFIRMED (Confirmed)</option>
                        <option value="PROCESSING">PROCESSING (Processing)</option>
                        <option value="SHIPPED">SHIPPED (Shipped)</option>
                        <option value="DELIVERED">DELIVERED (Delivered)</option>
                        <option value="CANCELLED">CANCELLED (Cancelled)</option>
                      </select>
                    </div>

                    <div>
                      <Label className="text-[9px] uppercase tracking-wider text-muted-foreground">Tracking Number (Courier)</Label>
                      <Input
                        value={statusChangeState.trackingNumber}
                        onChange={e => setStatusChangeState({ ...statusChangeState, trackingNumber: e.target.value })}
                        placeholder="e.g. STEADFAST-12345"
                        className="mt-1 h-9 bg-secondary border-border text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <p className="text-[10px] text-muted-foreground">
                      Changing the status immediately updates the customer's tracking page.
                    </p>
                    <Button
                      size="sm"
                      disabled={updatingOrderId === selectedSellerOrder.id}
                      className="bg-foreground text-background text-xs h-8 px-4 shrink-0 gap-1.5"
                      onClick={() => handleUpdateOrderStatus(
                        selectedSellerOrder.id,
                        statusChangeState.status || selectedSellerOrder.status,
                        statusChangeState.trackingNumber,
                        statusChangeState.notes
                      )}
                    >
                      {updatingOrderId === selectedSellerOrder.id ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Updating...
                        </>
                      ) : (
                        <>
                          <Save className="w-3.5 h-3.5" /> Save Status
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {/* 2. Customer Delivery Information */}
                <div className="p-3.5 bg-secondary/50 rounded-xl space-y-1.5 border border-border">
                  <h4 className="text-[10px] tracking-wider uppercase text-muted-foreground font-semibold mb-1">
                    Customer Delivery Information
                  </h4>
                  <div className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="font-medium text-foreground">{selectedSellerOrder.user?.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>{selectedSellerOrder.user?.email}</span>
                  </div>
                  {selectedSellerOrder.user?.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="font-mono">{selectedSellerOrder.user.phone}</span>
                    </div>
                  )}
                  <div className="flex items-start gap-2 pt-1 border-t border-border/50">
                    <MapPin className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />
                    <span>
                      {[selectedSellerOrder.shippingAddress, selectedSellerOrder.shippingCity, selectedSellerOrder.shippingCountry, selectedSellerOrder.shippingZip].filter(Boolean).join(', ')}
                    </span>
                  </div>
                </div>

                {/* 3. Payment Proof Verification & Actions inside Modal */}
                <div className="p-3.5 bg-secondary/50 rounded-xl space-y-2 border border-border">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[10px] tracking-wider uppercase text-muted-foreground font-semibold flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5" /> Payment Verification (Payment Proof)
                    </h4>
                    <span className="font-medium text-foreground">
                      Method: <span className="font-semibold">{selectedSellerOrder.paymentMethod}</span>
                    </span>
                  </div>

                  {selectedSellerOrder.paymentProofs && selectedSellerOrder.paymentProofs.length > 0 ? (
                    selectedSellerOrder.paymentProofs.map((p: any) => {
                      const isPending = p.status === 'PENDING';
                      const isProcessing = processingProofId === p.id;

                      return (
                        <div key={p.id} className="p-3 rounded-lg bg-background border border-border space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-xs text-foreground">{p.paymentMethod?.name || selectedSellerOrder.paymentMethod}</span>
                            <Badge variant="outline" className={`text-[9px] uppercase font-semibold ${proofStatusColors[p.status] || ''}`}>
                              {p.status}
                            </Badge>
                          </div>

                          <div className="p-2 rounded bg-secondary/50 border border-border/50">
                            <span className="text-[10px] text-muted-foreground block uppercase font-medium">TrxID & Sender Details:</span>
                            <p className="font-mono text-xs font-semibold select-all mt-0.5">{p.notes || 'No TrxID provided'}</p>
                          </div>

                          {p.proofImage && (
                            <div>
                              <a href={p.proofImage} target="_blank" rel="noreferrer" className="text-[10px] text-blue-500 hover:underline inline-flex items-center gap-1">
                                View Proof Screenshot <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          )}

                          {isPending ? (
                            <div className="flex items-center gap-2 pt-1 border-t border-border/60">
                              <Button
                                size="sm"
                                disabled={isProcessing}
                                className="flex-1 bg-green-600 hover:bg-green-700 text-white text-xs h-8 gap-1.5"
                                onClick={() => handlePaymentProofAction(p.id, 'APPROVE')}
                              >
                                {isProcessing ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <CheckCheck className="w-3.5 h-3.5" />
                                )}
                                Approve Payment
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isProcessing}
                                className="text-destructive hover:bg-destructive/10 text-xs h-8 border-destructive/30"
                                onClick={() => {
                                  const reason = prompt('Enter reason for payment rejection:');
                                  if (reason !== null) {
                                    handlePaymentProofAction(p.id, 'REJECT', reason);
                                  }
                                }}
                              >
                                Reject
                              </Button>
                            </div>
                          ) : (
                            <p className="text-[10px] text-muted-foreground pt-1 border-t border-border/40">
                              Status: <span className="font-medium text-foreground">{p.status === 'VERIFIED' ? 'Approved by you' : 'Rejected'}</span>
                              {p.verifiedAt && ` on ${new Date(p.verifiedAt).toLocaleDateString()}`}
                            </p>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-3 bg-background rounded-lg border border-border text-muted-foreground">
                      {selectedSellerOrder.paymentMethod?.toLowerCase().includes('cash') || selectedSellerOrder.paymentMethod?.toLowerCase().includes('cod') ? (
                        <p className="text-green-600 dark:text-green-400 font-medium">
                          Cash on Delivery order — no advance payment proof required. Update status to DELIVERED once delivered.
                        </p>
                      ) : (
                        <p>No payment proof has been submitted for this order yet.</p>
                      )}
                    </div>
                  )}
                </div>

                {/* 4. Items from this Seller */}
                <div>
                  <h4 className="text-[10px] tracking-wider uppercase text-muted-foreground font-semibold mb-2">
                    Your Products in this Order
                  </h4>
                  <div className="border border-border rounded-xl divide-y divide-border overflow-hidden">
                    {selectedSellerOrder.items?.map((item: any) => (
                      <div key={item.id} className="p-3 flex items-center justify-between text-xs bg-secondary/20">
                        <div className="flex items-center gap-3">
                          {item.productImage ? (
                            <img src={item.productImage} alt={item.productName || "Product item"} className="w-9 h-9 rounded-lg object-cover" />
                          ) : null}
                          <div>
                            <p className="font-medium text-foreground">{item.productName}</p>
                            <p className="text-[10px] text-muted-foreground">Qty: {item.quantity} × ৳{item.price}</p>
                            {(item.selectedColor || item.selectedSize) && (
                              <div className="flex items-center gap-1.5 mt-1">
                                {item.selectedColor && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-background border border-border text-foreground">
                                    Color: <span className="ml-1 font-semibold">{item.selectedColor}</span>
                                  </span>
                                )}
                                {item.selectedSize && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-background border border-border text-foreground">
                                    Size: <span className="ml-1 font-semibold">{item.selectedSize}</span>
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                        <span className="font-medium">৳{(item.price * item.quantity).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 flex items-center justify-between p-3 bg-secondary/40 rounded-xl text-xs">
                    <span className="text-muted-foreground">Your Total for this Order:</span>
                    <span className="text-sm font-semibold text-green-500">৳{(selectedSellerOrder.sellerTotal || 0).toLocaleString()}</span>
                  </div>
                </div>

                <div className="pt-2 text-right">
                  <Button size="sm" variant="outline" className="text-xs" onClick={() => setSelectedSellerOrder(null)}>
                    Close
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
        {/* Coupon Create/Edit Dialog */}
        <Dialog open={couponDialogOpen} onOpenChange={setCouponDialogOpen}>
          <DialogContent className="max-w-md bg-card border-border">
            <DialogHeader>
              <DialogTitle className="text-base font-medium flex items-center gap-2">
                <Ticket className="w-4 h-4" />
                {editingCoupon ? 'Edit Coupon' : 'Create New Store Coupon'}
              </DialogTitle>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveSellerCoupon();
              }}
              className="space-y-4 text-xs mt-2"
            >
              <div>
                <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Coupon Code *</Label>
                <Input
                  required
                  value={couponForm.code}
                  onChange={e => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
                  placeholder="e.g. SUMMER10, NOIR20"
                  className="mt-1.5 h-10 font-mono uppercase bg-secondary/50 border-border text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Discount Type *</Label>
                  <select
                    value={couponForm.discountType}
                    onChange={e => setCouponForm({ ...couponForm, discountType: e.target.value })}
                    className="mt-1.5 h-10 w-full px-2.5 bg-secondary/50 border border-border rounded-md text-xs font-medium"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED">Fixed Amount (৳)</option>
                  </select>
                </div>
                <div>
                  <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">
                    Amount {couponForm.discountType === 'PERCENTAGE' ? '(%)' : '(৳)'} *
                  </Label>
                  <Input
                    required
                    type="number"
                    min="1"
                    step="any"
                    value={couponForm.discountValue}
                    onChange={e => setCouponForm({ ...couponForm, discountValue: e.target.value })}
                    placeholder={couponForm.discountType === 'PERCENTAGE' ? '10' : '20'}
                    className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Minimum Order (৳)</Label>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    value={couponForm.minOrderAmount}
                    onChange={e => setCouponForm({ ...couponForm, minOrderAmount: e.target.value })}
                    placeholder="e.g. 50"
                    className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Max Uses</Label>
                  <Input
                    type="number"
                    min="1"
                    value={couponForm.maxUses}
                    onChange={e => setCouponForm({ ...couponForm, maxUses: e.target.value })}
                    placeholder="Unlimited"
                    className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">Start Date</Label>
                  <Input
                    type="date"
                    value={couponForm.startDate}
                    onChange={e => setCouponForm({ ...couponForm, startDate: e.target.value })}
                    className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">End Date</Label>
                  <Input
                    type="date"
                    value={couponForm.endDate}
                    onChange={e => setCouponForm({ ...couponForm, endDate: e.target.value })}
                    className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                  />
                </div>
              </div>

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCouponDialogOpen(false)}
                  className="text-xs h-9"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={savingCoupon}
                  className="bg-foreground text-background text-xs h-9 px-5"
                >
                  {savingCoupon ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                  {editingCoupon ? 'Update Coupon' : 'Create Coupon'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* ─── Business License Request Modal (Soft Copy / Hard Copy) ───────── */}
        <Dialog open={licenseModalOpen} onOpenChange={setLicenseModalOpen}>
          <DialogContent className="max-w-xl bg-card border-border p-6 max-h-[90vh] overflow-y-auto">
            {licenseModalView === 'SELECT' ? (
              <div>
                <DialogHeader className="mb-4">
                  <DialogTitle className="text-lg font-semibold flex items-center gap-2">
                    <Award className="w-5 h-5 text-primary" /> Select Business License
                  </DialogTitle>
                  <p className="text-xs text-muted-foreground mt-1">
                    Enhance your store's authenticity and customer trust by getting an official soft copy or physical hard copy license.
                  </p>
                </DialogHeader>

                <div className="grid sm:grid-cols-2 gap-4 mt-4">
                  {/* Option 1: Soft Copy */}
                  <div className="p-5 rounded-xl border-2 border-border/80 hover:border-primary/60 bg-secondary/30 transition-all flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                          <FileText className="w-5 h-5 text-emerald-500" />
                        </div>
                        <Badge className="bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-none text-[10px] font-bold">
                          Free
                        </Badge>
                      </div>
                      <h4 className="text-sm font-semibold mb-1">Get Soft Copy</h4>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Digital PDF certificate. Completely free of charge. View and download directly from your dashboard once approved.
                      </p>
                    </div>

                    <Button
                      type="button"
                      disabled={requestingLicense}
                      className="w-full mt-5 bg-foreground text-background hover:opacity-90 text-xs h-10 gap-2 font-medium"
                      onClick={handleRequestSoftCopy}
                    >
                      {requestingLicense ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Check className="w-4 h-4" />
                      )}
                      Get Soft Copy
                    </Button>
                  </div>

                  {/* Option 2: Hard Copy */}
                  <div className="p-5 rounded-xl border-2 border-primary/40 hover:border-primary bg-primary/5 transition-all flex flex-col justify-between relative overflow-hidden">
                    <div className="absolute top-0 right-0 bg-primary text-primary-foreground text-[9px] font-bold px-2.5 py-0.5 rounded-bl-lg uppercase tracking-wider">
                      Recommended
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
                          <Award className="w-5 h-5 text-primary" />
                        </div>
                        <span className="text-sm font-bold text-primary">
                          ৳ {licenseFee}
                        </span>
                      </div>
                      <h4 className="text-sm font-semibold mb-1">Get Hard Copy</h4>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Physical certificate on premium cardstock with an official seal and secret 7-digit verification code delivered via courier.
                      </p>
                    </div>

                    <Button
                      type="button"
                      className="w-full mt-5 bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-10 gap-2 font-medium shadow-sm"
                      onClick={() => setLicenseModalView('HARD_PAYMENT')}
                    >
                      <CreditCard className="w-4 h-4" />
                      Get Hard Copy
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              /* Hard Copy Payment Flow */
              <form onSubmit={handleRequestHardCopy}>
                <DialogHeader className="mb-4">
                  <div className="flex items-center justify-between">
                    <DialogTitle className="text-lg font-semibold flex items-center gap-2">
                      <CreditCard className="w-5 h-5 text-primary" /> Hard Copy License Payment
                    </DialogTitle>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-xs h-8 text-muted-foreground"
                      onClick={() => setLicenseModalView('SELECT')}
                    >
                      <ChevronLeft className="w-4 h-4 mr-1" /> Go Back
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Please pay a total of <strong className="text-primary font-bold">৳ {licenseFee}</strong> for hard copy certification and courier delivery via any method below.
                  </p>
                </DialogHeader>

                <div className="space-y-4">
                  {/* Select Payment Method */}
                  <div>
                    <Label className="text-[10px] tracking-wider uppercase text-muted-foreground mb-2 block">
                      Select Payment Method *
                    </Label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-48 overflow-y-auto p-1">
                      {licensePaymentMethods.map(pm => {
                        const isSelected = selectedLicenseMethod?.id === pm.id || selectedLicenseMethod?.name === pm.name;
                        return (
                          <button
                            key={pm.id || pm.name}
                            type="button"
                            onClick={() => setSelectedLicenseMethod(pm)}
                            className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all ${
                              isSelected
                                ? 'border-primary bg-primary/10 shadow-sm'
                                : 'border-border/80 bg-secondary/30 hover:border-border'
                            }`}
                          >
                            <div className="w-8 h-8 rounded-lg bg-background border border-border flex items-center justify-center shrink-0 overflow-hidden relative">
                              {pm.icon ? (
                                <Image
                                  src={pm.icon}
                                  alt={pm.name}
                                  width={28}
                                  height={28}
                                  className="object-contain"
                                  onError={(e: any) => { e.currentTarget.style.display = 'none'; }}
                                />
                              ) : (
                                <CreditCard className="w-4 h-4 text-muted-foreground" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold truncate">{pm.name}</p>
                              <p className="text-[10px] text-muted-foreground truncate">
                                {pm.accountType || 'Personal'}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Payment Details of Selected Method */}
                  {selectedLicenseMethod && (
                    <div className="p-3.5 rounded-xl bg-secondary/50 border border-border text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Payment Method:</span>
                        <span className="font-semibold">{selectedLicenseMethod.name}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Recipient Account Number:</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-primary">
                            {selectedLicenseMethod.accountNumber || '01XXXXXXXXX'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(selectedLicenseMethod.accountNumber || '');
                              showToast('Account number copied', 'success');
                            }}
                            className="text-muted-foreground hover:text-foreground"
                            title="Copy"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Account Type:</span>
                        <span className="uppercase text-[11px] font-medium">{selectedLicenseMethod.accountType || 'PERSONAL'}</span>
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-border/60">
                        <span className="text-muted-foreground">Amount Payable:</span>
                        <span className="text-sm font-bold text-primary">৳ {licenseFee}</span>
                      </div>
                      {selectedLicenseMethod.instructions && (
                        <p className="text-[11px] text-muted-foreground pt-1 italic">
                          Instructions: {selectedLicenseMethod.instructions}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Payment Proof Inputs */}
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">
                        Sender Phone Number *
                      </Label>
                      <Input
                        required
                        value={licenseSenderNum}
                        onChange={e => setLicenseSenderNum(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className="mt-1.5 h-10 bg-secondary/50 border-border text-xs"
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">
                        Transaction ID (TrxID) *
                      </Label>
                      <Input
                        required
                        value={licenseTrxId}
                        onChange={e => setLicenseTrxId(e.target.value)}
                        placeholder="e.g. 9J29AK10M"
                        className="mt-1.5 h-10 bg-secondary/50 border-border text-xs font-mono uppercase"
                      />
                    </div>
                  </div>

                  <DialogFooter className="pt-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setLicenseModalOpen(false)}
                      className="text-xs h-9"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={requestingLicense}
                      className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-9 px-6 font-medium shadow-sm"
                    >
                      {requestingLicense ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                      Submit Order
                    </Button>
                  </DialogFooter>
                </div>
              </form>
            )}
          </DialogContent>
        </Dialog>

        {/* ─── 7-Digit Verification Code Modal (Hard Copy Delivery Verification) ─── */}
        <Dialog open={verifyModalOpen} onOpenChange={setVerifyModalOpen}>
          <DialogContent className="max-w-md bg-card border-border p-6">
            <form onSubmit={handleVerifyDeliveryCode}>
              <DialogHeader className="mb-4 text-center">
                <div className="w-12 h-12 rounded-full bg-blue-500/10 border border-blue-500/20 mx-auto flex items-center justify-center mb-2">
                  <KeyRound className="w-6 h-6 text-blue-500" />
                </div>
                <DialogTitle className="text-base font-semibold">
                  Hard Copy Delivery Verification
                </DialogTitle>
                <p className="text-xs text-muted-foreground mt-1">
                  Confirm receipt by entering the <strong className="text-foreground">7-digit code</strong> found on your physical certificate document.
                </p>
              </DialogHeader>

              <div className="my-4">
                <Label className="text-[10px] tracking-wider uppercase text-muted-foreground text-center block mb-2">
                  7-Digit Secret Verification Code *
                </Label>
                <Input
                  required
                  maxLength={7}
                  autoFocus
                  value={verificationCodeInput}
                  onChange={e => setVerificationCodeInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="• • • • • • •"
                  className="h-14 text-center text-2xl font-mono tracking-[0.5em] font-bold bg-secondary/50 border-2 border-primary/40 focus:border-primary"
                />
                <p className="text-[11px] text-muted-foreground text-center mt-2">
                  Upon submitting the valid code, your license will be marked as &quot;Verified&quot; on your profile and admin panel.
                </p>
              </div>

              <DialogFooter className="pt-2 sm:justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setVerifyModalOpen(false)}
                  className="text-xs h-10 px-5"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submittingVerifyCode || verificationCodeInput.length !== 7}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs h-10 px-6 font-medium shadow-sm"
                >
                  {submittingVerifyCode ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                  Verify License
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* ─── Edit Product Modal ─── */}
        <Dialog open={!!editingProduct} onOpenChange={open => { if (!open) setEditingProduct(null); }}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-card border-border p-6">
            {editingProduct && (
              <form onSubmit={handleUpdateProduct}>
                <DialogHeader className="mb-4">
                  <DialogTitle className="text-base font-semibold flex items-center gap-2">
                    <Pencil className="w-4 h-4 text-primary" /> Edit Product
                  </DialogTitle>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Update product details, pricing, stock, variants, specifications, and visibility.
                  </p>
                </DialogHeader>

                <div className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <div className="sm:col-span-2">
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">
                        Product Name *
                      </Label>
                      <Input
                        required
                        value={editingProduct.name}
                        onChange={e => setEditingProduct({ ...editingProduct, name: e.target.value })}
                        placeholder="Product title"
                        className="mt-1.5 h-10 bg-secondary/40 border-border text-xs"
                      />
                    </div>

                    <div>
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">
                        Category *
                      </Label>
                      <select
                        required
                        value={editingProduct.categoryId}
                        onChange={e => setEditingProduct({ ...editingProduct, categoryId: e.target.value, subcategory: '' })}
                        className="mt-1.5 h-10 w-full px-3 bg-secondary/40 border border-border rounded-md text-xs font-medium"
                      >
                        <option value="">Select Category...</option>
                        {(categories || []).map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>

                    {/* Subcategory selector when Category has subcategories */}
                    {(() => {
                      const selectedCat = (categories || []).find(c => c.id === editingProduct.categoryId);
                      const subcats = getSubcategoriesForCategory(selectedCat?.slug || selectedCat?.name);
                      if (subcats.length === 0) return null;
                      return (
                        <div className="sm:col-span-2 p-3 rounded-xl bg-background border border-primary/30">
                          <div className="flex items-center justify-between mb-1.5">
                            <Label className="text-[10px] tracking-wider uppercase text-primary font-semibold">
                              Subcategory *
                            </Label>
                            <span className="text-[10px] text-muted-foreground">
                              Applicable for {selectedCat?.name}
                            </span>
                          </div>
                          <select
                            value={editingProduct.subcategory || ''}
                            onChange={e => setEditingProduct({ ...editingProduct, subcategory: e.target.value })}
                            className="h-9 w-full px-3 bg-secondary/50 border border-border rounded-md text-xs"
                          >
                            <option value="">Select subcategory...</option>
                            {subcats.map(sc => (
                              <option key={sc.slug} value={sc.name}>
                                {sc.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })()}

                    <div>
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">
                        Price (৳) *
                      </Label>
                      <Input
                        required
                        type="number"
                        min="0"
                        step="any"
                        value={editingProduct.price}
                        onChange={e => setEditingProduct({ ...editingProduct, price: e.target.value })}
                        className="mt-1.5 h-10 bg-secondary/40 border-border text-xs"
                      />
                    </div>

                    <div>
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">
                        Compare Price (৳)
                      </Label>
                      <Input
                        type="number"
                        min="0"
                        step="any"
                        value={editingProduct.comparePrice}
                        onChange={e => setEditingProduct({ ...editingProduct, comparePrice: e.target.value })}
                        placeholder="Optional regular price"
                        className="mt-1.5 h-10 bg-secondary/40 border-border text-xs"
                      />
                    </div>

                    <div>
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">
                        Stock Available
                      </Label>
                      <Input
                        type="number"
                        min="0"
                        value={editingProduct.stock}
                        onChange={e => setEditingProduct({ ...editingProduct, stock: e.target.value })}
                        className="mt-1.5 h-10 bg-secondary/40 border-border text-xs"
                      />
                    </div>

                    <div>
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">
                        Colors (Optional)
                      </Label>
                      <Input
                        value={editingProduct.colors}
                        onChange={e => setEditingProduct({ ...editingProduct, colors: e.target.value })}
                        placeholder="e.g. Black, White, Navy Blue"
                        className="mt-1.5 h-10 bg-secondary/40 border-border text-xs"
                      />
                      <p className="text-[10px] text-muted-foreground mt-0.5">Separate multiple colors with comma</p>
                    </div>

                    <div>
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">
                        Sizes (Optional)
                      </Label>
                      <Input
                        value={editingProduct.sizes}
                        onChange={e => setEditingProduct({ ...editingProduct, sizes: e.target.value })}
                        placeholder="e.g. S, M, L, XL, XXL"
                        className="mt-1.5 h-10 bg-secondary/40 border-border text-xs"
                      />
                      <p className="text-[10px] text-muted-foreground mt-0.5">Separate multiple sizes with comma</p>
                    </div>

                    {/* Active / Disabled Status Toggle */}
                    <div className="sm:col-span-2 p-3.5 rounded-xl border border-border bg-secondary/30 flex items-center justify-between">
                      <div>
                        <Label className="text-xs font-semibold text-foreground block">
                          Product Visibility Status
                        </Label>
                        <p className="text-[11px] text-muted-foreground">
                          {editingProduct.active !== false
                            ? 'This product is active and visible to all customers in the store.'
                            : 'This product is disabled and hidden from the store catalog and search.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingProduct({ ...editingProduct, active: editingProduct.active === false ? true : false })}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0 ${
                          editingProduct.active !== false
                            ? 'bg-green-500/15 text-green-600 border border-green-500/30 hover:bg-green-500/25'
                            : 'bg-muted text-muted-foreground border border-border hover:bg-muted/80'
                        }`}
                      >
                        {editingProduct.active !== false ? (
                          <>
                            <Check className="w-3.5 h-3.5" /> Active (Visible)
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" /> Disabled (Hidden)
                          </>
                        )}
                      </button>
                    </div>

                    {/* Multiple Images Upload Component */}
                    <div className="sm:col-span-2">
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">
                        Product Images * (Multiple allowed)
                      </Label>
                      <div className="mt-1.5 space-y-3">
                        <div className="flex items-center gap-3 flex-wrap">
                          <label className="flex items-center gap-2 px-4 h-10 rounded-md border border-border bg-secondary/40 cursor-pointer hover:bg-secondary text-xs transition-colors shrink-0">
                            <Upload className="w-3.5 h-3.5 text-muted-foreground" />
                            <span>{uploadingEditImage ? 'Uploading...' : 'Upload More Images'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              className="hidden"
                              onChange={handleEditImageUpload}
                              disabled={uploadingEditImage}
                            />
                          </label>
                          <span className="text-[11px] text-muted-foreground">
                            Upload one or multiple photos (JPG, PNG, WebP)
                          </span>
                        </div>

                        {/* Uploaded Images Thumbnails */}
                        {(editingProduct.images || editingProduct.image) && (
                          <div className="flex gap-2.5 flex-wrap pt-1">
                            {(editingProduct.images ? editingProduct.images.split(',').filter(Boolean) : [editingProduct.image]).map((imgUrl: string, idx: number) => (
                              <div key={idx} className="relative w-16 h-16 rounded-lg overflow-hidden border border-border bg-background group shrink-0">
                                <Image src={safeImgSrc(imgUrl)} alt={`Product ${idx + 1}`} fill className="object-cover" />
                                <button
                                  type="button"
                                  onClick={() => removeEditProductImage(idx)}
                                  className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white"
                                  title="Remove photo"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                                {idx === 0 && (
                                  <span className="absolute bottom-0 inset-x-0 bg-foreground/80 text-background text-[8px] text-center font-medium py-0.5">
                                    Main
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">
                        Description
                      </Label>
                      <Textarea
                        value={editingProduct.description}
                        onChange={e => setEditingProduct({ ...editingProduct, description: e.target.value })}
                        rows={3}
                        className="mt-1.5 w-full p-3 bg-secondary/40 border border-border rounded-md text-xs resize-none"
                        placeholder="Describe craftsmanship, materials, dimensions..."
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <Label className="text-[10px] tracking-wider uppercase text-muted-foreground">
                        Tags
                      </Label>
                      <Input
                        value={editingProduct.tags}
                        onChange={e => setEditingProduct({ ...editingProduct, tags: e.target.value })}
                        className="mt-1.5 h-10 bg-secondary/40 border-border text-xs"
                        placeholder="luxury, handmade, authentic"
                      />
                    </div>

                    {/* Product Specifications */}
                    <div className="sm:col-span-2 pt-2 border-t border-border/60">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <Label className="text-[10px] tracking-wider uppercase text-muted-foreground font-semibold">
                            Product Specifications (Optional)
                          </Label>
                          <p className="text-[11px] text-muted-foreground">Add custom details like Material, Color, Size, Warranty, etc.</p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs gap-1 border-border"
                          onClick={addEditProductSpec}
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Specification
                        </Button>
                      </div>

                      {(editingProduct.specs || []).length > 0 && (
                        <div className="space-y-2 mt-3">
                          {editingProduct.specs.map((spec: any, idx: number) => (
                            <div key={idx} className="flex items-center gap-2">
                              <Input
                                placeholder="Label (e.g. Material)"
                                value={spec.label}
                                onChange={e => updateEditProductSpec(idx, 'label', e.target.value)}
                                className="h-9 bg-secondary/40 border-border text-xs flex-1"
                              />
                              <Input
                                placeholder="Value (e.g. 100% Cotton)"
                                value={spec.value}
                                onChange={e => updateEditProductSpec(idx, 'value', e.target.value)}
                                className="h-9 bg-secondary/40 border-border text-xs flex-1"
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-9 w-9 text-muted-foreground hover:text-destructive shrink-0"
                                onClick={() => removeEditProductSpec(idx)}
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <DialogFooter className="pt-3 border-t border-border">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setEditingProduct(null)}
                      className="text-xs h-9 px-4"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={updatingProduct}
                      className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-9 px-6 font-medium shadow-sm"
                    >
                      {updatingProduct ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
                      Save Changes
                    </Button>
                  </DialogFooter>
                </div>
              </form>
            )}
          </DialogContent>
        </Dialog>

        {/* ─── Delete Product Confirmation Modal ─── */}
        <Dialog open={!!deleteConfirmProduct} onOpenChange={open => { if (!open) setDeleteConfirmProduct(null); }}>
          <DialogContent className="max-w-md bg-card border-border p-6">
            <DialogHeader className="mb-2">
              <div className="w-12 h-12 rounded-full bg-destructive/10 border border-destructive/20 flex items-center justify-center mb-2">
                <Trash2 className="w-6 h-6 text-destructive" />
              </div>
              <DialogTitle className="text-base font-semibold">
                Delete Product
              </DialogTitle>
              <p className="text-xs text-muted-foreground mt-1">
                Are you sure you want to delete this product?
              </p>
            </DialogHeader>

            {deleteConfirmProduct && (
              <div className="space-y-3.5 my-3">
                <div className="p-3 rounded-xl bg-secondary/50 border border-border flex items-center gap-3">
                  <div className="w-12 h-12 rounded-lg bg-background border border-border overflow-hidden relative shrink-0">
                    {deleteConfirmProduct.image ? (
                      <Image src={safeImgSrc(deleteConfirmProduct.image)} alt={deleteConfirmProduct.name} fill className="object-cover" />
                    ) : (
                      <Package className="w-6 h-6 text-muted-foreground m-auto mt-3" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold truncate text-foreground">{deleteConfirmProduct.name}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Price: ৳{deleteConfirmProduct.price?.toLocaleString()} · Stock: {deleteConfirmProduct.stock ?? 0}
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-300 leading-relaxed">
                  <strong>Notice:</strong> If this product was previously purchased in any order, it will be securely archived to safeguard order invoices and receipts while removing it completely from public browsing and your active catalog.
                </div>
              </div>
            )}

            <DialogFooter className="pt-2 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteConfirmProduct(null)}
                className="text-xs h-9 px-4"
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={deletingProduct}
                onClick={confirmDeleteProduct}
                className="bg-destructive hover:bg-destructive/90 text-destructive-foreground text-xs h-9 px-5 font-medium shadow-sm"
              >
                {deletingProduct ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Trash2 className="w-3.5 h-3.5 mr-1.5" />}
                Delete Product
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
