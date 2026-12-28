import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { BuyModeProvider } from './context/BuyModeContext';
import { CatalogProvider } from './context/CatalogContext';
import { CompareProvider } from './context/CompareContext';
import { LanguageProvider } from './context/LanguageContext';
import { SavedProvider } from './context/SavedContext';
import { RouterProvider, useRouter } from './lib/router';
import { AuthPage } from './pages/AuthPage';
import { BatchRecordPage } from './pages/BatchRecordPage';
import { HomePage } from './pages/HomePage';
import { OrderPage } from './pages/OrderPage';
import { OrdersPage } from './pages/OrdersPage';
import { ProducerPage } from './pages/ProducerPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductsPage } from './pages/ProductsPage';
import { TrendingPage } from './pages/TrendingPage';

function AppRoutes() {
  const { location } = useRouter();
  const path = location.pathname.replace(/\/+$/, '') || '/';

  if (path === '/') {
    return (
      <AppShell>
        <HomePage />
      </AppShell>
    );
  }

  if (path === '/login' || path === '/auth' || path === '/account') {
    return (
      <AppShell>
        <AuthPage />
      </AppShell>
    );
  }

  if (path === '/products') {
    return (
      <AppShell>
        <ProductsPage />
      </AppShell>
    );
  }

  if (path === '/trending') {
    return (
      <AppShell>
        <TrendingPage />
      </AppShell>
    );
  }

  if (path.startsWith('/products/')) {
    const productId = path.slice('/products/'.length);
    return (
      <AppShell hideBottomBarOnMobile>
        <ProductDetailPage productId={productId} />
      </AppShell>
    );
  }

  if (path === '/order') {
    return (
      <AppShell>
        <OrderPage />
      </AppShell>
    );
  }

  if (path.startsWith('/order/') || path === '/orders') {
    return (
      <AppShell>
        <OrdersPage />
      </AppShell>
    );
  }

  if (path === '/producer') {
    return (
      <AppShell>
        <ProducerPage />
      </AppShell>
    );
  }

  if (path.startsWith('/p/')) {
    const code = path.slice('/p/'.length);
    return (
      <AppShell>
        <BatchRecordPage code={code} />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <HomePage />
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <CatalogProvider>
            <BuyModeProvider>
              <SavedProvider>
                <CompareProvider>
                  <RouterProvider>
                    <AppRoutes />
                  </RouterProvider>
                </CompareProvider>
              </SavedProvider>
            </BuyModeProvider>
          </CatalogProvider>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
