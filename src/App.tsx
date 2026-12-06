import { useCallback } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import TopBar from '@/components/TopBar';
import HomePage from '@/pages/HomePage';
import NewsDetailPage from '@/pages/NewsDetailPage';
import ProvincePage from '@/pages/ProvincePage';
import CategoryPage from '@/pages/CategoryPage';
import SearchPage from '@/pages/SearchPage';
import TagPage from '@/pages/TagPage';
import ArchiveDetailPage from '@/pages/ArchiveDetailPage';
import LoginPage from '@/pages/LoginPage';
import AdminPage from '@/pages/AdminPage';
import SettingsPage from '@/pages/SettingsPage';
import ArchivePage from '@/pages/ArchivePage';
import SubmitNewsPage from '@/pages/SubmitNewsPage';
import NotFoundPage from '@/pages/NotFoundPage';

function Shell() {
  const navigate = useNavigate();
  const location = useLocation();

  const onSearch = useCallback(
    (q: string) => {
      if (q) navigate(`/ara?q=${encodeURIComponent(q)}`);
    },
    [navigate],
  );

  // Giriş sayfasında üst barı gizle
  const hideBar = location.pathname === '/giris';

  return (
    <div className="flex min-h-screen flex-col bg-cream-50">
      {!hideBar && <TopBar onSearch={onSearch} />}
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/haber/:id" element={<NewsDetailPage />} />
          <Route path="/il/:code" element={<ProvincePage />} />
          <Route path="/kategori/:key" element={<CategoryPage />} />
          <Route path="/etiket/:tag" element={<TagPage />} />
          <Route path="/ara" element={<SearchPage />} />
          <Route path="/arsiv" element={<ArchivePage />} />
          <Route path="/arsiv/:id" element={<ArchiveDetailPage />} />
          <Route path="/haber-paylas" element={<SubmitNewsPage />} />
          <Route path="/giris" element={<LoginPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/ayarlar" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </AuthProvider>
  );
}