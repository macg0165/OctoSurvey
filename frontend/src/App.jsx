import { BrowserRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import TakeSurvey from './pages/TakeSurvey.jsx'
import CreateSurvey from './pages/CreateSurvey.jsx'
import Results from './pages/Results.jsx'
import './App.css'

function App() {
  return (
    <BrowserRouter>
      <header className="navbar">
        <nav className="nav-links" aria-label="Main navigation">
          <NavLink
            to="/take-survey"
            className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
          >
            Take Survey
          </NavLink>
          <NavLink
            to="/create-survey"
            className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
          >
            Create Survey
          </NavLink>
          <NavLink
            to="/results"
            className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
          >
            Results
          </NavLink>
        </nav>
      </header>

      <main className="main-content">
        <Routes>
          <Route path="/" element={<Navigate to="/take-survey" replace />} />
          <Route path="/take-survey" element={<TakeSurvey />} />
          <Route path="/create-survey" element={<CreateSurvey />} />
          <Route path="/results" element={<Results />} />
          <Route
            path="*"
            element={
              <section className="page">
                <h1>404</h1>
                <p>Page not found.</p>
              </section>
            }
          />
        </Routes>
      </main>
    </BrowserRouter>
  )
}

export default App
