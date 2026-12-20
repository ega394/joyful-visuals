// src/App.tsx
import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "./pages/NotFound.tsx";
import SuperadminPage from "./pages/SuperadminPage.jsx";
import { imporSegar } from "./lib/imporSegar.js";
// Seluruh halaman dimuat sesuai kebutuhan. `Index` memuat ProkopimApp — aplikasi
// internal utuh — dan dulu diimpor langsung, sehingga TAMU yang membuka halaman
// publik ikut mengunduhnya lebih dulu. Memisahkannya menurunkan unduhan awal
// tamu dari 317 KB menjadi 140 KB (gzip).
const Index             = lazy(() => imporSegar(() => import("./pages/Index.tsx")));
const TamuPage          = lazy(() => imporSegar(() => import("./TamuPage.jsx")));
const PinjamRuanganPage = lazy(() => imporSegar(() => import("./pages/PinjamRuanganPage.jsx")));
const DaftarHadirPage   = lazy(() => imporSegar(() => import("./pages/DaftarHadirPage.jsx")));
const PrivasiPage       = lazy(() => imporSegar(() => import("./pages/PrivasiPage.jsx")));
const SurveiPage        = lazy(() => imporSegar(() => import("./pages/SurveiPage.jsx")));
const KonfirmasiPage    = lazy(() => imporSegar(() => import("./KonfirmasiPage.jsx")));

const queryClient = new QueryClient();

const PageFallback = () => (
  <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", color: "#64748b", fontFamily: "var(--font-sans)" }}>
    Memuat…
  </div>
);

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/superadmin" element={<SuperadminPage />} />
              <Route path="/superadmin/*" element={<SuperadminPage />} />
              <Route path="/tamu" element={<TamuPage />} />
              <Route path="/pinjamruangan" element={<PinjamRuanganPage />} />
              <Route path="/daftarhadir" element={<DaftarHadirPage />} />
              <Route path="/survei/:token" element={<SurveiPage />} />
              <Route path="/k/:token" element={<KonfirmasiPage />} />
              <Route path="/privasi" element={<PrivasiPage />} />
              <Route path="/ketentuan" element={<PrivasiPage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
