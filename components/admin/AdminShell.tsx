"use client";

import { useState, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import AdminSidebar from "./AdminSidebar";
import { Menu } from "lucide-react";

export default function AdminShell({
  children,
  userFooter,
}: {
  children: React.ReactNode;
  userFooter?: React.ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const mainRef = useRef<HTMLElement>(null);

  // Instantly reset scroll to top on tab change so user is never stuck scrolled down
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  return (
    <div className="flex min-h-screen w-full bg-[#080808] text-zinc-100 font-sans">
      {/* Sidebar with App Shell prefetching */}
      <AdminSidebar
        isOpen={mobileMenuOpen}
        setIsOpen={setMobileMenuOpen}
        userFooter={userFooter}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Sticky Mobile Toggle Header (Only on small screens) */}
        <div className="sticky top-0 z-20 lg:hidden p-3 flex items-center justify-between border-b border-[#1c1c1c] bg-[#0c0c0c] shrink-0">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="p-1.5 rounded-lg bg-[#181818] border border-[#262626] text-zinc-300 hover:text-white outline-none focus:outline-none"
            aria-label="Open sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="text-xs font-semibold text-zinc-300">
            Admin Panel
          </span>
          <div className="w-8" />
        </div>

        <main ref={mainRef} className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          <div className="max-w-6xl mx-auto space-y-6 pb-12 min-w-0">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/70 z-30 lg:hidden backdrop-blur-xs transition-opacity"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
    </div>
  );
}
