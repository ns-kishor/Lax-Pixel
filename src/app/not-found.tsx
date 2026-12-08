import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Page Not Found | Lax Pixel',
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 text-center bg-background text-foreground">
      <p className="text-xs tracking-[0.25em] uppercase text-muted-foreground mb-3">404 — Not Found</p>
      <h1 className="text-3xl sm:text-4xl font-light tracking-wide mb-3">
        This page could not be found
      </h1>
      <p className="text-sm text-muted-foreground max-w-md mb-8">
        The product, store, or page you are looking for may have been moved or is no longer available.
      </p>
      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="px-5 py-2.5 rounded-lg bg-foreground text-background text-xs font-medium tracking-wider uppercase hover:opacity-90 transition-opacity"
        >
          Back to Home
        </Link>
        <Link
          href="/shop"
          className="px-5 py-2.5 rounded-lg border border-border text-xs font-medium tracking-wider uppercase hover:bg-secondary transition-colors"
        >
          Browse Shop
        </Link>
      </div>
    </div>
  );
}
