import { useI18n } from "../../i18n";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import Input from "./Input";
import type { InputProps } from "./Input";

type PasswordInputProps = Omit<InputProps, "type" | "rightSlot">;

export default function PasswordInput({ id, ...rest }: PasswordInputProps) {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  return (
    <Input
      {...rest}
      id={id}
      type={visible ? "text" : "password"}
      rightSlot={
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? t("Hide password") : t("Show password")}
          aria-pressed={visible}
          aria-controls={id}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted/70 transition-colors hover:bg-white/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-bright/60"
        >
          {visible ? <EyeOff aria-hidden="true" className="h-[18px] w-[18px]" /> : <Eye aria-hidden="true" className="h-[18px] w-[18px]" />}
        </button>
      }
    />
  );
}
