import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
// Add page imports here
import Home from "@/pages/Home";
import Favorites from "@/pages/Favorites";
import StoreOffers from "@/pages/StoreOffers";
import Comparisons from "@/pages/Comparisons";
import Search from "@/pages/Search";
import ProductDetail from "@/pages/ProductDetail";
import ShoppingList from "@/pages/ShoppingList";
import AdminPanel from "@/pages/AdminPanel";
import PriceTest from "@/pages/PriceTest";
import Fuel from "@/pages/Fuel";
import Layout from "@/components/Layout";
import ProtectedRoute from "@/components/ProtectedRoute";
import LoginRedirect from "@/components/LoginRedirect";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <Routes>
      {/* Add your page Route elements here */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      {/* Offentlige priser: forside, søk, produktdetaljer og drivstoffpriser uten innlogging */}
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/tilbud" element={<StoreOffers />} />
        <Route path="/sammenligninger" element={<Comparisons />} />
        <Route path="/sok" element={<Search />} />
        <Route path="/produkt/:id" element={<ProductDetail />} />
        <Route path="/drivstoff" element={<Fuel />} />
        <Route path="/handleliste" element={<ShoppingList />} />
        <Route path="/favoritter" element={<Favorites />} />
      </Route>
      {/* Innlogging kreves fortsatt for private prisrapporter og admin */}
      <Route element={<ProtectedRoute unauthenticatedElement={<LoginRedirect />} />}>
        <Route element={<Layout />}>
          <Route path="/admin" element={<AdminPanel />} />
          <Route path="/pristest" element={<PriceTest />} />
        </Route>
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App