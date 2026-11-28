import { Footer } from '@/components/layout/footer';
import { Navbar } from '@/components/layout/navbar';
import type { ReactNode } from 'react';

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div id="page-top" className="flex flex-col min-h-screen">
      <Navbar scroll={true} />
      <main className="route-transition-main flex-1">{children}</main>
      <Footer />
    </div>
  );
}
