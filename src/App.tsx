import { HashRouter, Routes, Route } from 'react-router-dom'
import { RequireMember } from './components/RequireMember'
import { RequireAdmin } from './components/RequireAdmin'
import { Home } from './pages/Home'
import { Survey } from './pages/Survey'
import { SurveyDone } from './pages/SurveyDone'
import { Results } from './pages/Results'
import { SpeedDating } from './pages/SpeedDating'
import { Admin } from './pages/Admin'
import { Beamer } from './pages/Beamer'

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<RequireMember><Home /></RequireMember>} />
        <Route path="/umfrage" element={<RequireMember><Survey /></RequireMember>} />
        <Route path="/umfrage/danke" element={<RequireMember><SurveyDone /></RequireMember>} />
        <Route path="/ergebnisse" element={<RequireMember><Results /></RequireMember>} />
        <Route path="/speeddating" element={<RequireMember><SpeedDating /></RequireMember>} />
        <Route path="/admin" element={<RequireMember><RequireAdmin><Admin /></RequireAdmin></RequireMember>} />
        <Route path="/beamer" element={<RequireMember><RequireAdmin><Beamer /></RequireAdmin></RequireMember>} />
      </Routes>
    </HashRouter>
  )
}
