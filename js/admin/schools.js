auth.requireAdmin();

let allSchools = [];

document.addEventListener("DOMContentLoaded", () => {
  renderAdminLayout("schools", "Schools");
  utils.$("#school-form").addEventListener("submit", handleCreate);
  loadSchools();
});

async function loadSchools() {
  const region = utils.$("#schools-region");
  try {
    const res = await api.get("/admin/schools", { authAs: "admin" });
    allSchools = res?.data || [];
    renderSchools();
  } catch (err) {
    region.innerHTML = `
      <div class="card state-block state-block--error">
        <h3>Couldn't load schools</h3>
        <p>${utils.escapeHtml(utils.safeErrorMessage(err))}</p>
        <button class="btn btn--secondary" onclick="location.reload()">Retry</button>
      </div>`;
  }
}

function renderSchools() {
  const region = utils.$("#schools-region");
  if (!allSchools.length) {
    region.innerHTML = `<div class="card state-block"><h3>No schools yet</h3><p>Add a school above to make it available during student registration.</p></div>`;
    return;
  }

  region.innerHTML = `
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>School</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          ${allSchools.map((school) => `
            <tr data-id="${utils.escapeHtml(school.id)}">
              <td>${utils.escapeHtml(school.name)}</td>
              <td><span class="badge ${school.isActive ? "badge--success" : "badge--neutral"}">${school.isActive ? "Active" : "Inactive"}</span></td>
              <td>
                <button class="btn btn--secondary btn--sm" data-action="toggle" data-active="${school.isActive}">
                  ${school.isActive ? "Deactivate" : "Activate"}
                </button>
              </td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;

  utils.$all('[data-action="toggle"]', region).forEach((button) => {
    button.addEventListener("click", () => toggleSchool(button));
  });
}

async function handleCreate(event) {
  event.preventDefault();
  const form = event.target;
  const name = new FormData(form).get("name").trim();
  const submitButton = utils.$("#school-submit");
  if (!name) {
    notify.error("Enter a school name.");
    return;
  }

  utils.setButtonLoading(submitButton, true, "Adding...");
  try {
    await api.post("/admin/schools", { name }, { authAs: "admin" });
    notify.success("School added.");
    form.reset();
    await loadSchools();
  } catch (err) {
    notify.error(utils.safeErrorMessage(err));
  } finally {
    utils.setButtonLoading(submitButton, false);
  }
}

async function toggleSchool(button) {
  const row = button.closest("tr");
  const isActive = button.dataset.active === "true";
  utils.setButtonLoading(button, true);
  try {
    await api.patch(
      `/admin/schools/${encodeURIComponent(row.dataset.id)}/${isActive ? "deactivate" : "activate"}`,
      {},
      { authAs: "admin" }
    );
    notify.success(`School ${isActive ? "deactivated" : "activated"}.`);
    await loadSchools();
  } catch (err) {
    notify.error(utils.safeErrorMessage(err));
    utils.setButtonLoading(button, false);
  }
}
