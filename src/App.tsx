import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import Home from './pages/Home';
import Report from './pages/Report';
import CertificatePage from './pages/CertificatePage';
import Verify from './pages/Verify';
import Registry from './pages/Registry';
import Method from './pages/Method';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/u/:username" element={<Report />} />
          <Route path="/c/:id" element={<CertificatePage />} />
          <Route path="/verify" element={<Verify />} />
          <Route path="/registry" element={<Registry />} />
          <Route path="/method" element={<Method />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
