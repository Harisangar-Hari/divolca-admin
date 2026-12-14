//src/components/Layout.tsx
import { useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";

export default function Layout() {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex h-screen bg-[#F3F6FF] ">

      {/* ================= SIDEBAR ================= */}
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-40 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <div
        className={`
          fixed md:static z-50 h-full border-r border-[#E5ECFF] shadow-[0_0_30px_rgba(47,91,232,0.10)]
          transition-transform duration-300
          ${open ? "translate-x-0" : "-translate-x-full"}
          md:translate-x-0
          w-64
        `}
      >
        <Sidebar close={() => setOpen(false)} />
      </div>

      {/* ================= MAIN AREA ================= */}
      <div className="flex-1 flex flex-col min-h-screen min-w-0">

        {/* TOP BAR (mobile only) */}
        <div className="md:hidden flex items-center p-3 bg-white/90 backdrop-blur border-b border-[#E5ECFF]">
          <button
            onClick={() => setOpen(true)}
            className="text-2xl"
          >
            ☰
          </button>

          <h1 className="ml-3 font-bold">MYL ADMIN</h1>
        </div>

        {/* ================= PAGE CONTENT ================= */}
        <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden bg-[#F3F6FF]">

          {/* 🔥 THIS FIXES YOUR “EDGE TO EDGE UI” ISSUE */}
          <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-4">

            <Outlet />

          </div>

        </main>

      </div>
    </div>
  );
}