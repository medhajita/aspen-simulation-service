import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import DecisionsPage from './pages/DecisionsPage'
import LoginPage from './pages/LoginPage'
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
          <Route path="simulation" element={<SimulationPage />} />
          <Route path="decisions" element={<DecisionsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/scenarios" replace />} />
    </Routes>
  )
}
