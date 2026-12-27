// src/App.tsx
import { lazy, Suspense, useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "./pages/NotFound.tsx";
import { imporSegar } from "./lib/imporSegar.js";
import { layarSiap } from "./lib/versiAplikasi.js";
import LayarPembuka from "./components/LayarPembuka.jsx";
// Seluruh halaman dimuat sesuai kebutuhan. `Index` memuat ProkopimApp — aplikasi
// internal utuh — dan dulu diimpor langsung, sehingga TAMU yang membuka halaman
// publik ikut mengunduhnya lebih dulu. Memisahkannya menurunkan unduhan awal
// tamu dari 317 KB menjadi 140 KB (gzip).
const Index             = lazy(() => imporSegar(() => import("./pages/Index.tsx")));
const SuperadminPage    = lazy(() => imporSegar(() => import("./pages/SuperadminPage.jsx")));
const TamuPage          = lazy(() => imporSegar(() => import("./TamuPage.jsx")));
const PinjamRuanganPage = lazy(() => imporSegar(() => import("./pages/PinjamRuanganPage.jsx")));
const DaftarHadirPage   = lazy(() => imporSegar(() => import("./pages/DaftarHadirPage.jsx")));
const PrivasiPage       = lazy(() => imporSegar(() => import("./pages/PrivasiPage.jsx")));
const SurveiPage        = lazy(() => imporSegar(() => import("./pages/SurveiPage.jsx")));
const KonfirmasiPage    = lazy(() => imporSegar(() => import("./KonfirmasiPage.jsx")));

const queryClient = new QueryClient();

// Terpasang bersama halaman pertama: salinan luring baru diunduh sesudahnya.
const TandaSiap = () => { useEffect(layarSiap, []); return null; };

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Suspense fallback={<LayarPembuka />}>
            <TandaSiap />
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
