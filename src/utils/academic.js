// The academic access request as an email (components/AcademicForm.jsx). Pure, so node --test can check it.
export function academicMailto(to, f = {}) {
  const lines = [
    `Name: ${f.name || ""}`,
    `Email: ${f.email || ""}`,
    `Institution: ${f.institution || ""}`,
    `Role: ${f.role || ""}`,
    `Project title: ${f.title || ""}`,
    `Project: ${f.summary || ""}`,
    `What I need: ${(f.needs || []).join(", ")}`,
    `Expected end date: ${f.end || ""}`,
    `Non-commercial research or teaching; we will cite NotiFlow's methodology page: ${f.agree ? "yes" : "no"}`,
  ];
  const subject = `NotiFlow non-commercial research: ${String(f.title || "").trim() || "request"}`;
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
}
