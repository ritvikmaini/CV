// The links row on phone pages, so a visitor reading any page can reach the
// résumé without going home: under About's role line, and at the end of every
// page. Desktop keeps its links in the corner (SocialLinks), so this is phone only.
import LinkRow from "@/components/LinkRow";

export default function PageLinks({ placement }: { placement: "under-role" | "end" }) {
  return (
    <div className={`md:hidden ${placement === "end" ? "mt-16" : "mt-3"}`}>
      {/* Under the role line it's contact, not chrome: links only. */}
      <LinkRow compact switches={placement === "end"} />
    </div>
  );
}
