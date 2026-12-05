import { useI18n } from "../../i18n";
import { useLocation } from "react-router-dom";
import useDocumentTitle from "../../hooks/useDocumentTitle";

const TITLES: Record<string, string | undefined> = {
  "/": undefined,
  "/login": "Sign In",
  "/register": "Create Account",
  "/forgot-password": "Forgot Password",
  "/reset-password": "Reset Password",
};

function PublicTitle({ pathname }: { pathname: string }) {
  const { t } = useI18n();
  const title = pathname in TITLES ? TITLES[pathname] : t("Page Not Found");
  useDocumentTitle(title);
  return null;
}

/**
 * Sets the document title for the active public route. Unknown paths fall back
 * to "Page Not Found". Clinical pages (/app/...) set their own titles in the shell.
 */
export default function RouteTitle() {
  const { pathname } = useLocation();
  if (pathname.startsWith("/app")) return null;
  return <PublicTitle pathname={pathname} />;
}
