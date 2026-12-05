import { useEffect, useState } from "react";

/**
 * Highlights the nav item of the section currently in view.
 * `sectionIds` should be a stable array (module-level constant) to avoid
 * re-binding listeners on every render.
 */
export function useScrollSpy(sectionIds: string[], offset = 96): string {
  const [active, setActive] = useState<string>(sectionIds[0] ?? "");

  useEffect(() => {
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => element !== null);

    if (elements.length === 0) return;

    const update = () => {
      const position = window.scrollY + offset + 24;
      let current = elements[0].id;

      for (const element of elements) {
        if (element.offsetTop <= position) current = element.id;
      }

      const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 120;
      if (nearBottom) current = elements[elements.length - 1].id;

      setActive(current);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);

    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [sectionIds, offset]);

  return active;
}
