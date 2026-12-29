import { lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import AppLayout from "./components/layout/AppLayout";
import { AdminRoute, ProtectedRoute, PublicOnlyRoute } from "./features/auth/route-guards";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Notes = lazy(() => import("./pages/Notes"));
const Library = lazy(() => import("./pages/Library"));
const Collections = lazy(() => import("./pages/Collections"));
const Tags = lazy(() => import("./pages/Tags"));
const Documents = lazy(() => import("./pages/Documents"));
const Bookmarks = lazy(() => import("./pages/Bookmarks"));
const Activity = lazy(() => import("./pages/Activity"));
const Settings = lazy(() => import("./pages/Settings"));
const AiAssistant = lazy(() => import("./pages/AiAssistant"));
const Insights = lazy(() => import("./pages/Insights"));
const Admin = lazy(() => import("./pages/Admin"));

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Route>
        {/* Open whether or not someone is signed in: the link arrives by email. */}
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/notes" element={<Notes />} />
            <Route path="/library" element={<Library />} />
            <Route path="/favorites" element={<Library key="favorites" favoritesOnly />} />
            <Route path="/collections" element={<Collections />} />
            <Route path="/tags" element={<Tags />} />
            <Route path="/documents" element={<Documents />} />
            <Route path="/bookmarks" element={<Bookmarks />} />
            <Route path="/activity" element={<Activity />} />
            <Route path="/insights" element={<Insights />} />
            <Route path="/ai-assistant" element={<AiAssistant />} />
            <Route path="/settings" element={<Settings />} />
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<Admin />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
