
import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Image,
  Layers3,
  FolderOpen,
  ShieldCheck,
  UploadCloud,
  Workflow,
  Menu,
} from "lucide-react";

import "./Home.css";

function Home() {
  const features = [
    {
      number: "01",
      icon: <FolderOpen />,
      title: "Organized workspaces",
      description:
        "Keep your image collections structured with dedicated workspaces for different projects and workflows.",
    },
    {
      number: "02",
      icon: <Image />,
      title: "Centralized image management",
      description:
        "Bring your visual assets together in one place and make them easier to access and manage.",
    },
    {
      number: "03",
      icon: <ShieldCheck />,
      title: "Personal account access",
      description:
        "Access your workspace through your account and keep your personal workspace experience organized.",
    },
  ];

  return (
    <div className="op-home">
      {/* Navigation */}
      <header className="op-home-header">
        <Link to="/" className="op-home-brand">
          <span className="op-brand-symbol">
            <span />
            <span />
            <span />
            <span />
          </span>
          <span>opti<span>pixel</span></span>
        </Link>

        <nav className="op-home-nav">
          <a href="#features">Features</a>
          <a href="#workflow">How it works</a>
          <a href="#about">About</a>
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
          aria-label="Open navigation"
          onClick={() => {
            document
              .querySelector(".op-home-nav")
              ?.classList.toggle("op-nav-open");
          }}
        >
          <Menu size={22} />
        </button>
      </header>

      <main>
        {/* Hero */}
        <section className="op-hero">
          <div className="op-hero-copy">
            <div className="op-eyebrow">
              <span className="op-eyebrow-dot" />
              YOUR VISUAL WORKSPACE
            </div>

            <h1>
              Every image.
              <br />
              <span>One clear</span>
              <br />
              direction.
            </h1>

            <p className="op-hero-description">
              A focused space to organize, manage, and access your visual
              assets. Bring your image workflow together with OptiPixel.
            </p>

            <div className="op-hero-actions">
              <Link to="/signup" className="op-primary-button">
                Start with OptiPixel <ArrowUpRight size={18} />
              </Link>
              <a href="#features" className="op-text-button">
                Explore the platform <ArrowDown size={16} />
              </a>
            </div>

            <div className="op-hero-note">
              <span className="op-note-line" />
              <span>Designed for a more organized creative workflow.</span>
            </div>
          </div>

          {/* Visual product composition */}
          <div className="op-hero-visual">
            <div className="op-visual-topline">
              <span>THE VISUAL WORKSPACE</span>
              <span>OP — 001</span>
            </div>

            <div className="op-visual-canvas">
              <div className="op-visual-orbit op-orbit-one" />
              <div className="op-visual-orbit op-orbit-two" />

              <div className="op-visual-image op-image-main">
                <div className="op-image-sun" />
                <div className="op-image-mountain op-mountain-back" />
                <div className="op-image-mountain op-mountain-front" />
                <div className="op-image-caption">
                  <span>01 / COLLECTION</span>
                  <strong>Visual archive</strong>
                </div>
              </div>

              <div className="op-visual-image op-image-small">
                <div className="op-small-shape" />
                <span>02 / ASSETS</span>
              </div>

              <div className="op-floating-card op-floating-folder">
                <div className="op-floating-icon">
                  <FolderOpen size={19} />
                </div>
                <div>
                  <strong>My workspace</strong>
                  <span>Organized collection</span>
                </div>
                <ArrowUpRight size={15} />
              </div>

              <div className="op-floating-card op-floating-upload">
                <UploadCloud size={19} />
                <span>One place for your images</span>
              </div>
            </div>

            <div className="op-visual-bottomline">
              <span>ORGANIZE</span>
              <span className="op-bottomline-center">COLLECT · ACCESS · MANAGE</span>
              <span>OPTIX / 2026</span>
            </div>
          </div>

          <div className="op-hero-index">01 — 04</div>
        </section>

        {/* Intro strip */}
        <section className="op-intro-strip" id="about">
          <span className="op-section-label">A BETTER WAY TO WORK</span>
          <p>
            Your visual assets deserve more than scattered folders.
            <span> Give your work a space of its own.</span>
          </p>
          <div className="op-intro-mark">OP.</div>
        </section>

        {/* Features */}
        <section className="op-features-section" id="features">
          <div className="op-section-heading">
            <div>
              <span className="op-section-label">01 / WHAT YOU GET</span>
              <h2>
                Less scattered.
                <br />
                <em>More in control.</em>
              </h2>
            </div>
            <p>
              A straightforward workspace built around the way you manage
              visual assets.
            </p>
          </div>

          <div className="op-feature-grid">
            {features.map((feature) => (
              <article className="op-feature-card" key={feature.number}>
                <div className="op-feature-card-top">
                  <span>{feature.number}</span>
                  <div className="op-feature-icon">{feature.icon}</div>
                </div>
                <div>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                </div>
                <div className="op-feature-card-bottom">
                  <span>OPTIX / FEATURE</span>
                  <ArrowUpRight size={17} />
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Workflow */}
        <section className="op-workflow-section" id="workflow">
          <div className="op-workflow-intro">
            <span className="op-section-label">02 / THE WORKFLOW</span>
            <h2>
              A simple flow.
              <br />
              <em>A clearer mind.</em>
            </h2>
            <p>
              Get your visual workspace started without adding unnecessary
              complexity to your process.
            </p>
            <Link to="/signup" className="op-dark-button">
              Create your workspace <ArrowUpRight size={17} />
            </Link>
          </div>

          <div className="op-workflow-steps">
            <div className="op-workflow-step">
              <span className="op-step-number">01</span>
              <div className="op-step-icon">
                <UploadCloud />
              </div>
              <div>
                <h3>Bring your assets together</h3>
                <p>Start by bringing your visual files into your workflow.</p>
              </div>
              <ArrowRight className="op-step-arrow" />
            </div>

            <div className="op-workflow-step">
              <span className="op-step-number">02</span>
              <div className="op-step-icon">
                <Layers3 />
              </div>
              <div>
                <h3>Organize your workspace</h3>
                <p>Arrange your work into dedicated spaces and collections.</p>
              </div>
              <ArrowRight className="op-step-arrow" />
            </div>

            <div className="op-workflow-step">
              <span className="op-step-number">03</span>
              <div className="op-step-icon">
                <Workflow />
              </div>
              <div>
                <h3>Access and manage</h3>
                <p>Return to your workspace and manage your visual assets.</p>
              </div>
              <ArrowRight className="op-step-arrow" />
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="op-final-cta">
          <div className="op-cta-decoration">OP.</div>
          <span className="op-section-label">03 / YOUR SPACE STARTS HERE</span>
          <h2>
            Make room for
            <br />
            <em>better work.</em>
          </h2>
          <p>
            Bring your visual workflow into one organized space.
            Start building with OptiPixel.
          </p>
          <Link to="/signup" className="op-cta-button">
            Get started with OptiPixel <ArrowUpRight size={18} />
          </Link>
        </section>
      </main>

      {/* Footer */}
      <footer className="op-home-footer">
        <Link to="/" className="op-home-brand op-footer-brand">
          <span className="op-brand-symbol">
            <span />
            <span />
            <span />
            <span />
          </span>
          <span>opti<span>pixel</span></span>
        </Link>

        <span className="op-footer-copy">
          A clearer space for your visual workflow.
        </span>

        <div className="op-footer-links">
          <Link to="/login">Log in</Link>
          <Link to="/signup">Create account</Link>
          <a href="#about">About</a>
        </div>

        <span className="op-copyright">© 2026 OPTIPIXEL</span>
      </footer>
    </div>
  );
}

export default Home;
