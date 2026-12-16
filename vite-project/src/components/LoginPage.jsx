import { useState } from "react";
import "./LoginPage.css";

function MapArtwork() {
  return (
    <div className="login-map-art" aria-hidden="true">
      <img className="india-earth-image" src="/india-earth-horizon.png" alt="" />
      <div className="globe-transition">
        <div className="rotating-globe">
          <svg viewBox="0 0 280 280" fill="none" role="presentation">
            <defs>
              <clipPath id="world-globe-clip">
                <circle cx="140" cy="140" r="126" />
              </clipPath>
            </defs>
            <circle className="globe-sphere" cx="140" cy="140" r="126" />
            <g clipPath="url(#world-globe-clip)">
              <ellipse className="globe-latitude" cx="140" cy="140" rx="126" ry="43" />
              <ellipse className="globe-latitude" cx="140" cy="140" rx="126" ry="84" />
              <ellipse className="globe-meridian" cx="140" cy="140" rx="46" ry="126" />
              <ellipse className="globe-meridian" cx="140" cy="140" rx="91" ry="126" />
              <g className="globe-landmasses">
                <path d="m22 67 19-17 27-9 18 12 24-3 15 14-8 20-19 4-11 17-22 1-11 17-20-5-8-20-18-9Z" />
                <path d="m92 132 18-11 18 8 13 19-8 19-6 28-14 24-14-12 2-22-13-17 4-19-13-8Z" />
                <path d="m130 69 14-10 20 4 10 12 17 2 7 12-13 12-18-4-10 13-19-2-10-10-16-2-5-12Z" />
                <path d="m171 112 18-8 22 8 12 19-9 18-7 27-18 14-13-18-5-22-12-14Z" />
                <path d="m220 169 19-4 21 12-10 19-22 3-16-13Z" />
                <path d="m66 214 8-7 9 8-4 12-9 1Z" />
              </g>
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage({ onLogin, authReady = true, authError = "" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [theme, setTheme] = useState("dark");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await onLogin({ email, password, rememberMe });
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : "Sign-in failed. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main
      className="map-login-page"
      data-theme={theme}
    >
      <div className="map-login-visual" aria-hidden="true">
        <MapArtwork />
      </div>

      <button
        className="map-theme-toggle"
        type="button"
        onClick={() => setTheme((current) => current === "light" ? "dark" : "light")}
        aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
        title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
      >
        {theme === "light" ? (
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M17 11.2A7.2 7.2 0 0 1 8.8 3 7.2 7.2 0 1 0 17 11.2Z" />
          </svg>
        ) : (
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <circle cx="10" cy="10" r="3.2" />
            <path d="M10 1.8v2m0 12.4v2m8.2-8.2h-2M3.8 10h-2m14-5.8-1.4 1.4M5.6 14.4l-1.4 1.4m11.6 0-1.4-1.4M5.6 5.6 4.2 4.2" />
          </svg>
        )}
        <span>{theme === "light" ? "LIGHT" : "DARK"}</span>
      </button>

      <section className="map-login-panel" aria-labelledby="login-title">
        <div className="map-login-form-wrap">
          <h1 id="login-title">Login</h1>
          <p className="login-subtitle">
            Sign in to access the GIS Surveyor Portal.
          </p>

          <form className="map-login-form" onSubmit={handleSubmit}>
            <label htmlFor="login-email">Email / Username</label>
            <div className="login-input-wrap">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="2.5" y="4" width="19" height="16" rx="2" />
                <path d="m3.5 5.5 8.5 6.5 8.5-6.5" />
              </svg>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                placeholder="Email address"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={isSubmitting}
                required
              />
            </div>

            <label className="login-password-label" htmlFor="login-password">
              Password
            </label>
            <div className="login-input-wrap">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3" />
              </svg>
              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isSubmitting}
                required
              />
              <button
                className="password-visibility"
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "HIDE" : "SHOW"}
              </button>
            </div>

            <label className="remember-me-option">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
                disabled={isSubmitting}
              />
              <span>Remember me</span>
            </label>

            {(error || authError) && (
              <p className="login-error" role={error ? "alert" : "status"}>
                {error || authError}
              </p>
            )}

            <button
              className="map-login-submit"
              type="submit"
              disabled={isSubmitting || !authReady}
            >
              <span>
                {!authReady
                  ? "Connecting..."
                  : isSubmitting
                    ? "Signing in..."
                    : "Login"}
              </span>
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M4 10h12m-5-5 5 5-5 5" />
              </svg>
            </button>
          </form>
          <p className="login-security-note">
            Access is limited to the configured surveyor account.
          </p>
        </div>
      </section>
    </main>
  );
}
