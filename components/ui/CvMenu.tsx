import { Download } from "lucide-react";
import { site } from "@/content/site";
import { t } from "@/lib/i18n";

/**
 * Direct "Download CV" link (SPEC §5.1).
 */
export function CvMenu() {
  return (
    <a href={site.cv.ai} download className="btn btn-ghost" data-magnetic>
      <Download size={16} aria-hidden />
      {t.hero.downloadCv}
    </a>
  );
}
