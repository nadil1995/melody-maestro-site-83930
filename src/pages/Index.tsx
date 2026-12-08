import Hero from "@/components/Hero";
import Services from "@/components/Services";
import MyWork from "@/components/mywork";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { usePageTracking } from "@/hooks/usePageTracking";

const Index = () => {
  usePageTracking("Home");
  const { hash } = useLocation();

  // Support links like /#services from other pages.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth" });
  }, [hash]);

  return (
    <div className="min-h-screen pt-16">
      <Hero />
      <Services />
      <MyWork />
      <Contact />
      <Footer />
    </div>
  );
};

export default Index;