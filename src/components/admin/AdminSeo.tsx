'use client';

import { useEffect, useState } from 'react';
import { adminHeaders } from '@/lib/admin-utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
  Globe, Search, CheckCircle2, AlertTriangle, RefreshCw, ExternalLink,
  Pencil, Loader2, FileCode2, ShoppingBag, ShieldCheck, Sparkles
} from 'lucide-react';
import { useStore } from '@/lib/store';

interface SeoMigrationReport {
  scanned: number;
  alreadyOptimized: number;
  updated: number;
  missingInfo: number;
  manualReviewRequired: number;
  failed: number;
  categoriesUpdated: number;
}

export function AdminSeo() {
  const { showToast } = useStore();
  const [loading, setLoading] = useState(true);
  const [migrating, setMigrating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [migrationReport, setMigrationReport] = useState<SeoMigrationReport | null>(null);
  const [editingProduct, setEditingProduct] = useState<any>(null);

  const loadSeoData = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/seo', { headers: adminHeaders() });
      if (res.ok) {
        setData(await res.json());
      } else {
        showToast('Failed to load SEO diagnostics', 'error');
      }
    } catch {
      showToast('Network error loading SEO data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSeoData();
  }, []);

  const handleBulkMigrate = async () => {
    setMigrating(true);
    try {
      const res = await fetch('/api/admin/seo', {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({ action: 'MIGRATE_ALL' }),
      });
      const json = await res.json();
      if (res.ok && json.report) {
        setMigrationReport(json.report);
        showToast(`SEO migration complete: ${json.report.updated} products updated`);
        loadSeoData();
      } else {
        showToast(json.error || 'Migration failed', 'error');
      }
    } catch {
      showToast('Failed to execute SEO migration', 'error');
    } finally {
      setMigrating(false);
    }
  };

  const handleSaveProductSeo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/seo', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          id: editingProduct.id,
          seoTitle: editingProduct.seoTitle,
          seoDescription: editingProduct.seoDescription,
          slug: editingProduct.slug,
          imageAlt: editingProduct.imageAlt,
          seoManualOverride: editingProduct.seoManualOverride,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        showToast(
          json.slugChanged
            ? 'SEO metadata saved & 301 redirect created for old slug!'
            : 'SEO metadata updated successfully!'
        );
        setEditingProduct(null);
        loadSeoData();
      } else {
        showToast(json.error || 'Failed to save SEO metadata', 'error');
      }
    } catch {
      showToast('Error saving SEO metadata', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const overview = data?.overview || {};
  const products = (data?.products || []).filter((p: any) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      (p.slug || '').toLowerCase().includes(q) ||
      (p.seoTitle || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-light tracking-wide flex items-center gap-2">
            <Globe className="w-5 h-5 text-primary" /> Enterprise SEO & Search Engine Control
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Automated metadata, Schema.org structured data, XML sitemaps, and Google Shopping feed management.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadSeoData} className="h-9 text-xs gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </Button>
          <Button
            size="sm"
            onClick={handleBulkMigrate}
            disabled={migrating}
            className="h-9 text-xs gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {migrating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Run Bulk SEO Migration
          </Button>
        </div>
      </div>

      {/* Migration Report Banner */}
      {migrationReport && (
        <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/30 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-green-600 dark:text-green-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Existing Product & Category SEO Migration Report
            </span>
            <button onClick={() => setMigrationReport(null)} className="text-muted-foreground hover:text-foreground">
              Dismiss
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2 pt-1">
            <div className="p-2 rounded bg-background/60">Scanned: <strong>{migrationReport.scanned}</strong></div>
            <div className="p-2 rounded bg-background/60">Already OK: <strong>{migrationReport.alreadyOptimized}</strong></div>
            <div className="p-2 rounded bg-background/60">Updated: <strong>{migrationReport.updated}</strong></div>
            <div className="p-2 rounded bg-background/60">Missing Info: <strong>{migrationReport.missingInfo}</strong></div>
            <div className="p-2 rounded bg-background/60">Needs Review: <strong>{migrationReport.manualReviewRequired}</strong></div>
            <div className="p-2 rounded bg-background/60">Failed: <strong>{migrationReport.failed}</strong></div>
            <div className="p-2 rounded bg-background/60">Categories: <strong>{migrationReport.categoriesUpdated}</strong></div>
          </div>
        </div>
      )}

      {/* Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-card border border-border">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Published Products</p>
          <p className="text-2xl font-light mt-1">{overview.totalPublishedProducts ?? 0}</p>
          <p className="text-[11px] text-green-600 mt-1">{overview.optimizedCount ?? 0} SEO Optimized</p>
        </div>
        <div className="p-4 rounded-xl bg-card border border-border">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Needs Review / Pending</p>
          <p className="text-2xl font-light mt-1">{(overview.needsReviewCount ?? 0) + (overview.pendingCount ?? 0)}</p>
          <p className="text-[11px] text-amber-600 mt-1">{overview.missingAltCount ?? 0} missing image alt</p>
        </div>
        <div className="p-4 rounded-xl bg-card border border-border">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Indexable vs Noindex</p>
          <p className="text-2xl font-light mt-1">{overview.indexablePagesCount ?? 0}</p>
          <p className="text-[11px] text-muted-foreground mt-1">{overview.noindexRoutesCount ?? 11} private routes noindexed</p>
        </div>
        <div className="p-4 rounded-xl bg-card border border-border">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Duplicates & Redirects</p>
          <p className="text-2xl font-light mt-1">{overview.redirectsCount ?? 0} <span className="text-xs text-muted-foreground">301s</span></p>
          <p className="text-[11px] text-muted-foreground mt-1">
            {overview.duplicateTitlesCount ?? 0} dup titles · {overview.duplicateDescriptionsCount ?? 0} dup descs
          </p>
        </div>
      </div>

      {/* Sitemaps, Robots & Merchant Center Endpoints */}
      <div className="p-4 rounded-xl bg-card border border-border space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2">
          <FileCode2 className="w-4 h-4 text-primary" /> Live Sitemaps, Robots & Google Merchant Feed
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
          {[
            { label: 'Master Sitemap Index', path: '/sitemap.xml' },
            { label: 'Products Sitemap', path: '/sitemap-products.xml' },
            { label: 'Categories Sitemap', path: '/sitemap-categories.xml' },
            { label: 'Pages & Stores Sitemap', path: '/sitemap-pages.xml' },
            { label: 'Images Sitemap', path: '/sitemap-images.xml' },
            { label: 'Robots.txt', path: '/robots.txt' },
            { label: 'Google Merchant XML Feed', path: '/api/feeds/google-merchant.xml' },
          ].map((item) => (
            <a
              key={item.path}
              href={item.path}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-2.5 rounded-lg bg-secondary/40 hover:bg-secondary border border-border transition-colors"
            >
              <span className="font-medium truncate">{item.label}</span>
              <ExternalLink className="w-3.5 h-3.5 text-muted-foreground shrink-0 ml-2" />
            </a>
          ))}
        </div>
      </div>

      {/* Duplicate Warnings */}
      {(data?.duplicateTitles?.length > 0 || data?.duplicateDescriptions?.length > 0) && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs space-y-1.5">
          <p className="font-semibold text-amber-600 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" /> Duplicate SEO Metadata Detected
          </p>
          <p className="text-muted-foreground">
            Found {data.duplicateTitles.length} duplicate title group(s) and {data.duplicateDescriptions.length} duplicate description group(s). Edit individual products below to make them unique.
          </p>
        </div>
      )}

      {/* Product SEO Management Table */}
      <div className="p-4 rounded-xl bg-card border border-border space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-primary" /> Product SEO Manager ({products.length})
          </h3>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by name, slug, or SEO title..."
              className="pl-8 h-9 text-xs bg-secondary/40"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                <th className="py-2.5 pr-3">Product</th>
                <th className="py-2.5 px-3">SEO Title & Slug</th>
                <th className="py-2.5 px-3">Completeness</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {products.slice(0, 50).map((p: any) => (
                <tr key={p.id} className="hover:bg-secondary/20">
                  <td className="py-3 pr-3">
                    <p className="font-medium text-foreground truncate max-w-[180px]">{p.name}</p>
                    <p className="text-[10px] text-muted-foreground">{p.category?.name || 'Uncategorized'}</p>
                  </td>
                  <td className="py-3 px-3">
                    <p className="font-medium truncate max-w-[260px]">{p.seoTitle || '— Not generated —'}</p>
                    <p className="text-[10px] text-muted-foreground font-mono truncate max-w-[260px]">/product/{p.slug}</p>
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{p.completeness?.score ?? 0}%</span>
                      {p.completeness?.missing?.length > 0 && (
                        <span className="text-[10px] text-muted-foreground truncate max-w-[140px]">
                          Missing: {p.completeness.missing.join(', ')}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${
                          p.seoStatus === 'OPTIMIZED'
                            ? 'bg-green-500/10 text-green-600 border-green-500/30'
                            : 'bg-amber-500/10 text-amber-600 border-amber-500/30'
                        }`}
                      >
                        {p.seoStatus || 'PENDING'}
                      </Badge>
                      {p.seoManualOverride && (
                        <Badge variant="outline" className="text-[9px] bg-blue-500/10 text-blue-600 border-blue-500/30">
                          Manual
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-[11px] gap-1"
                      onClick={() =>
                        setEditingProduct({
                          id: p.id,
                          name: p.name,
                          slug: p.slug,
                          seoTitle: p.seoTitle || '',
                          seoDescription: p.seoDescription || '',
                          imageAlt: p.imageAlt || '',
                          seoManualOverride: Boolean(p.seoManualOverride),
                        })
                      }
                    >
                      <Pencil className="w-3 h-3" /> Edit SEO
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Product SEO Dialog */}
      <Dialog open={!!editingProduct} onOpenChange={(open) => { if (!open) setEditingProduct(null); }}>
        <DialogContent className="max-w-xl bg-card border-border p-6">
          {editingProduct && (
            <form onSubmit={handleSaveProductSeo} className="space-y-4">
              <DialogHeader>
                <DialogTitle className="text-base font-semibold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-primary" /> Edit Product SEO: {editingProduct.name}
                </DialogTitle>
              </DialogHeader>

              {/* Google SERP Preview */}
              <div className="p-3.5 rounded-xl bg-secondary/40 border border-border space-y-1">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Search Appearance Preview</p>
                <p className="text-xs text-green-700 dark:text-green-400 font-mono truncate">
                  https://lax-pixel.live/product/{editingProduct.slug}
                </p>
                <p className="text-sm font-medium text-blue-600 dark:text-blue-400 truncate">
                  {editingProduct.seoTitle || editingProduct.name}
                </p>
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {editingProduct.seoDescription || 'No meta description set yet.'}
                </p>
              </div>

              <div>
                <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">SEO Title</Label>
                <Input
                  value={editingProduct.seoTitle}
                  onChange={(e) => setEditingProduct({ ...editingProduct, seoTitle: e.target.value })}
                  className="mt-1 h-9 text-xs bg-secondary/40"
                  placeholder="Product Name | Lax Pixel"
                />
                <p className="text-[10px] text-muted-foreground mt-1">{editingProduct.seoTitle.length} / 65 characters</p>
              </div>

              <div>
                <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Meta Description</Label>
                <Textarea
                  rows={3}
                  value={editingProduct.seoDescription}
                  onChange={(e) => setEditingProduct({ ...editingProduct, seoDescription: e.target.value })}
                  className="mt-1 text-xs bg-secondary/40"
                  placeholder="Unique 140-160 character description..."
                />
                <p className="text-[10px] text-muted-foreground mt-1">{editingProduct.seoDescription.length} / 160 characters</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">URL Slug (Auto 301 Redirect if changed)</Label>
                  <Input
                    value={editingProduct.slug}
                    onChange={(e) => setEditingProduct({ ...editingProduct, slug: e.target.value })}
                    className="mt-1 h-9 text-xs font-mono bg-secondary/40"
                  />
                </div>
                <div>
                  <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Primary Image Alt Text</Label>
                  <Input
                    value={editingProduct.imageAlt}
                    onChange={(e) => setEditingProduct({ ...editingProduct, imageAlt: e.target.value })}
                    className="mt-1 h-9 text-xs bg-secondary/40"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={editingProduct.seoManualOverride}
                  onChange={(e) => setEditingProduct({ ...editingProduct, seoManualOverride: e.target.checked })}
                  className="rounded border-border"
                />
                <span>Preserve manual SEO overrides (prevent auto-overwrite on product edits)</span>
              </label>

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setEditingProduct(null)} className="text-xs">
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={saving} className="text-xs bg-primary text-primary-foreground">
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                  Save SEO Metadata
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
