import { useI18n } from "../i18n";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Mail } from "lucide-react";
import AuthLayout from "../components/layout/AuthLayout";
import Button from "../components/common/Button";
import Input from "../components/common/Input";
import Alert from "../components/common/Alert";
import { findAccount } from "../data/accounts";
import { validateEmail } from "../utils/validators";
import type { FieldErrors } from "../types";

type ForgotField = "email";

export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<FieldErrors<ForgotField>>({});
  const [submitting, setSubmitting] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const emailError = validateEmail(email);
    setErrors({ email: emailError });
    if (emailError) return;

    setSubmitting(true);
    setNotFound(false);
    window.setTimeout(() => {
      setSubmitting(false);
      if (findAccount(email)) {
        navigate("/reset-password", { state: { email: email.trim() } });
      } else {
        setNotFound(true);
      }
    }, 400);
  };

  return (
    <AuthLayout
      image="/media/anatomy-heart-lungs.webp"
      imageAlt={t("Translucent 3D lungs illustration with a glowing bronchial tree")}
      panelTitle={t("Recover access without the guesswork.")}
      panelPoints={[
        t("Set a new password for the account on this device"),
        t("The same validation rules as the rest of the platform"),
        t("Your patients and sessions stay untouched"),
      ]}
    >
      <div>
        <h1 className="text-[28px] font-semibold leading-tight text-ink">{t("Forgot Password")}</h1>
        <p className="mt-2 text-sm text-muted">{t("Enter the email on your account to set a new password.")}</p>

        {notFound && (
          <Alert variant="error" title={t("No account with this email")} className="mt-5">
            {t("There is no account with that address on this device. Check the spelling, or create an account.")}
          </Alert>
        )}

        <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
          <Input
            id="forgot-email"
            label={t("Email")}
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder={t("name@hospital.com")}
            icon={Mail}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (errors.email) setErrors({ email: undefined });
              setNotFound(false);
            }}
            error={errors.email}
            hint={t("Use the address you signed up with.")}
            required
          />

          <Button type="submit" size="lg" fullWidth loading={submitting} iconRight={submitting ? undefined : <ArrowRight aria-hidden="true" className="h-4 w-4" />}>
            {submitting ? t("Checking the account") : t("Continue")}
          </Button>
        </form>

        <p className="mt-6 text-center text-[13px] text-muted">
          {t("Remembered it?")}{" "}
          <Link to="/login" className="font-semibold text-cyan-bright underline-offset-2 hover:underline">
            {t("Back to login")}
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
