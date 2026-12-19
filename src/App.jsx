import { useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Header, { MobileNav } from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import Home from './pages/Home.jsx';
import Places from './pages/Places.jsx';
import PlaceDetail from './pages/PlaceDetail.jsx';
import Booking from './pages/Booking.jsx';
import MyBookings from './pages/MyBookings.jsx';
import Profile from './pages/Profile.jsx';
import Login from './pages/Login.jsx';
import Guides from './pages/Guides.jsx';
import Events from './pages/Events.jsx';
import EventDetail from './pages/EventDetail.jsx';
import PointsMall from './pages/PointsMall.jsx';
import AppDownload from './pages/AppDownload.jsx';
import AdminShell from './admin/AdminShell.jsx';
import NotFound from './pages/NotFound.jsx';
import SupportChat from './components/SupportChat.jsx';
import AppDownloadFab from './components/AppDownloadFab.jsx';
import Support from './pages/Support.jsx';
import EventPopup from './components/EventPopup.jsx';
import CheckinPopup from './components/CheckinPopup.jsx';
import { SiteProvider } from './context/SiteContext.jsx';
import { CurrencyProvider } from './context/CurrencyContext.jsx';

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  const { pathname } = useLocation();

  // 后台管理系统完全独立：不加载门户的导航、页脚与客服组件
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return <AdminShell />;
  }

  // 在线客服独立页：隐藏页脚（探索/帮助等栏目）与底部导航，给对话框留足空间
  const isSupportPage = pathname === '/support';

  return (
    <SiteProvider>
      <CurrencyProvider>
      <div className="app-shell">
        <ScrollTop />
        <Header />
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/places" element={<Places />} />
            <Route path="/places/:id" element={<PlaceDetail />} />
            <Route path="/book/:id" element={<Booking />} />
            <Route path="/my-bookings" element={<MyBookings />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/login" element={<Login />} />
            <Route path="/guides" element={<Guides />} />
            <Route path="/events" element={<Events />} />
            <Route path="/events/:id" element={<EventDetail />} />
            <Route path="/points-mall" element={<PointsMall />} />
            <Route path="/app-download" element={<AppDownload />} />
            <Route path="/support" element={<Support />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        {!isSupportPage && <Footer />}
        {!isSupportPage && <MobileNav />}
        <SupportChat />
        {!isSupportPage && <AppDownloadFab />}
        <EventPopup />
        <CheckinPopup />
      </div>
      </CurrencyProvider>
    </SiteProvider>
  );
}
