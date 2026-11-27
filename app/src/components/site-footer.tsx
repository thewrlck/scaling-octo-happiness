import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export function SiteFooter({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);

  return (
    <footer className="site-footer">
      <div className="shell footer-inner">
        <strong>satsagency</strong>
        <span>{dict.footer.claim}</span>
        <Link href={`/${locale}/privacy/`}>{dict.footer.privacy}</Link>
      </div>
    </footer>
  );
}
