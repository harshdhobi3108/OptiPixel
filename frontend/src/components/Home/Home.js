
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Image as ImageIcon,
  Layers3,
  FolderOpen,
  ShieldCheck,
  UploadCloud,
  Workflow,
  Menu,
  X,
  MoreHorizontal,
  Search,
  Grid2X2,
  LayoutDashboard,
  CheckCircle2,
  HardDrive,
  Check,
  Sparkles,
  LockKeyhole,
} from "lucide-react";

import "./Home.css";

function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [billingInterval, setBillingInterval] = useState("monthly");

  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        closeMenu();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const features = [
    {
      number: "01",
      icon: <FolderOpen />,
      title: "Organized workspaces",
      description:
        "Create dedicated workspaces for different projects. Keep your visual collections structured and easy to find.",
      tag: "STAY ORGANIZED",
    },
    {
      number: "02",
      icon: <ImageIcon />,
      title: "Centralized image library",
      description:
        "Bring your image assets into one place. Browse, access and manage your collections without the clutter.",
      tag: "ONE CENTRAL LIBRARY",
    },
    {
      number: "03",
      icon: <ShieldCheck />,
      title: "Private account access",
      description:
        "Access your personal workspace through your account, with image access protected by authentication.",
      tag: "YOUR SPACE, YOURS",
    },
  ];

  const plans = [
    {
      id: "free",
      name: "Free",
      description: "A simple starting point for your image workspace.",
      monthlyPrice: 0,
      yearlyPrice: 0,
      storage: "500 MB",
      storageDescription: "Personal image storage",
      features: [
        "500 MB image storage",
        "Personal workspace",
        "Image upload and management",
        "Organized image library",
      ],
      buttonText: "Get started for free",
      featured: false,
      label: "START HERE",
    },
    {
      id: "pro",
      name: "Pro",
      description: "More room for growing creative collections.",
      monthlyPrice: 199,
      yearlyPrice: 1990,
      storage: "5 GB",
      storageDescription: "Expanded image storage",
      features: [
        "5 GB image storage",
        "Personal workspace",
        "Image upload and management",
        "Organized image library",
      ],
      buttonText: "Get Pro",
      featured: true,
      label: "MOST POPULAR",
    },
    {
      id: "business",
      name: "Business",
      description: "Extra storage capacity for larger libraries.",
      monthlyPrice: 499,
      yearlyPrice: 4990,
      storage: "20 GB",
      storageDescription: "Larger image storage",
      features: [
        "20 GB image storage",
        "Personal workspace",
        "Image upload and management",
        "Organized image library",
      ],
      buttonText: "Get Business",
      featured: false,
      label: "MORE CAPACITY",
    },
  ];

  const formatPrice = (price) =>
    new Intl.NumberFormat("en-IN", {
      maximumFractionDigits: 0,
    }).format(price);

  const getPlanPrice = (plan) =>
    billingInterval === "yearly" ? plan.yearlyPrice : plan.monthlyPrice;

  return (
    <div className="op-home" id="top">
      {/* Navigation */}
      <header className="op-home-header">
        <Link to="/" className="op-home-brand" onClick={closeMenu}>
          <span className="op-brand-symbol" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </span>

          <span className="op-brand-wordmark">
            opti<span>pixel</span>
          </span>
        </Link>

        <nav
          id="op-main-navigation"
          className={`op-home-nav ${menuOpen ? "op-nav-open" : ""}`}
          aria-label="Main navigation"
        >
          <a href="#features" onClick={closeMenu}>
            Features
          </a>

          <a href="#workflow" onClick={closeMenu}>
            How it works
          </a>

          <a href="#pricing" onClick={closeMenu}>
            Pricing
          </a>

          <a href="#about" onClick={closeMenu}>
            About
          </a>

          <div className="op-mobile-nav-actions">
            <Link to="/login" onClick={closeMenu}>
              Log in
            </Link>

            <Link to="/signup" onClick={closeMenu}>
              Get started <ArrowUpRight size={16} />
            </Link>
          </div>
        </nav>

        <div className="op-home-actions">
          <Link to="/login" className="op-login-link">
            Log in
          </Link>

          <Link to="/signup" className="op-header-cta">
            Get started <ArrowUpRight size={16} />
          </Link>
        </div>

        <button
          className="op-mobile-menu"
          type="button"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          aria-controls="op-main-navigation"
          onClick={() => setMenuOpen((current) => !current)}
        >
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </header>

      <main>
        {/* Hero */}
        <section className="op-hero">
          <div className="op-hero-copy">
            <div className="op-eyebrow">
              <span className="op-eyebrow-dot" />
              A BETTER HOME FOR YOUR IMAGES
            </div>

            <h1>
              Your images.
              <br />
              <span>In their</span>
              <br />
              right place.
            </h1>

            <p className="op-hero-description">
              Meet a more considered way to manage your visual assets.
              Organize images, create workspaces and keep everything
              within reach — all in one place.
            </p>

            <div className="op-hero-actions">
              <Link to="/signup" className="op-primary-button">
                Create your workspace <ArrowUpRight size={18} />
              </Link>

              <a href="#features" className="op-text-button">
                Explore OptiPixel <ArrowDown size={16} />
              </a>
            </div>

            <div className="op-hero-note">
              <span className="op-note-line" />
              <span>Less clutter. More room for creativity.</span>
            </div>
          </div>

          {/* Product preview */}
          <div className="op-hero-visual">
            <div className="op-product-window">
              <div className="op-window-topbar">
                <div className="op-window-brand">
                  <span className="op-window-brand-mark">O</span>
                  <span>OptiPixel</span>
                </div>

                <div className="op-window-controls">
                  <span />
                  <span />
                  <span />
                </div>
              </div>

              <div className="op-product-layout">
                <aside className="op-product-sidebar">
                  <div className="op-sidebar-label">WORKSPACE</div>

                  <div className="op-sidebar-item op-sidebar-active">
                    <LayoutDashboard size={14} />
                    <span>Overview</span>
                  </div>

                  <div className="op-sidebar-item">
                    <FolderOpen size={14} />
                    <span>My workspaces</span>
                  </div>

                  <div className="op-sidebar-item">
                    <ImageIcon size={14} />
                    <span>All images</span>
                  </div>

                  <div className="op-sidebar-divider" />

                  <div className="op-sidebar-label">STORAGE</div>

                  <div className="op-storage-mini">
                    <HardDrive size={14} />
                    <span>Cloud storage</span>
                  </div>

                  <div className="op-storage-track">
                    <span />
                  </div>

                  <small>Workspace library</small>
                </aside>

                <div className="op-product-main">
                  <div className="op-product-heading">
                    <div>
                      <span className="op-product-overline">YOUR LIBRARY</span>
                      <h3>Image workspace</h3>
                    </div>

                    <button
                      className="op-product-more"
                      type="button"
                      aria-label="More workspace options"
                    >
                      <MoreHorizontal size={18} />
                    </button>
                  </div>

                  <div className="op-product-toolbar">
                    <div className="op-product-search">
                      <Search size={13} />
                      <span>Find an image...</span>
                    </div>

                    <div className="op-product-view">
                      <Grid2X2 size={14} />
                    </div>
                  </div>

                  <div className="op-product-collection">
                    <div className="op-collection-heading">
                      <div>
                        <span>RECENT COLLECTION</span>
                        <strong>Selected visuals</strong>
                      </div>

                      <span className="op-collection-count">04 ASSETS</span>
                    </div>

                    <div className="op-preview-images">
                      <div className="op-preview-image op-preview-one">
                        <div className="op-preview-sun" />
                        <div className="op-preview-hill" />
                        <span>01</span>
                      </div>

                      <div className="op-preview-image op-preview-two">
                        <div className="op-preview-arch" />
                        <span>02</span>
                      </div>

                      <div className="op-preview-image op-preview-three">
                        <div className="op-preview-leaf" />
                        <span>03</span>
                      </div>

                      <div className="op-preview-image op-preview-four">
                        <div className="op-preview-circle" />
                        <span>04</span>
                      </div>
                    </div>
                  </div>

                  <div className="op-product-bottom">
                    <div className="op-product-status">
                      <CheckCircle2 size={13} />
                      <span>Workspace ready</span>
                    </div>

                    <span>OPTIPIXEL / LIBRARY</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="op-preview-float op-preview-float-folder">
              <span className="op-float-icon">
                <FolderOpen size={17} />
              </span>

              <span>
                <strong>My workspace</strong>
                <small>Your images, organized</small>
              </span>

              <CheckCircle2 size={15} />
            </div>

            <div className="op-preview-float op-preview-float-upload">
              <span className="op-upload-icon">
                <UploadCloud size={17} />
              </span>

              <span>
                <strong>Made for your workflow</strong>
                <small>Upload · Organize · Access</small>
              </span>
            </div>

            <div className="op-visual-caption">
              <span>01 — YOUR VISUAL WORKSPACE</span>
              <span>DESIGNED TO KEEP THINGS CLEAR</span>
            </div>
          </div>

          <div className="op-hero-index">01 / 04</div>
        </section>

        {/* Intro strip */}
        <section className="op-intro-strip" id="about">
          <div className="op-intro-label">
            <span className="op-section-label">A CLEARER WAY TO CREATE</span>
            <span className="op-intro-line" />
          </div>

          <p>
            Your visual assets deserve
            <span> a space that works as beautifully as they do.</span>
          </p>

          <div className="op-intro-mark">OP.</div>
        </section>

        {/* Features */}
        <section className="op-features-section" id="features">
          <div className="op-section-heading">
            <div>
              <span className="op-section-label">01 / THE PLATFORM</span>

              <h2>
                Everything in place.
                <br />
                <em>Nothing in the way.</em>
              </h2>
            </div>

            <p>
              A focused image management experience built to make your
              everyday creative workflow feel simpler and more organized.
            </p>
          </div>

          <div className="op-feature-grid">
            {features.map((feature) => (
              <article className="op-feature-card" key={feature.number}>
                <div className="op-feature-card-top">
                  <span className="op-feature-number">{feature.number}</span>
                  <div className="op-feature-icon">{feature.icon}</div>
                </div>

                <div className="op-feature-content">
                  <span className="op-feature-tag">{feature.tag}</span>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                </div>

                <div className="op-feature-card-bottom">
                  <span>EXPLORE THE EXPERIENCE</span>
                  <ArrowUpRight size={17} />
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Workflow */}
        <section className="op-workflow-section" id="workflow">
          <div className="op-workflow-intro">
            <span className="op-section-label">02 / HOW IT WORKS</span>

            <h2>
              A simpler flow.
              <br />
              <em>A clearer mind.</em>
            </h2>

            <p>
              Get your visual workspace started in a few straightforward
              steps. No unnecessary complexity — just a better way to keep
              your images together.
            </p>

            <Link to="/signup" className="op-dark-button">
              Build your workspace <ArrowUpRight size={17} />
            </Link>
          </div>

          <div className="op-workflow-steps">
            <div className="op-workflow-step">
              <span className="op-step-number">01</span>

              <div className="op-step-icon">
                <UploadCloud />
              </div>

              <div className="op-step-content">
                <h3>Upload your images</h3>
                <p>Bring your visual files into one convenient place.</p>
              </div>

              <ArrowRight className="op-step-arrow" />
            </div>

            <div className="op-workflow-step">
              <span className="op-step-number">02</span>

              <div className="op-step-icon">
                <Layers3 />
              </div>

              <div className="op-step-content">
                <h3>Organize your workspace</h3>
                <p>Create workspaces and keep your collections structured.</p>
              </div>

              <ArrowRight className="op-step-arrow" />
            </div>

            <div className="op-workflow-step">
              <span className="op-step-number">03</span>

              <div className="op-step-icon">
                <Workflow />
              </div>

              <div className="op-step-content">
                <h3>Access and manage</h3>
                <p>Find your images and manage your library when you need it.</p>
              </div>

              <ArrowRight className="op-step-arrow" />
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section className="op-pricing-section" id="pricing">
          <div className="op-pricing-heading">
            <span className="op-section-label">03 / SIMPLE, TRANSPARENT PRICING</span>

            <h2>
              Room to grow.
              <br />
              <em>Plans that make sense.</em>
            </h2>

            <p>
              Start with the essentials and choose more storage as your
              visual library grows. No complicated pricing.
            </p>

            <div className="op-billing-toggle" aria-label="Choose billing interval">
              <button
                type="button"
                className={billingInterval === "monthly" ? "active" : ""}
                onClick={() => setBillingInterval("monthly")}
                aria-pressed={billingInterval === "monthly"}
              >
                Monthly
              </button>

              <button
                type="button"
                className={billingInterval === "yearly" ? "active" : ""}
                onClick={() => setBillingInterval("yearly")}
                aria-pressed={billingInterval === "yearly"}
              >
                Yearly <span>Save more</span>
              </button>
            </div>
          </div>

          <div className="op-pricing-grid">
            {plans.map((plan) => {
              const price = getPlanPrice(plan);

              return (
                <article
                  className={`op-pricing-card ${
                    plan.featured ? "op-pricing-featured" : ""
                  }`}
                  key={plan.id}
                >
                  <div className="op-pricing-card-top">
                    <span className="op-pricing-label">{plan.label}</span>

                    {plan.featured && (
                      <span className="op-popular-badge">
                        <Sparkles size={12} />
                        POPULAR
                      </span>
                    )}
                  </div>

                  <div className="op-pricing-plan-name">
                    <h3>{plan.name}</h3>
                    <p>{plan.description}</p>
                  </div>

                  <div className="op-pricing-price">
                    <div className="op-price-amount">
                      <span className="op-currency">₹</span>
                      <strong>{formatPrice(price)}</strong>
                    </div>

                    <span className="op-price-period">
                      {plan.id === "free"
                        ? "forever"
                        : billingInterval === "yearly"
                          ? "per year"
                          : "per month"}
                    </span>
                  </div>

                  {plan.id !== "free" && billingInterval === "yearly" && (
                    <p className="op-yearly-note">
                      Equivalent to ₹{formatPrice(price / 12)} per month
                    </p>
                  )}

                  <div className="op-pricing-storage">
                    <div className="op-pricing-storage-icon">
                      <HardDrive size={18} />
                    </div>

                    <div>
                      <strong>{plan.storage}</strong>
                      <span>{plan.storageDescription}</span>
                    </div>
                  </div>

                  <div className="op-pricing-divider" />

                  <div className="op-pricing-features">
                    <span className="op-pricing-includes">WHAT'S INCLUDED</span>

                    {plan.features.map((feature) => (
                      <div className="op-pricing-feature" key={feature}>
                        <Check size={15} />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>

                  <Link
                    to="/signup"
                    className={`op-pricing-button ${
                      plan.featured ? "op-pricing-button-featured" : ""
                    }`}
                  >
                    {plan.buttonText}
                    <ArrowUpRight size={17} />
                  </Link>

                  <span className="op-pricing-footnote">
                    <LockKeyhole size={11} />
                    Create an account to get started
                  </span>
                </article>
              );
            })}
          </div>

          <p className="op-pricing-disclaimer">
            Prices are displayed in INR. Subscription checkout and billing
            management are available after creating an account.
          </p>
        </section>

        {/* CTA */}
        <section className="op-final-cta">
          <div className="op-cta-decoration" aria-hidden="true">
            OP.
          </div>

          <div className="op-cta-orbit op-cta-orbit-one" />
          <div className="op-cta-orbit op-cta-orbit-two" />

          <span className="op-section-label">
            04 / MAKE SPACE FOR BETTER WORK
          </span>

          <h2>
            Give your images
            <br />
            <em>a better home.</em>
          </h2>

          <p>
            Bring your visual workflow together.
            Start building your workspace with OptiPixel.
          </p>

          <Link to="/signup" className="op-cta-button">
            Get started with OptiPixel <ArrowUpRight size={18} />
          </Link>

          <span className="op-cta-footnote">
            YOUR VISUAL WORKSPACE STARTS HERE
          </span>
        </section>
      </main>

      {/* Footer */}
      <footer className="op-home-footer">
        <div className="op-footer-main">
          <Link to="/" className="op-home-brand op-footer-brand">
            <span className="op-brand-symbol" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </span>

            <span className="op-brand-wordmark">
              opti<span>pixel</span>
            </span>
          </Link>

          <p>A clearer space for your visual workflow.</p>
        </div>

        <div className="op-footer-links">
          <a href="#features">Features</a>
          <a href="#workflow">How it works</a>
          <a href="#pricing">Pricing</a>
          <a href="#about">About</a>
          <Link to="/login">Log in</Link>
          <Link to="/signup">Create account</Link>
        </div>

        <div className="op-footer-bottom">
          <span>© {new Date().getFullYear()} OPTIPIXEL</span>
          <span>MADE FOR A CLEARER CREATIVE WORKFLOW</span>

          <a
            href="#top"
            onClick={(event) => {
              event.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            BACK TO TOP <ArrowUpRight size={13} />
          </a>
        </div>
      </footer>
    </div>
  );
}

export default Home;
