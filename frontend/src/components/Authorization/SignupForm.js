
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  ArrowRight,
  ArrowUpRight,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  UserRound,
  Sparkles,
  Layers3,
  Image,
  AtSign,
  Home,
} from "lucide-react";
import { GoogleLogin, GoogleOAuthProvider } from "@react-oauth/google";

import "./Starter.css";

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/$/, "");

const GOOGLE_CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID;

const SignupForm = () => {
  const navigate = useNavigate();

  const [formValues, setFormValues] = useState({
    firstName: "",
    lastName: "",
    username: "",
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormValues((prev) => ({
      ...prev,
      [name]: value,
    }));

    setError("");
    setSuccess("");
  };

  const validateForm = () => {
    if (!formValues.firstName.trim()) {
      setError("Please enter your first name.");
      return false;
    }

    if (!formValues.lastName.trim()) {
      setError("Please enter your last name.");
      return false;
    }

    if (!formValues.username.trim()) {
      setError("Please choose a username.");
      return false;
    }

    if (!/^[a-zA-Z0-9_]{3,30}$/.test(formValues.username.trim())) {
      setError(
        "Username must be 3–30 characters and contain only letters, numbers or underscores."
      );
      return false;
    }

    if (!formValues.email.trim()) {
      setError("Please enter your email address.");
      return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formValues.email)) {
      setError("Please enter a valid email address.");
      return false;
    }

    if (formValues.password.length < 8) {
      setError("Your password must contain at least 8 characters.");
      return false;
    }

    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading || googleLoading || !validateForm()) return;

    try {
      setLoading(true);
      setError("");
      setSuccess("");

      const response = await axios.post(
        `${API_URL}/signup`,
        {
          username: formValues.username.trim(),
          firstName: formValues.firstName.trim(),
          lastName: formValues.lastName.trim(),
          email: formValues.email.trim().toLowerCase(),
          password: formValues.password,
        },
        {
          withCredentials: true,
        }
      );

      if (!response.data.success) {
        setError(response.data.message || "Unable to create account.");
        return;
      }

      setSuccess("Your account is ready. Redirecting to login...");

      setTimeout(() => {
        navigate("/login", { replace: true });
      }, 1200);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Signup failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    if (!credentialResponse.credential) {
      setError("Google did not return a valid credential.");
      return;
    }

    try {
      setGoogleLoading(true);
      setError("");

      const response = await axios.post(
        `${API_URL}/auth/google`,
        {
          credential: credentialResponse.credential,
        },
        {
          withCredentials: true,
        }
      );

      if (!response.data.success) {
        setError(response.data.message || "Google signup failed.");
        return;
      }

      window.location.replace("/dashboard");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Google signup failed. Please try again."
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const Brand = () => (
    <button
      type="button"
      className="auth-brand auth-brand-link"
      onClick={() => navigate("/")}
      aria-label="OptiPixel home"
    >
      <div className="auth-brand-symbol">
        <span>O</span>
      </div>

      <div className="auth-brand-copy">
        <strong>
          Opti<span>Pixel</span>
        </strong>
        <small>CREATE · ORGANIZE · INSPIRE</small>
      </div>
    </button>
  );

  return (
    <main className="auth-page auth-signup-page">
      <div className="auth-background-glow auth-glow-one" />
      <div className="auth-background-glow auth-glow-two" />
      <div className="auth-background-ring" />

      <div className="auth-shell auth-shell-signup">
        <section className="auth-visual auth-visual-signup">
          <div className="auth-visual-grid" />

          <header className="auth-brand-header">
            <Brand />
          </header>

          <div className="auth-visual-main">
            <div className="auth-eyebrow">
              <span className="auth-eyebrow-dot" />
              A NEW CREATIVE CHAPTER
            </div>

            <h1>
              Make your
              <br />
              ideas
              <br />
              <em>matter.</em>
            </h1>

            <p className="auth-visual-description">
              One space to bring your visual ideas together.
              Start building a workflow that feels like yours.
            </p>

            <div className="auth-artwork signup-artwork">
              <div className="auth-art-orbit auth-orbit-one" />
              <div className="auth-art-orbit auth-orbit-two" />
              <div className="auth-art-glow" />

              <div className="auth-art-cube signup-cube">
                <div className="auth-cube-face cube-front" />
                <div className="auth-cube-face cube-side" />
                <div className="auth-cube-face cube-top" />
              </div>

              <div className="auth-art-spark auth-spark-one">✳</div>
              <div className="auth-art-spark auth-spark-two">✦</div>

              <div className="auth-art-caption">
                <span>02</span>
                <span>YOUR NEXT IDEA STARTS HERE</span>
              </div>
            </div>
          </div>

          <div className="auth-visual-footer">
            <div className="auth-feature">
              <Image size={17} />
              <span>CREATE</span>
            </div>

            <div className="auth-feature">
              <Layers3 size={17} />
              <span>ORGANIZE</span>
            </div>

            <div className="auth-feature">
              <Sparkles size={17} />
              <span>INSPIRE</span>
            </div>
          </div>
        </section>

        <section className="auth-form-panel">
          <div className="auth-topline">
            <button
              type="button"
              className="auth-home-link"
              onClick={() => navigate("/")}
            >
              <Home size={14} />
              <span>BACK TO HOME</span>
            </button>

            <div className="auth-top-switch">
              Already a member?
              <button type="button" onClick={() => navigate("/login")}>
                Sign in <ArrowUpRight size={15} />
              </button>
            </div>
          </div>

          <div className="auth-mobile-brand">
            <Brand />
          </div>

          <div className="auth-form-wrap auth-signup-wrap">
            <div className="auth-heading">
              <div className="auth-heading-index">
                <span>02</span>
                <span className="auth-heading-line" />
                CREATE YOUR SPACE
              </div>

              <h2>
                Start with
                <br />
                <em>an idea.</em>
              </h2>

              <p>
                Create your account. Your next creative chapter starts here.
              </p>
            </div>

            <form className="auth-form" onSubmit={handleSubmit}>
              <div className="auth-name-row">
                <div className="auth-field">
                  <label htmlFor="signup-firstName">FIRST NAME</label>

                  <div className="auth-input-wrap">
                    <UserRound size={17} />

                    <input
                      id="signup-firstName"
                      type="text"
                      name="firstName"
                      placeholder="First name"
                      value={formValues.firstName}
                      onChange={handleChange}
                      autoComplete="given-name"
                      required
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="signup-lastName">LAST NAME</label>

                  <div className="auth-input-wrap">
                    <UserRound size={17} />

                    <input
                      id="signup-lastName"
                      type="text"
                      name="lastName"
                      placeholder="Last name"
                      value={formValues.lastName}
                      onChange={handleChange}
                      autoComplete="family-name"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="signup-username">USERNAME</label>

                <div className="auth-input-wrap">
                  <AtSign size={18} />

                  <input
                    id="signup-username"
                    type="text"
                    name="username"
                    placeholder="Choose a username"
                    value={formValues.username}
                    onChange={handleChange}
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="signup-email">EMAIL ADDRESS</label>

                <div className="auth-input-wrap">
                  <Mail size={18} />

                  <input
                    id="signup-email"
                    type="email"
                    name="email"
                    placeholder="you@example.com"
                    value={formValues.email}
                    onChange={handleChange}
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="signup-password">PASSWORD</label>

                <div className="auth-input-wrap">
                  <LockKeyhole size={18} />

                  <input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder="At least 8 characters"
                    value={formValues.password}
                    onChange={handleChange}
                    autoComplete="new-password"
                    required
                  />

                  <button
                    type="button"
                    className="auth-password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div className="auth-error" role="alert">
                  <span className="auth-message-dot" />
                  {error}
                </div>
              )}

              {success && (
                <div className="auth-success" role="status">
                  <span className="auth-message-dot" />
                  {success}
                </div>
              )}

              <button
                type="submit"
                className="auth-submit"
                disabled={loading || googleLoading}
              >
                {loading ? (
                  <>
                    <LoaderCircle className="auth-spinner" size={19} />
                    Creating your account...
                  </>
                ) : (
                  <>
                    <span>Create your account</span>
                    <ArrowRight size={19} className="auth-submit-arrow" />
                  </>
                )}
              </button>
            </form>

            <div className="auth-divider">
              <span />
              <p>OR SIGN UP WITH</p>
              <span />
            </div>

            <div className="auth-google">
              {GOOGLE_CLIENT_ID ? (
                <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
                  {googleLoading ? (
                    <div className="auth-google-loading">
                      <LoaderCircle className="auth-spinner" size={19} />
                      Connecting to Google...
                    </div>
                  ) : (
                    <GoogleLogin
                      onSuccess={handleGoogleSuccess}
                      onError={() =>
                        setError("Google sign-up was cancelled or failed.")
                      }
                      theme="outline"
                      shape="pill"
                      size="large"
                      text="signup_with"
                      width="320"
                    />
                  )}
                </GoogleOAuthProvider>
              ) : (
                <p className="auth-config-note">
                  Google sign-up will be available after OAuth configuration.
                </p>
              )}
            </div>

            <div className="auth-switch">
              Already have an account?
              <button type="button" onClick={() => navigate("/login")}>
                Sign in <ArrowUpRight size={15} />
              </button>
            </div>
          </div>

          <footer className="auth-panel-footer">
            <span>BUILT FOR YOUR NEXT IDEA</span>
            <span>© OPTIPIXEL</span>
          </footer>
        </section>
      </div>
    </main>
  );
};

export default SignupForm;
