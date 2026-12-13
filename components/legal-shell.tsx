import Link from "next/link";
import { siteClass } from "@/components/site/shell";
import { LogoMark } from "@/components/site/logo";

interface LegalShellProps {
  title: string;
  description: string;
  updatedAt: string;
  /** The words before the date; Arabic pages pass their own. */
  updatedLabel?: string;
  children: React.ReactNode;
}

/** The privacy and data pages: the ANOOS SH R wordmark, a way back to the app, and the text. */
export default function LegalShell({
  title,
  description,
  updatedAt,
  updatedLabel = "Last updated",
  children,
}: LegalShellProps) {
  return (
    <div className={siteClass}>
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          padding: "calc(16px + env(safe-area-inset-top)) 20px 16px",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <Link href="/dashboard" className="wordmark" dir="ltr" style={{ fontSize: 18, lineHeight: "24px" }}>
          <LogoMark className="wordmark-mark" />
          <span>ANOOS SH R</span>
        </Link>
        <Link href="/dashboard" className="btn button-sm">
          رجوع للتطبيق
        </Link>
      </header>
      <main id="main">
        <article className="wrap-narrow legal">
          <span className="eyebrow-chip caption-4">
            {updatedLabel} {updatedAt}
          </span>
          <h1 className="heading-3">{title}</h1>
          <p className="body-3 muted" style={{ marginTop: 16 }}>
            {description}
          </p>
          <div className="legal-body body-3">{children}</div>
        </article>
      </main>
    </div>
  );
}
