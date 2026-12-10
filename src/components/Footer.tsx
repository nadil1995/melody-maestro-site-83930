import { Music, Facebook, Instagram, Youtube, Twitter, Linkedin, Globe } from "lucide-react";
import { Link } from "react-router-dom";
import { otherRegion, region } from "@/config/region";

// ?lf_site=stay tells the edge router this visitor chose that site on purpose.
const switchHref = `${otherRegion.siteUrl}/?lf_site=stay`;

const Footer = () => {
  const navLinks = [
    { name: "About", path: "/about" },
    // { name: "Services", path: "/services" },
    { name: "Contact", path: "/contact" },
  ];

  return (
    <footer className="bg-secondary text-secondary-foreground py-12">
      <div className="container mx-auto px-4">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Music className="w-6 h-6 text-accent" />
                <span className="font-heading text-xl font-bold">Professional Flautist</span>
              </div>
              <p className="text-secondary-foreground/80 text-sm">
                Bringing the beauty of Western and Indian classical music to students and audiences worldwide.
              </p>
            </div>

            <div>
              <h3 className="font-heading text-lg font-bold mb-4">Quick Links</h3>
              <ul className="space-y-2 text-sm">
                {navLinks.map((link) => (
                  <li key={link.path}>
                    <Link to={link.path} className="text-secondary-foreground/80 hover:text-accent transition-colors">
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-heading text-lg font-bold mb-4">Services</h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link to="/western-flute-lessons-london" className="text-secondary-foreground/80 hover:text-accent transition-colors">
                    Western Flute Lessons
                  </Link>
                </li>
                <li>
                  <Link to="/bansuri-lessons-croydon" className="text-secondary-foreground/80 hover:text-accent transition-colors">
                    Bansuri Lessons
                  </Link>
                </li>
                {region.inPerson && (
                  <li>
                    <Link to="/flute-performance-events" className="text-secondary-foreground/80 hover:text-accent transition-colors">
                      Event Performances
                    </Link>
                  </li>
                )}
                <li className="text-secondary-foreground/80">Music Theory</li>
              </ul>
            </div>

            <div>
              <h3 className="font-heading text-lg font-bold mb-4">Connect</h3>
              <div className="flex gap-4">
                <a 
                  href="https://www.facebook.com/profile.php?id=61565884451319" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-secondary-foreground/80 hover:text-accent transition-colors"
                  aria-label="Facebook"
                >
                  <Facebook className="w-5 h-5" />
                </a>
                {/* <a 
                  href="https://instagram.com" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-secondary-foreground/80 hover:text-accent transition-colors"
                  aria-label="Instagram"
                >
                  <Instagram className="w-5 h-5" />
                </a> */}
                <a 
                  href="https://www.youtube.com/@l_fl_auto" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-secondary-foreground/80 hover:text-accent transition-colors"
                  aria-label="YouTube"
                >
                  <Youtube className="w-5 h-5" />
                </a>
                {/* <a 
                  href="https://twitter.com" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-secondary-foreground/80 hover:text-accent transition-colors"
                  aria-label="Twitter"
                >
                  <Twitter className="w-5 h-5" />
                </a> */}
                {/* <a 
                  href="https://linkedin.com" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-secondary-foreground/80 hover:text-accent transition-colors"
                  aria-label="LinkedIn"
                >
                  <Linkedin className="w-5 h-5" />
                </a> */}
                
       
              </div>
            </div>
          </div>

          <div className="border-t border-secondary-foreground/20 pt-8 text-center text-sm text-secondary-foreground/60">
            <p>&copy; {new Date().getFullYear()} Lflauto. All rights reserved.</p>
            <p className="mt-3">
              <a
                href={switchHref}
                className="inline-flex items-center gap-1 text-secondary-foreground/80 hover:text-accent transition-colors"
              >
                <Globe className="w-4 h-4" />
                Go to the {otherRegion.switcherLabel}
              </a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;