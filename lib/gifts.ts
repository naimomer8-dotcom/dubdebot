import { db } from "./supabase";
import { enrollCourses } from "./schooler";

/**
 * Gift links: ?gift=<code> on signup unlocks specific courses for free, without a paid plan.
 * Codes live here only (never a course id from the URL), so a link can't open more than it was made for.
 */
export const GIFTS: Record<string, { courses: number[]; label: string }> = {
  // Omer's post in the Claude community: Nir's sales course "פשוט למכור הרבה יותר"
  "omer-claude": { courses: [50], label: "קורס המכירות במתנה (קהילת Claude, עומר)" },
};

export const giftCode = (utm: unknown) => {
  const c = String((utm as Record<string, unknown> | null)?.gift ?? "").toLowerCase().trim();
  return GIFTS[c] ? c : null;
};

/** Grants the gift once: unlocks the courses in the platform and enrolls the user in Schooler for the course files. */
export async function grantGift(userId: string, utm: unknown) {
  const code = giftCode(utm);
  if (!code) return null;
  const gift = GIFTS[code];
  const supabase = db();
  const { data: u } = await supabase.from("users").select("email, full_name, phone, gift_courses, course_links").eq("id", userId).single();
  if (!u) return null;
  const have = new Set<number>((u.gift_courses as number[] | null) ?? []);
  const add = gift.courses.filter((id) => !have.has(id));
  if (!add.length) return code;
  const r = await enrollCourses({ email: u.email, full_name: u.full_name, phone: u.phone }, add, true).catch((e) => ({ ok: false, links: {} as Record<string, string>, error: String(e) }));
  const links = { ...((u.course_links as Record<string, string>) ?? {}), ...(r.links ?? {}) };
  await supabase.from("users").update({ gift_courses: [...have, ...add], ...(Object.keys(links).length ? { course_links: links } : {}) }).eq("id", userId);
  await supabase.from("events").insert({ user_id: userId, type: "gift:course", meta: { code, courses: add, schooler_ok: r.ok } });
  return code;
}
