auth.requireAdmin();

const examId = new URLSearchParams(location.search).get("id");

document.addEventListener("DOMContentLoaded", () => {
  renderAdminLayout("exams", examId ? "Edit exam" : "Create exam");
  initializeForm();
});

async function initializeForm() {
  const submitButton = utils.$("#exam-submit");
  try {
    await loadCourseOptions();
    if (examId) await loadExistingExam();
    utils.$("#exam-form").addEventListener("submit", handleSubmit);
    submitButton.disabled = false;
  } catch (err) {
    notify.error(err?.name === "ApiError" ? utils.safeErrorMessage(err) : err.message);
  }
}

async function loadCourseOptions() {
  const select = utils.$("#courseId");
  const res = await api.get("/courses", { authAs: "admin" });
  const courses = res?.data || res?.courses || [];
  select.innerHTML =
    `<option value="">Select a course</option>` +
    courses
      .map((course) => `<option value="${utils.escapeHtml(course.id)}">${utils.escapeHtml(course.name || course.title)}</option>`)
      .join("");

  if (!courses.length) throw new Error("Create a course before creating an exam.");
}

async function loadExistingExam() {
  const res = await api.get(`/exams/${encodeURIComponent(examId)}`, { authAs: "admin" });
  const exam = res?.data || res;
  utils.$("#title").value = exam.title || "";
  utils.$("#courseId").value = exam.courseId || "";
  utils.$("#description").value = exam.description || "";
  utils.$("#instructions").value = exam.instructions || "";
  utils.$("#duration").value = exam.duration ?? "";
  utils.$("#totalMarks").value = exam.totalMarks ?? "";
  utils.$("#passMark").value = exam.passMark ?? "";
  utils.$("#startDate").value = toLocalDateTime(exam.startTime);
  utils.$("#endDate").value = toLocalDateTime(exam.endTime);
}

function toLocalDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function fromLocalDateTime(value) {
  return value ? new Date(value).toISOString() : null;
}

async function handleSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;

  const data = Object.fromEntries(new FormData(form).entries());
  const startTime = fromLocalDateTime(data.startDate);
  const endTime = fromLocalDateTime(data.endDate);
  if (startTime && endTime && new Date(startTime) >= new Date(endTime)) {
    notify.error("End date must be after start date.");
    return;
  }

  const totalMarks = Number(data.totalMarks);
  const passMark = Number(data.passMark);
  if (passMark > totalMarks) {
    notify.error("Pass mark cannot be greater than total marks.");
    return;
  }

  const submitButton = utils.$("#exam-submit");
  const payload = {
    title: data.title.trim(),
    courseId: data.courseId,
    description: data.description.trim() || null,
    instructions: data.instructions.trim() || null,
    duration: Number(data.duration),
    totalMarks,
    passMark,
    startTime,
    endTime,
  };

  utils.setButtonLoading(submitButton, true, "Saving…");
  try {
    if (examId) {
      await api.patch(`/exams/${encodeURIComponent(examId)}`, payload, { authAs: "admin" });
      notify.success("Exam updated.");
    } else {
      await api.post("/exams", payload, { authAs: "admin" });
      notify.success("Exam created.");
    }
    window.location.href = "exams.html";
  } catch (err) {
    notify.error(utils.safeErrorMessage(err));
    utils.setButtonLoading(submitButton, false);
  }
}
