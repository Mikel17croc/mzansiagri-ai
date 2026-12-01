import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Spinner } from "@/components/ui/feedback";
import { RedirectIfAuthed, RequireAdmin, RequireAuth } from "@/components/Guards";
import AppLayout from "@/layouts/AppLayout";
const AddLivestock = lazy(() => import("@/pages/AddLivestock"));
const AdminDashboard = lazy(() => import("@/pages/admin/AdminDashboard"));
const AdminUsers = lazy(() => import("@/pages/admin/AdminUsers"));
const Assistant = lazy(() => import("@/pages/Assistant"));
const ForgotPassword = lazy(() => import("@/pages/auth/ForgotPassword"));
const Login = lazy(() => import("@/pages/auth/Login"));
const Register = lazy(() => import("@/pages/auth/Register"));
const ResetPassword = lazy(() => import("@/pages/auth/ResetPassword"));
const Breeding = lazy(() => import("@/pages/Breeding"));
const BreedingCalendar = lazy(() => import("@/pages/BreedingCalendar"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Farms = lazy(() => import("@/pages/Farms"));
const FinanceDashboard = lazy(() => import("@/pages/FinanceDashboard"));
const Health = lazy(() => import("@/pages/Health"));
const Landing = lazy(() => import("@/pages/Landing"));
const Livestock = lazy(() => import("@/pages/Livestock"));
const LivestockProfile = lazy(() => import("@/pages/LivestockProfile"));
const Notifications = lazy(() => import("@/pages/Notifications"));
const Settings = lazy(() => import("@/pages/Settings"));
const Transactions = lazy(() => import("@/pages/Transactions"));

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<RedirectIfAuthed><Login /></RedirectIfAuthed>} />
      <Route path="/register" element={<RedirectIfAuthed><Register /></RedirectIfAuthed>} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route element={<RequireAuth />}>
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="farms" element={<Farms />} />
          <Route path="livestock" element={<Livestock />} />
          <Route path="livestock/new" element={<AddLivestock />} />
          <Route path="livestock/:id" element={<LivestockProfile />} />
          <Route path="breeding" element={<Breeding />} />
          <Route path="breeding/calendar" element={<BreedingCalendar />} />
          <Route path="health" element={<Health />} />
          <Route path="finance" element={<FinanceDashboard />} />
          <Route path="finance/transactions" element={<Transactions />} />
          <Route path="assistant" element={<Assistant />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route element={<RequireAdmin />}>
          <Route path="/admin" element={<AppLayout admin />}>
            <Route index element={<AdminDashboard />} />
            <Route path="users" element={<AdminUsers />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
