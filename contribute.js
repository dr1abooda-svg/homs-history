"use strict";

const form = document.getElementById("draft-form");
const result = document.getElementById("draft-result");
const draft = document.getElementById("draft-text");
const status = document.getElementById("draft-status");
const create = document.getElementById("draft-make");
const clear = document.getElementById("draft-clear");
const material = new URLSearchParams(location.search).get("material") ?? "";
const localItem = /^(article|source|document|question|place|family|profile)-[a-z0-9-]+\.html(#[a-z0-9-]+)?$/.test(material);

if (localItem) {
  const context = document.getElementById("draft-context");
  const link = document.createElement("a");
  link.href = material;
  link.textContent = "ارجع إلى المادّة";
  context.append(link);
  context.hidden = false;
}

form.addEventListener("submit", event => event.preventDefault());
create.hidden = clear.hidden = false;
create.addEventListener("click", () => {
  if (!form.reportValidity()) return;
  const values = new FormData(form);
  const lines = [
    "أرشيف حمص | مسوّدة مساهمة",
    "النوع · " + values.get("kind"),
    "العنوان · " + values.get("title").trim(),
  ];
  if (localItem) lines.push("المادّة · " + new URL(material, location.href).href);
  lines.push("", values.get("body").trim(), "");
  for (const [name, label] of [
    ["where", "المكان أو التاريخ"], ["reference", "المرجع"], ["material", "وصف المرفق"],
    ["credit", "نسبة المساهمة"], ["contact", "وسيلة التواصل"],
  ]) {
    const value = values.get(name).trim();
    if (value) lines.push(label + " · " + value);
  }
  const permissions = values.getAll("permissions");
  lines.push("أوجه الإذن · " + (permissions.length ? permissions.join("، ") : "لم يُحدّد إذن"));
  result.hidden = false;
  draft.value = lines.join("\n");
  draft.focus();
  status.textContent = "أصبح النصّ جاهزًا للنسخ أو الطباعة.";
});
document.getElementById("draft-copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(draft.value);
    status.textContent = "نُسخت المسوّدة إلى جهازك. لم تُرسل إلى الأرشيف.";
  } catch {
    draft.focus();
    draft.select();
    status.textContent = "تعذّر النسخ التلقائي. حدّد النصّ وانسخه من هنا.";
  }
});
document.getElementById("draft-print").addEventListener("click", () => {
  result.dataset.print = draft.value;
  window.print();
});
document.getElementById("draft-save").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([draft.value], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "مسوّدة-مساهمة-أرشيف-حمص.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
form.addEventListener("reset", () => {
  draft.value = "";
  delete result.dataset.print;
  result.hidden = true;
  status.textContent = "مُسحت المسوّدة.";
});
