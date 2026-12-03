auth.requireAdmin();

const examId = new URLSearchParams(location.search).get("examId");

document.addEventListener("DOMContentLoaded", () => {
  renderAdminLayout("exams", "Questions");
  if (!examId) {
    notify.error("Select an exam before managing its questions.");
    utils.$("#question-form").querySelectorAll("input, textarea, select, button").forEach((element) => {
      element.disabled = true;
    });
    return;
  }
  utils.$("#question-form").addEventListener("submit", handleSubmit);
  loadQuestions();
});

async function loadQuestions() {
  const body = utils.$("#questions-table-body");
  try {
    const res = await api.get(`/questions/exam/${encodeURIComponent(examId)}`, { authAs: "admin" });
    const questions = res?.data || [];
    utils.$("#questions-count").textContent = `${questions.length} question${questions.length === 1 ? "" : "s"}`;
    if (!questions.length) {
      body.innerHTML = `<tr><td colspan="5" class="text-muted">No questions have been added yet.</td></tr>`;
      return;
    }

    body.innerHTML = questions.map((question) => {
      const correct = question.options?.find((option) => option.isCorrect);
      const correctLetter = correct ? String.fromCharCode(64 + correct.order) : "—";
      return `
        <tr data-id="${utils.escapeHtml(question.id)}">
          <td>${question.order}</td>
          <td>${utils.escapeHtml(question.questionText)}</td>
          <td>${utils.escapeHtml(correctLetter)}</td>
          <td>${question.marks}</td>
          <td><button class="btn btn--danger btn--sm" type="button" data-action="delete">Delete</button></td>
        </tr>`;
    }).join("");

    utils.$all('[data-action="delete"]', body).forEach((button) => {
      button.addEventListener("click", () => deleteQuestion(button));
    });
  } catch (err) {
    body.innerHTML = `<tr><td colspan="5" class="text-muted">${utils.escapeHtml(utils.safeErrorMessage(err))}</td></tr>`;
  }
}

async function handleSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;

  const data = Object.fromEntries(new FormData(form).entries());
  const payload = {
    questionText: data.questionText.trim(),
    marks: Number(data.marks),
    options: ["A", "B", "C", "D"].map((letter) => ({
      text: data[`option${letter}`].trim(),
      isCorrect: data.correctAnswer === letter,
    })),
  };
  const submitButton = utils.$("#question-submit");
  utils.setButtonLoading(submitButton, true, "Adding…");
  try {
    await api.post(`/questions/exam/${encodeURIComponent(examId)}`, payload, { authAs: "admin" });
    notify.success("Question added.");
    form.reset();
    utils.$("#marks").value = "2";
    await loadQuestions();
  } catch (err) {
    notify.error(utils.safeErrorMessage(err));
  } finally {
    utils.setButtonLoading(submitButton, false);
  }
}

async function deleteQuestion(button) {
  const row = button.closest("tr");
  const ok = await confirmDialog({
    title: "Delete this question?",
    body: "This question and its options will be permanently removed.",
    confirmText: "Delete",
    danger: true,
  });
  if (!ok) return;

  utils.setButtonLoading(button, true, "Deleting…");
  try {
    await api.delete(`/questions/${encodeURIComponent(row.dataset.id)}`, { authAs: "admin" });
    notify.success("Question deleted.");
    await loadQuestions();
  } catch (err) {
    notify.error(utils.safeErrorMessage(err));
    utils.setButtonLoading(button, false);
  }
}
