import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AnalyticsProvider } from "./contexts/AnalyticsContext";
import Index from "./pages/Index";
import About from "./pages/About";
import Portfolio from "./pages/Portfolio";
import Gallery from "./pages/Gallery";
import Contact from "./pages/Contact";
import Awards from "./pages/Awards";
import Repertoire from "./pages/Repertoire";
import Testimonials from "./pages/Testimonials";
import ShareTestimonial from "./pages/ShareTestimonial";
import Sitemap from "./pages/Sitemap";
import Blog from "./pages/Blog";
import BlogPost from "./pages/BlogPost";
import AdminDashboard from "./pages/AdminDashboard";
import WesternFluteLessonsLondon from "./pages/WesternFluteLessonsLondon";
import BansuriLessonsCroydon from "./pages/BansuriLessonsCroydon";
import FlutePerformanceEvents from "./pages/FlutePerformanceEvents";
import NotFound from "./pages/NotFound";
import Navbar from "./components/Navbar";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AnalyticsProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Navbar />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/about" element={<About />} />
            <Route path="/portfolio" element={<Portfolio />} />
            <Route path="/awards" element={<Awards />} />
            <Route path="/repertoire" element={<Repertoire />} />
            <Route path="/testimonials" element={<Testimonials />} />
            <Route path="/share-testimonial" element={<ShareTestimonial />} />
            <Route path="/reviews" element={<Navigate to="/testimonials" replace />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/sitemap" element={<Sitemap />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/:slug" element={<BlogPost />} />
            <Route path="/western-flute-lessons-london" element={<WesternFluteLessonsLondon />} />
            <Route path="/bansuri-lessons-croydon" element={<BansuriLessonsCroydon />} />
            <Route path="/flute-performance-events" element={<FlutePerformanceEvents />} />
            {/* Hidden admin route - accessible only via direct URL */}
            <Route path="/maduadmin" element={<AdminDashboard />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AnalyticsProvider>
  </QueryClientProvider>
);

export default App;
