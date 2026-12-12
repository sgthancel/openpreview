import { Link, NavLink, Route, Routes } from "react-router-dom";
import AboutPage from "./pages/AboutPage";
import HomePage from "./pages/HomePage";

function SiteHeader() {
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" to="/" aria-label="Grow Together home">
          <img src="/mark.svg" alt="" width="42" height="42" />
          <span className="brand-copy">
            <span className="brand-name">grow together</span>
            <span className="brand-caption">NEIGHBORHOOD GARDEN</span>
          </span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          <NavLink to="/" end className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
            The garden
          </NavLink>
          <NavLink to="/about" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
            Our story
          </NavLink>
        </nav>
        <a className="header-cta" href="/#plots">
          Find a plot <span aria-hidden="true">↗</span>
        </a>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <Link className="footer-brand" to="/">
          <img src="/mark.svg" alt="" width="30" height="30" />
          <span>Good things grow here.</span>
        </Link>
        <p>Made for neighbors, with a little dirt under our nails.</p>
        <Link className="footer-link" to="/about">A little about us <span aria-hidden="true">→</span></Link>
      </div>
      <div className="footer-bottom">A shared patch of possibility · Est. 2024</div>
    </footer>
  );
}

export default function App() {
  return (
    <div className="app-shell">
      <SiteHeader />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="*" element={<HomePage />} />
      </Routes>
      <SiteFooter />
    </div>
  );
}
