// A list page's title and the line under it ("8 entries, most recent first"),
// the same on Education, Experience and Projects, so the three open alike and
// their lists start at the same height.
import { H1, MUTED } from "./site";

export default function ListHeader({ title, count }: { title: string; count: number }) {
  return (
    <>
      <h1 className={H1}>{title}</h1>
      <p className={`mt-1 text-[16px] ${MUTED}`}>
        {count} {count === 1 ? "entry" : "entries"}, most recent first
      </p>
    </>
  );
}
