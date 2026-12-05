import { cn } from "../../utils/cn";

export default function Divider({ className }: { className?: string }) {
  return <hr aria-hidden="true" className={cn("divider", className)} />;
}
