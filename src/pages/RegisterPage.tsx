import { useI18n } from "../i18n";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Lock, Mail, Phone, User } from "lucide-react";
import AuthLayout from "../components/layout/AuthLayout";
import Button from "../components/common/Button";
import Input from "../components/common/Input";
import PasswordInput from "../components/common/PasswordInput";
import Checkbox from "../components/common/Checkbox";
import Modal from "../components/common/Modal";
import { ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { passwordStrength, validateConfirmPassword, validateEmail, validateName, validatePassword, validatePhone } from "../utils/validators";
import { cn } from "../utils/cn";
import type { FieldErrors } from "../types";

type RegisterField = "fullName" | "email" | "phone" | "password" | "confirmPassword" | "terms";

const STRENGTH_STYLES = {
  weak: { bar: "bg-danger", text: "text-danger", width: "w-1/3", label: "Weak" },
  fair: { bar: "bg-warning", text: "text-warning", width: "w-2/3", label: "Fair" },
  strong: { bar: "bg-success", text: "text-success", width: "w-full", label: "Strong" },
};

export default function RegisterPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { signUp } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<FieldErrors<RegisterField>>({});
  const [submitting, setSubmitting] = useState(false);
  const [created] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);

  const strength = STRENGTH_STYLES[passwordStrength(password)];

  const clearError = (field: RegisterField) => setErrors((current) => ({ ...current, [field]: undefined }));

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: FieldErrors<RegisterField> = {
      fullName: validateName(fullName),
      email: validateEmail(email),
      phone: validatePhone(phone),
      password: validatePassword(password),
      confirmPassword: validateConfirmPassword(password, confirmPassword),
      terms: terms ? undefined : t("Accept the terms to continue."),
    };

    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setSubmitting(true);
    try {
      await signUp(email.trim(), password, fullName.trim());
      navigate("/app", { replace: true });
    } catch (error) {
      setErrors({
        email:
          error instanceof ApiError && error.status === 409
            ? t("An account with this email already exists. Sign in instead.")
            : error instanceof ApiError
              ? error.message
              : t("The account could not be created. Try again."),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      image="/media/anatomy-heart-lungs.webp"
      imageAlt={t("3D illustration of a glowing heart inside translucent lungs")}
      panelTitle={t("Set up your clinical workspace.")}
      panelPoints={[
        t("One profile for monitoring, rehabilitation and records"),
        t("Your name appears across every clinical page"),
        t("Patients and sessions are stored on the server, in your account"),
      ]}
    >
      {created ? (
        <div className="surface-card p-7">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-success/35 bg-success/10 text-success">
            <CheckCircle2 aria-hidden="true" className="h-6 w-6" />
          </span>
          <h1 className="mt-5 text-2xl font-semibold text-ink">{t("Account created")}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {t("Your account for")} <span className="font-medium text-ink">{email.trim()}</span> {t("is ready. Sign in with the password you just set.")}
          </p>

          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <Button fullWidth onClick={() => navigate("/login", { state: { email: email.trim() } })} iconRight={<ArrowRight aria-hidden="true" className="h-4 w-4" />}>
              {t("Continue to login")}
            </Button>
            <Button to="/" variant="secondary" fullWidth>
              {t("Back to home")}
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <h1 className="text-[28px] font-semibold leading-tight text-ink">{t("Create Account")}</h1>
          <p className="mt-2 text-sm text-muted">{t("Set up the clinician profile that signs you in.")}</p>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
            <Input
              id="register-name"
              label={t("Full name")}
              autoComplete="name"
              placeholder={t("Your full name")}
              icon={User}
              value={fullName}
              onChange={(event) => {
                setFullName(event.target.value);
                clearError("fullName");
              }}
              error={errors.fullName}
              required
            />

            <Input
              id="register-email"
              label={t("Email")}
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder={t("name@hospital.com")}
              icon={Mail}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                clearError("email");
              }}
              error={errors.email}
              required
            />

            <Input
              id="register-phone"
              label={t("Phone number")}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+20 100 000 0000"
              icon={Phone}
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value);
                clearError("phone");
              }}
              error={errors.phone}
              required
            />

            <div>
              <PasswordInput
                id="register-password"
                label={t("Password")}
                autoComplete="new-password"
                placeholder={t("Create a password")}
                icon={Lock}
                hint={t("At least 8 characters, with a letter and a number.")}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  clearError("password");
                  clearError("confirmPassword");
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
              id="register-confirm"
              label={t("Confirm password")}
              autoComplete="new-password"
              placeholder={t("Re-enter your password")}
              icon={Lock}
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                clearError("confirmPassword");
              }}
              error={errors.confirmPassword}
              required
            />

            <Checkbox
              id="register-terms"
              checked={terms}
              onChange={(checked) => {
                setTerms(checked);
                clearError("terms");
              }}
              error={errors.terms}
              label={
                <span>
                  {t("I agree to the")}{" "}
                  <button type="button" onClick={() => setTermsOpen(true)} className="font-medium text-cyan-bright underline-offset-2 hover:underline">
                    {t("terms and conditions")}
                  </button>
                </span>
              }
            />

            <Button type="submit" size="lg" fullWidth loading={submitting} iconRight={submitting ? undefined : <ArrowRight aria-hidden="true" className="h-4 w-4" />}>
              {submitting ? t("Creating account") : t("Create Account")}
            </Button>
          </form>

          <p className="mt-6 text-center text-[13px] text-muted">
            {t("Already have an account?")}{" "}
            <Link to="/login" className="font-semibold text-cyan-bright underline-offset-2 hover:underline">
              {t("Login")}
            </Link>
          </p>
        </div>
      )}

      <Modal open={termsOpen} onClose={() => setTermsOpen(false)} title={t("Terms and conditions")}>
        <p>
          {t("Physio Monitor AI is a clinical monitoring and rehabilitation workspace. Readings, predictions and reports are tools for the clinician and do not replace professional judgement.")}
        </p>
        <p>
          {t("Your account, the patients you add and every session you save are stored in this browser on this device. Clearing site data removes them.")}
        </p>
        <p>
          {t("You are responsible for the accuracy of the values you enter and for handling patient information in line with the rules that apply to you.")}
        </p>
        <Button variant="secondary" fullWidth className="mt-2" onClick={() => setTermsOpen(false)}>
          {t("Close")}
        </Button>
      </Modal>
    </AuthLayout>
  );
}
