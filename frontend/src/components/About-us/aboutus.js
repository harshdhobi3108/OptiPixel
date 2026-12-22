
import React from "react";
import { useNavigate } from "react-router-dom";
import "./aboutus.css";

import {
  ArrowRight,
  ArrowUpRight,
  Image,
  FolderKanban,
  Gauge,
  Globe2,
  Layers3,
  Leaf,
  MonitorSmartphone,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";

const AboutUs = () => {
  const navigate = useNavigate();

  const features = [
    {
      number: "01",
      icon: Image,
      title: "Image optimization",
      description:
        "Prepare images for web use with an optimization-focused workflow designed to support faster, more efficient digital experiences.",
    },
    {
      number: "02",
      icon: FolderKanban,
      title: "Organized workspaces",
      description:
        "Keep your image collections organized in dedicated workspaces, making it easier to manage assets across different projects.",
    },
    {
      number: "03",
      icon: Globe2,
      title: "Easy image access",
      description:
        "Access image links through a straightforward workflow and integrate your assets into websites and digital projects.",
    },
    {
      number: "04",
      icon: Gauge,
      title: "Performance mindset",
      description:
        "Build better digital experiences by making image management and delivery a considered part of your workflow.",
    },
  ];

  const steps = [
    {
      number: "01",
      title: "Create a workspace",
      description:
        "Start by creating a dedicated space for a website, project, or image collection.",
    },
    {
      number: "02",
      title: "Upload your images",
      description:
        "Add your image assets and keep them organized in the right workspace.",
    },
    {
      number: "03",
      title: "Access your image links",
      description:
        "Retrieve your image links and use them wherever your digital projects need them.",
    },
  ];

  const values = [
    {
      icon: Zap,
      title: "Efficiency",
      description:
        "We believe managing digital assets should be simple, practical, and time-efficient.",
    },
    {
      icon: Layers3,
      title: "Simplicity",
      description:
        "A clear interface and organized workflow make everyday image management easier.",
    },
    {
      icon: ShieldCheck,
      title: "Reliability",
      description:
        "A dependable way to organize and access the visual assets your projects rely on.",
    },
    {
      icon: Leaf,
      title: "Responsibility",
      description:
        "We believe more thoughtful digital resource usage is an important step toward a more efficient web.",
    },
  ];

  return (
    <main className="op-about-page">
      <div className="op-about-shell">

        {/* HERO */}
        <section className="op-about-hero">
          <div className="op-about-hero-content">
            <div className="op-about-eyebrow">
              <span className="op-about-eyebrow-dot" />
              GET TO KNOW OPTIPIXEL
            </div>

            <h1>
              Better image
              <br />
              management.
              <br />
              <span>Better digital experiences.</span>
            </h1>

            <p className="op-about-hero-description">
              We are building a simpler way to organize, manage, and access
              images for the modern web. Less friction in your workflow.
              More focus on what you create.
            </p>

            <div className="op-about-hero-actions">
              <button
                type="button"
                className="op-about-primary-button"
                onClick={() => navigate("/workspace-user")}
              >
                Explore workspaces
                <ArrowUpRight size={17} />
              </button>

              <a href="#our-story" className="op-about-text-link">
                Discover our story
                <ArrowRight size={15} />
              </a>
            </div>
          </div>

          <div className="op-about-hero-visual">
            <div className="op-about-visual-top">
              <span>THE OPTIPIXEL APPROACH</span>
              <span className="op-about-visual-indicator">
                <span />
                IMAGE WORKFLOW
              </span>
            </div>

            <div className="op-about-visual-main">
              <div className="op-about-visual-image">
                <div className="op-about-image-art">
                  <div className="op-about-art-sun" />
                  <div className="op-about-art-mountain op-about-art-mountain-one" />
                  <div className="op-about-art-mountain op-about-art-mountain-two" />
                  <div className="op-about-art-ground" />
                </div>

                <div className="op-about-image-tag">
                  <Image size={13} />
                  VISUAL ASSETS
                </div>
              </div>

              <div className="op-about-visual-info">
                <div className="op-about-visual-info-icon">
                  <Layers3 size={18} />
                </div>
                <div>
                  <strong>Organized by design.</strong>
                  <span>One workflow for your image assets.</span>
                </div>
                <ArrowUpRight size={18} />
              </div>
            </div>

            <div className="op-about-visual-bottom">
              <span>ORGANIZE.</span>
              <span>OPTIMIZE.</span>
              <span>DELIVER.</span>
            </div>

            <div className="op-about-visual-decoration">
              <div />
              <div />
              <div />
            </div>
          </div>

          <div className="op-about-hero-bottom">
            <span>BUILT FOR THE VISUAL WEB</span>
            <span>01 — ABOUT OPTIPIXEL</span>
          </div>
        </section>

        {/* INTRODUCTION */}
        <section className="op-about-intro" id="our-story">
          <div className="op-about-intro-label">
            <span className="op-about-overline">01 / OUR STORY</span>
            <div className="op-about-short-line" />
          </div>

          <div className="op-about-intro-content">
            <h2>
              Images power the web.
              <br />
              <span>Managing them shouldn't be complicated.</span>
            </h2>

            <div className="op-about-intro-description">
              <p>
                Every modern website depends on visual content. From product
                photography to illustrations and interface graphics, images
                help create meaningful digital experiences.
              </p>

              <p>
                But managing those assets can become messy. Files get
                scattered, projects become difficult to organize, and
                delivering the right image can take more effort than it
                should.
              </p>

              <p>
                That's where OptiPixel comes in. We aim to bring image
                organization and access into one straightforward platform,
                helping creators and developers spend less time managing
                assets and more time building.
              </p>
            </div>
          </div>
        </section>

        {/* WHAT WE DO */}
        <section className="op-about-features">
          <div className="op-about-section-heading">
            <div>
              <span className="op-about-overline">02 / WHAT WE DO</span>
              <h2>
                A smarter workflow
                <br />
                <span>for your visual assets.</span>
              </h2>
            </div>

            <p>
              OptiPixel brings essential image management capabilities
              together in one focused workspace.
            </p>
          </div>

          <div className="op-about-feature-grid">
            {features.map((feature) => {
              const Icon = feature.icon;

              return (
                <article className="op-about-feature-card" key={feature.number}>
                  <div className="op-about-feature-top">
                    <span>{feature.number}</span>
                    <div className="op-about-feature-icon">
                      <Icon size={21} strokeWidth={1.7} />
                    </div>
                  </div>

                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>

                  <div className="op-about-feature-line" />
                </article>
              );
            })}
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="op-about-process">
          <div className="op-about-process-heading">
            <span className="op-about-overline">03 / HOW IT WORKS</span>
            <h2>
              From upload
              <br />
              <span>to ready-to-use.</span>
            </h2>
            <p>
              A simple process designed to make everyday image management
              feel effortless.
            </p>
          </div>

          <div className="op-about-process-steps">
            {steps.map((step, index) => (
              <article className="op-about-step" key={step.number}>
                <div className="op-about-step-number">
                  <span>{step.number}</span>
                  {index !== steps.length - 1 && (
                    <div className="op-about-step-connector" />
                  )}
                </div>

                <div className="op-about-step-content">
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* VALUES */}
        <section className="op-about-values">
          <div className="op-about-values-heading">
            <span className="op-about-overline">04 / WHAT DRIVES US</span>
            <h2>
              Built around
              <br />
              <span>the right priorities.</span>
            </h2>
          </div>

          <div className="op-about-values-grid">
            {values.map((value, index) => {
              const Icon = value.icon;

              return (
                <article className="op-about-value" key={value.title}>
                  <div className="op-about-value-icon">
                    <Icon size={20} strokeWidth={1.7} />
                  </div>

                  <span className="op-about-value-number">
                    0{index + 1}
                  </span>

                  <h3>{value.title}</h3>
                  <p>{value.description}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* MISSION */}
        <section className="op-about-mission">
          <div className="op-about-mission-content">
            <span className="op-about-overline">
              05 / OUR COMMITMENT
            </span>

            <div className="op-about-mission-icon">
              <Leaf size={24} strokeWidth={1.6} />
            </div>

            <h2>
              A more thoughtful
              <br />
              approach to the web.
            </h2>

            <p>
              We believe digital efficiency matters. Images are an essential
              part of the internet, but how we manage and deliver them matters
              too. Our commitment is to make image workflows more organized
              and encourage responsible use of digital resources.
            </p>
          </div>

          <div className="op-about-mission-side">
            <div className="op-about-mission-decoration">
              <Globe2 size={105} strokeWidth={0.7} />
              <div />
            </div>
            <span>DESIGNED WITH PURPOSE.</span>
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="op-about-cta">
          <div className="op-about-cta-content">
            <span className="op-about-cta-eyebrow">
              YOUR VISUAL WORKFLOW STARTS HERE
            </span>

            <h2>
              Make room for
              <br />
              <span>better ideas.</span>
            </h2>

            <p>
              Bring your images together, organize your projects, and make
              your workflow work better.
            </p>

            <button
              type="button"
              className="op-about-cta-button"
              onClick={() => navigate("/workspace-user")}
            >
              Get started with OptiPixel
              <ArrowUpRight size={17} />
            </button>
          </div>

          <div className="op-about-cta-decoration">
            <Sparkles size={25} />
            <div className="op-about-cta-orbit orbit-one" />
            <div className="op-about-cta-orbit orbit-two" />
            <div className="op-about-cta-orbit orbit-three" />
          </div>
        </section>

        {/* FOOTER NOTE */}
        <div className="op-about-bottom-note">
          <span>OPTIPIXEL</span>
          <span>BETTER IMAGE MANAGEMENT. BETTER DIGITAL EXPERIENCES.</span>
        </div>
      </div>
    </main>
  );
};

export default AboutUs;
