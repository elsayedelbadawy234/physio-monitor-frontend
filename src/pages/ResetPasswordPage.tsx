import { useI18n } from "../i18n";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { CheckCircle2, Lock } from "lucide-react";
import AuthLayout from "../components/layout/AuthLayout";
import Button from "../components/common/Button";
import Input from "../components/common/Input";
import PasswordInput from "../components/common/PasswordInput";
import Alert from "../components/common/Alert";
import { setPassword as updatePassword } from "../data/accounts";
import { passwordStrength, validateConfirmPassword, validateEmail, validatePassword } from "../utils/validators";
import { cn } from "../utils/cn";
import type { FieldErrors } from "../types";

type ResetField = "email" | "password" | "confirmPassword";

const STRENGTH_STYLES = {
  weak: { bar: "bg-danger", text: "text-danger", width: "w-1/3", label: "Weak" },
  fair: { bar: "bg-warning", text: "text-warning", width: "w-2/3", label: "Fair" },
  strong: { bar: "bg-success", text: "text-success", width: "w-full", label: "Strong" },
};

export default function ResetPasswordPage() {
  const { t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const presetEmail = (location.state as { email?: string } | null)?.email ?? "";
  const [email, setEmail] = useState(presetEmail);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors<ResetField>>({});
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState(false);

  const strength = STRENGTH_STYLES[passwordStrength(password)];

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: FieldErrors<ResetField> = {
      email: validateEmail(email),
      password: validatePassword(password),
      confirmPassword: validateConfirmPassword(password, confirmPassword),
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setSubmitting(true);
    setFailed(false);
    const updated = await updatePassword(email, password);
    setSubmitting(false);
    if (!updated) {
      setFailed(true);
      return;
    }
    setDone(true);
  };

  return (
    <AuthLayout
      image="/media/anatomy-heart-lungs.webp"
      imageAlt={t("3D shoulder joint illustration with glowing cartilage and motion arcs")}
      panelTitle={t("New password, same clinical workspace.")}
      panelPoints={[
        t("Password rules are checked as you type"),
        t("Visibility toggle on both password fields"),
        t("Patients and sessions stay as they are"),
      ]}
    >
      {done ? (
        <div className="surface-card p-7">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-success/35 bg-success/10 text-success">
            <CheckCircle2 aria-hidden="true" className="h-6 w-6" />
          </span>
          <h1 className="mt-5 text-2xl font-semibold text-ink">{t("Password updated")}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {t("The new password is active for {email}.", { email })}
          </p>

          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <Button fullWidth onClick={() => navigate("/login", { state: { email } })}>
              {t("Back to login")}
            </Button>
            <Button to="/" variant="secondary" fullWidth>
              {t("Back to home")}
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <h1 className="text-[28px] font-semibold leading-tight text-ink">{t("Reset Password")}</h1>
          <p className="mt-2 text-sm text-muted">{t("Choose a new password for your account.")}</p>

          {failed && (
            <Alert variant="error" title={t("No account with this email")} className="mt-5">
              {t("There is no account with that address on this device.")}
            </Alert>
          )}

          <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
            <Input
              id="reset-email"
              label={t("Email")}
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder={t("name@hospital.com")}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (errors.email) setErrors((current) => ({ ...current, email: undefined }));
                setFailed(false);
              }}
              error={errors.email}
              required
            />

            <div>
              <PasswordInput
                id="reset-password"
                label={t("New password")}
                autoComplete="new-password"
                placeholder={t("Create a password")}
                icon={Lock}
                hint={t("At least 8 characters, with a letter and a number.")}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (errors.password) setErrors((current) => ({ ...current, password: undefined }));
                }}
                error={errors.password}
                required
              />
              {password && (
                <div className="mt-2 flex items-center gap-2">
                  <span className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <span className={cn("block h-full rounded-full transition-all", strength.bar, strength.width)} />
                  </span>
                  <span className={cn("w-14 text-end text-[11px] font-medium", strength.text)}>{strength.label}</span>
                </div>
              )}
            </div>

            <PasswordInput
              id="reset-confirm"
              label={t("Confirm password")}
              autoComplete="new-password"
              placeholder={t("Re-enter your password")}
              icon={Lock}
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                if (errors.confirmPassword) setErrors((current) => ({ ...current, confirmPassword: undefined }));
              }}
              error={errors.confirmPassword}
              required
            />

            <Button type="submit" size="lg" fullWidth loading={submitting}>
              {submitting ? t("Saving") : t("Save new password")}
            </Button>
          </form>

          <p className="mt-6 text-center text-[13px] text-muted">
            <Link to="/login" className="font-semibold text-cyan-bright underline-offset-2 hover:underline">
              {t("Back to login")}
            </Link>
          </p>
        </div>
      )}
    </AuthLayout>
  );
}
