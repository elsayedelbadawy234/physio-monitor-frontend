import { useEffect } from "react";
import { useI18n } from "../i18n";

const SITE_NAME = "Physio Monitor AI";
const SITE_TAGLINE = "AI-Powered Clinical Monitoring & Rehabilitation";

/**
 * Keeps the browser tab title in sync with the current screen.
 * Passing no title restores the full site title used on the landing page.
 */
export default function useDocumentTitle(title?: string) {
  const { t, lang } = useI18n();
  useEffect(() => {
    document.title = title ? `${t(title)} | ${SITE_NAME}` : `${SITE_NAME} - ${t(SITE_TAGLINE)}`;
  }, [title, t, lang]);
}
