import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import { useAuth } from './hooks/useAuth'
import ProjetsPage from './pages/etudiant/ProjetsPage'
import SimulationPage from './pages/etudiant/SimulationPage'
import TableauDeBordPage from './pages/etudiant/TableauDeBordPage'
import LoginPage from './pages/LoginPage'
import ClassePage from './pages/professeur/ClassePage'
import AvancementPage from './pages/professeur/AvancementPage'
import EtudiantsPage from './pages/professeur/EtudiantsPage'
import DetailPage from './pages/professeur/DetailPage'
import EditeurPage from './pages/professeur/EditeurPage'
import ScenariosPage from './pages/professeur/ScenariosPage'

export default function App() {
  const { user } = useAuth()
  return (
    <Routes>
      <Route path="/login" element={<LoginPage role="etudiant" />} />
      <Route path="/login/professeur" element={<LoginPage role="professeur" />} />

      <Route path="/etudiant" element={<ProtectedRoute role="etudiant" />}>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="projets" replace />} />
          <Route path="projets" element={<ProjetsPage />} />
          <Route path="simulation" element={<SimulationPage />} />
          <Route path="tableau-de-bord" element={<TableauDeBordPage />} />
        </Route>
      </Route>

      <Route path="/professeur" element={<ProtectedRoute role="professeur" />}>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="scenarios" replace />} />
          <Route path="scenarios" element={<ScenariosPage />} />
          <Route path="scenarios/nouveau" element={<EditeurPage />} />
          <Route path="scenarios/:id" element={<DetailPage />} />
          <Route path="scenarios/:id/modifier" element={<EditeurPage />} />
          <Route path="classe" element={<ClassePage />} />
          <Route path="etudiants" element={<EtudiantsPage />} />
          <Route path="avancement" element={<AvancementPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to={user ? `/${user.role}` : '/login'} replace />} />
    </Routes>
  )
}
