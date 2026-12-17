import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import ActivitiesPage from './pages/ActivitiesPage'
import BudgetsPage from './pages/BudgetsPage'
import DashboardPage from './pages/DashboardPage'
import DecisionsPage from './pages/DecisionsPage'
import LoginPage from './pages/LoginPage'
import ResourcesPage from './pages/ResourcesPage'
import RisksPage from './pages/RisksPage'
import ScenarioEditorPage from './pages/ScenarioEditorPage'
import ScenariosPage from './pages/ScenariosPage'
import SimulationPage from './pages/SimulationPage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/scenarios" replace />} />
          <Route path="scenarios" element={<ScenariosPage />} />
          <Route path="scenarios/new" element={<ScenarioEditorPage />} />
          <Route path="activities" element={<ActivitiesPage />} />
          <Route path="resources" element={<ResourcesPage />} />
          <Route path="budgets" element={<BudgetsPage />} />
          <Route path="risks" element={<RisksPage />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="simulation" element={<SimulationPage />} />
          <Route path="decisions" element={<DecisionsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/scenarios" replace />} />
    </Routes>
  )
}
