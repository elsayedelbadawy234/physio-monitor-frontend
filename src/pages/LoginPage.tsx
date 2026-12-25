import { useI18n } from "../i18n";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, CheckCircle2, Lock, Mail } from "lucide-react";
import AuthLayout from "../components/layout/AuthLayout";
import Button from "../components/common/Button";
import Input from "../components/common/Input";
import PasswordInput from "../components/common/PasswordInput";
import Checkbox from "../components/common/Checkbox";
import Alert from "../components/common/Alert";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../api/client";
import { validateEmail } from "../utils/validators";
import type { FieldErrors } from "../types";

type LoginField = "email" | "password";
type Status = "idle" | "submitting" | "success" | "error";

export default function LoginPage() {
  const { t } = useI18n();
  const { user, signIn, signOut } = useAuth();
  const location = useLocation();
  const presetEmail = (location.state as { email?: string } | null)?.email ?? "";
  const [email, setEmail] = useState(presetEmail);
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState<FieldErrors<LoginField>>({});
  const [status, setStatus] = useState<Status>(user ? "success" : "idle");
  const [signedInName, setSignedInName] = useState(user?.name ?? "");
  const [failure, setFailure] = useState("");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: FieldErrors<LoginField> = {
      email: validateEmail(email),
      password: password ? undefined : t("Enter your password."),
    };
    setErrors(nextErrors);
    if (nextErrors.email || nextErrors.password) {
      setStatus("idle");
      return;
    }

    setStatus("submitting");
    setFailure("");
    try {
      await signIn(email, password, remember);
      setSignedInName(email);
      setStatus("success");
    } catch (error) {
      setFailure(
        error instanceof ApiError && error.status === 401
          ? t("The API rejected that email and password.")
          : error instanceof Error
            ? error.message
            : t("Sign-in failed. Try again."),
      );
      setStatus("error");
    }
  };

  const resetView = () => {
    signOut();
    setStatus("idle");
    setPassword("");
    setSignedInName("");
  };

  return (
    <AuthLayout
      image="/media/anatomy-heart-lungs.webp"
      imageAlt={t("3D medical illustration of a glowing heart inside translucent lungs")}
      panelTitle={t("Every signal in one clinical workspace.")}
      panelPoints={[
        t("Live heart rate and SpO2 with an animated ECG-style trace"),
        t("Camera-based rehabilitation tracking with joint angles"),
        t("Patient records, PDF reports and dataset analytics"),
      ]}
    >
      {status === "success" ? (
        <div className="surface-card p-7">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-success/35 bg-success/10 text-success">
            <CheckCircle2 aria-hidden="true" className="h-6 w-6" />
          </span>
          <h1 className="mt-5 text-2xl font-semibold text-ink">{t("Signed in")}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {t("Welcome, {name}. Your workspace is ready.", { name: signedInName || user?.name || "" })}
          </p>

          <Button to="/app/live-monitor" size="lg" fullWidth className="mt-6" iconRight={<ArrowRight aria-hidden="true" className="h-4 w-4" />}>
            {t("Open clinical platform")}
          </Button>

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Button to="/" variant="secondary" fullWidth>
              {t("Back to home")}
            </Button>
            <Button variant="ghost" fullWidth onClick={resetView}>
              {t("Sign out")}
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <h1 className="text-[28px] font-semibold leading-tight text-ink">{t("Welcome Back")}</h1>
          <p className="mt-2 text-sm text-muted">{t("Sign in to your clinical workspace.")}</p>

          {status === "error" && (
            <Alert variant="error" title={t("Invalid credentials")} className="mt-5">
              {failure || t("That email and password were not accepted by the server.")}
            </Alert>
          )}

          <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
            <Input
              id="login-email"
              label={t("Email")}
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder={t("name@hospital.com")}
              icon={Mail}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (errors.email) setErrors((current) => ({ ...current, email: undefined }));
                if (status === "error") setStatus("idle");
              }}
              error={errors.email}
              required
            />

            <PasswordInput
              id="login-password"
              label={t("Password")}
              autoComplete="current-password"
              placeholder={t("Enter your password")}
              icon={Lock}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (errors.password) setErrors((current) => ({ ...current, password: undefined }));
                if (status === "error") setStatus("idle");
              }}
              error={errors.password}
              required
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Checkbox id="login-remember" checked={remember} onChange={setRemember} label={t("Remember me on this device")} />
              <Link to="/forgot-password" className="text-[12.5px] font-medium text-cyan-bright underline-offset-2 hover:underline">
                {t("Forgot password?")}
              </Link>
            </div>

            <Button
              type="submit"
              size="lg"
              fullWidth
              loading={status === "submitting"}
              iconRight={status === "submitting" ? undefined : <ArrowRight aria-hidden="true" className="h-4 w-4" />}
            >
              {status === "submitting" ? t("Signing in") : t("Login")}
            </Button>
          </form>

          <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-[12px] leading-relaxed text-muted">
            <p className="font-medium text-ink">{t("Demo accounts")}</p>
            <p className="mt-1 font-mono text-[11.5px]" dir="ltr">
              admin@physio.local / Admin12345!
              <br />
              physio@physio.local / Physio12345!
              <br />
              patient@physio.local / Patient12345!
            </p>
          </div>

          <p className="mt-4 text-center text-[13px] text-muted">
            {t("New to Physio Monitor AI?")}{" "}
            <Link to="/register" className="font-semibold text-cyan-bright underline-offset-2 hover:underline">
              {t("How accounts are created")}
            </Link>
          </p>
        </div>
      )}
    </AuthLayout>
  );
}
