
import React, { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Sparkles,
  Layers3,
  Image,
  Home,
} from "lucide-react";
import { GoogleLogin, GoogleOAuthProvider } from "@react-oauth/google";

import { AuthContext } from "../../context/AuthContext";
import "./Starter.css";

const API_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:4000"
).replace(/\/$/, "");

const GOOGLE_CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID;

const LoginForm = () => {
  const navigate = useNavigate();
  const { setIsLoggedIn } = useContext(AuthContext);

  const [formValues, setFormValues] = useState({
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormValues((prev) => ({
      ...prev,
      [name]: value,
    }));

    setError("");
  };

  const validateForm = () => {
    if (!formValues.email.trim()) {
      setError("Please enter your email address.");
      return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formValues.email)) {
      setError("Please enter a valid email address.");
      return false;
    }

    if (!formValues.password) {
      setError("Please enter your password.");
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

      const response = await axios.post(
        `${API_URL}/login`,
        {
          email: formValues.email.trim(),
          password: formValues.password,
        },
        {
          withCredentials: true,
        }
      );

      if (!response.data.success) {
        setError(response.data.message || "Unable to login.");
        return;
      }

      setIsLoggedIn(true);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Login failed. Please check your credentials."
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
        setError(response.data.message || "Google login failed.");
        return;
      }

      setIsLoggedIn(true);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Google sign-in failed. Please try again."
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
    <main className="auth-page auth-login-page">
      <div className="auth-background-glow auth-glow-one" />
      <div className="auth-background-glow auth-glow-two" />
      <div className="auth-background-ring" />

      <div className="auth-shell">
        <section className="auth-visual">
          <div className="auth-visual-grid" />

          <header className="auth-brand-header">
            <Brand />
          </header>

          <div className="auth-visual-main">
            <div className="auth-eyebrow">
              <span className="auth-eyebrow-dot" />
              YOUR CREATIVE SPACE
            </div>

            <h1>
              Ideas deserve
              <br />
              a place to
              <br />
              <em>become real.</em>
            </h1>

            <p className="auth-visual-description">
              Your images, projects and creative workflow.
              Everything together in one focused workspace.
            </p>

            <div className="auth-artwork">
              <div className="auth-art-orbit auth-orbit-one" />
              <div className="auth-art-orbit auth-orbit-two" />
              <div className="auth-art-glow" />

              <div className="auth-art-cube">
                <div className="auth-cube-face cube-front" />
                <div className="auth-cube-face cube-side" />
                <div className="auth-cube-face cube-top" />
              </div>

              <div className="auth-art-spark auth-spark-one">✳</div>
              <div className="auth-art-spark auth-spark-two">✦</div>

              <div className="auth-art-caption">
                <span>01</span>
                <span>CREATIVE POSSIBILITIES</span>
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
              New here?
              <button type="button" onClick={() => navigate("/signup")}>
                Create account <ArrowUpRight size={15} />
              </button>
            </div>
          </div>

          <div className="auth-mobile-brand">
            <Brand />
          </div>

          <div className="auth-form-wrap">
            <div className="auth-heading">
              <div className="auth-heading-index">
                <span>01</span>
                <span className="auth-heading-line" />
                WELCOME BACK
              </div>

              <h2>
                Good to see
                <br />
                <em>you again.</em>
              </h2>

              <p>
                Sign in to continue creating something extraordinary.
              </p>
            </div>

            <form className="auth-form" onSubmit={handleSubmit}>
              <div className="auth-field">
                <label htmlFor="login-email">EMAIL ADDRESS</label>

                <div className="auth-input-wrap">
                  <Mail size={18} />

                  <input
                    id="login-email"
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
                <div className="auth-label-row">
                  <label htmlFor="login-password">PASSWORD</label>
                </div>

                <div className="auth-input-wrap">
                  <LockKeyhole size={18} />

                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder="Enter your password"
                    value={formValues.password}
                    onChange={handleChange}
                    autoComplete="current-password"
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

              <button
                type="submit"
                className="auth-submit"
                disabled={loading || googleLoading}
              >
                {loading ? (
                  <>
                    <LoaderCircle className="auth-spinner" size={19} />
                    Signing in...
                  </>
                ) : (
                  <>
                    <span>Sign in to your account</span>
                    <ArrowRight size={19} className="auth-submit-arrow" />
                  </>
                )}
              </button>
            </form>

            <div className="auth-divider">
              <span />
              <p>OR CONTINUE WITH</p>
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
                        setError("Google sign-in was cancelled or failed.")
                      }
                      theme="outline"
                      shape="pill"
                      size="large"
                      text="continue_with"
                      width="320"
                    />
                  )}
                </GoogleOAuthProvider>
              ) : (
                <p className="auth-config-note">
                  Google sign-in will be available after OAuth configuration.
                </p>
              )}
            </div>

            <div className="auth-switch">
              Don't have an account?
              <button type="button" onClick={() => navigate("/signup")}>
                Create an account <ArrowUpRight size={15} />
              </button>
            </div>
          </div>

          <footer className="auth-panel-footer">
            <span>SECURE ACCESS TO YOUR CREATIVE SPACE</span>
            <span>© OPTIPIXEL</span>
          </footer>
        </section>
      </div>
    </main>
  );
};

export default LoginForm;
