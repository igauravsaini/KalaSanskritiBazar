import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MultiSupplierDraftPanel } from './components/MultiSupplierDraftPanel';
import { AuthProvider } from './context/AuthContext';
import { BuyModeProvider } from './context/BuyModeContext';
import { CatalogProvider } from './context/CatalogContext';
import { CompareProvider } from './context/CompareContext';
import { LanguageProvider } from './context/LanguageContext';
import { MultiSupplierCartProvider } from './context/MultiSupplierCartContext';
import { SavedProvider } from './context/SavedContext';
import { RouterProvider, useRouter } from './lib/router';
import { AdminPage } from './pages/AdminPage';
import { AuthPage } from './pages/AuthPage';
import { BatchRecordPage } from './pages/BatchRecordPage';
import { BusinessProfilePage } from './pages/BusinessProfilePage';
import { BusinessRegisterPage } from './pages/BusinessRegisterPage';
import { BuyerDashboardPage } from './pages/BuyerDashboardPage';
import { DistrictPage } from './pages/DistrictPage';
import { HomePage } from './pages/HomePage';
import { OrderPage } from './pages/OrderPage';
import { OrdersPage } from './pages/OrdersPage';
import { ProducerPage } from './pages/ProducerPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductsPage } from './pages/ProductsPage';
import { SellerDashboardPage } from './pages/SellerDashboardPage';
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

  if (path === '/login/buyer') {
    return (
      <AppShell>
        <AuthPage modeRoute="buyer" />
      </AppShell>
    );
  }

  if (path === '/login/producer') {
    return (
      <AppShell>
        <AuthPage modeRoute="producer" />
      </AppShell>
    );
  }

  if (path === '/login' || path === '/auth' || path === '/account') {
    return (
      <AppShell>
        <AuthPage modeRoute="chooser" />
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

  if (path === '/business/register') {
    return (
      <AppShell>
        <BusinessRegisterPage />
      </AppShell>
    );
  }

  if (path.startsWith('/business/')) {
    const businessId = path.slice('/business/'.length);
    return (
      <AppShell>
        <BusinessProfilePage businessId={businessId} />
      </AppShell>
    );
  }

  if (path === '/seller' || path.startsWith('/seller/')) {
    return (
      <AppShell>
        <SellerDashboardPage />
      </AppShell>
    );
  }

  if (path === '/buyer/dashboard' || path === '/requirements/new') {
    return (
      <AppShell>
        <BuyerDashboardPage />
      </AppShell>
    );
  }

  if (path.startsWith('/requirements/')) {
    const requirementId = path.slice('/requirements/'.length);
    return (
      <AppShell>
        <BuyerDashboardPage requirementId={requirementId} />
      </AppShell>
    );
  }

  if (path.startsWith('/districts/')) {
    const districtSlug = path.slice('/districts/'.length);
    return (
      <AppShell>
        <DistrictPage districtSlug={districtSlug} />
      </AppShell>
    );
  }

  if (path === '/admin' || path.startsWith('/admin/')) {
    return (
      <AppShell>
        <AdminPage />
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
                  <MultiSupplierCartProvider>
                    <RouterProvider>
                      <AppRoutes />
                      <MultiSupplierDraftPanel variant="drawer" />
                    </RouterProvider>
                  </MultiSupplierCartProvider>
                </CompareProvider>
              </SavedProvider>
            </BuyModeProvider>
          </CatalogProvider>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
