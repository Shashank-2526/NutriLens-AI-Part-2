import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../context/AuthContext'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { AuthPage } from '../pages/AuthPage'
import { ChatPage } from '../pages/ChatPage'
import { DashboardPage } from '../pages/DashboardPage'
import { GoogleCallbackPage } from '../pages/GoogleCallbackPage'
import { HistoryPage } from '../pages/HistoryPage'
import { LandingPage } from '../pages/LandingPage'
import { MealPlannerPage } from '../pages/MealPlannerPage'
import { NutriScanPage } from '../pages/NutriScanPage'
import { NutritionAnalysisPage } from '../pages/NutritionAnalysisPage'
import { ProfilePage } from '../pages/ProfilePage'
import { RecommendationsPage } from '../pages/RecommendationsPage'
import { ReportsPage } from '../pages/ReportsPage'
import { SettingsPage } from '../pages/SettingsPage'
import { ShoppingPage } from '../pages/ShoppingPage'
import { TrackingPage } from '../pages/TrackingPage'
import { ProtectedRoute, PublicOnlyRoute } from './ProtectedRoute'

export function AppRouter() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<AuthPage />} />
            <Route path="/register" element={<AuthPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/analysis" element={<NutritionAnalysisPage />} />
              <Route path="/nutriscan" element={<NutriScanPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/recommendations" element={<RecommendationsPage />} />
              <Route path="/meal-planner" element={<MealPlannerPage />} />
              <Route path="/chat" element={<ChatPage />} />
              <Route path="/tracking" element={<TrackingPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/shopping" element={<ShoppingPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
          </Route>

          <Route path="/" element={<LandingPage />} />
          <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
