import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { NotFoundState } from "./components/StateViews";
import { CartPage } from "./pages/CartPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { CollectionDetailPage } from "./pages/CollectionDetailPage";
import { CollectionsPage } from "./pages/CollectionsPage";
import { ContentPage } from "./pages/ContentPage";
import { HomePage } from "./pages/HomePage";
import { ProductDetailPage } from "./pages/ProductDetailPage";
import { SearchPage } from "./pages/SearchPage";
import { StoreLayout } from "./pages/StoreLayout";
import { TrackOrderPage } from "./pages/TrackOrderPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/kinh-demo" replace />} />
          <Route path="/:slug" element={<StoreLayout />}>
            <Route index element={<HomePage />} />
            <Route path="collections" element={<CollectionsPage />} />
            <Route path="collections/:id" element={<CollectionDetailPage />} />
            <Route path="products/:id" element={<ProductDetailPage />} />
            <Route path="search" element={<SearchPage />} />
            <Route path="pages/:handle" element={<ContentPage />} />
            <Route path="track" element={<TrackOrderPage />} />
            <Route path="cart" element={<CartPage />} />
            <Route path="checkout" element={<CheckoutPage />} />
            <Route path="*" element={<NotFoundState />} />
          </Route>
          <Route path="*" element={<NotFoundState />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
