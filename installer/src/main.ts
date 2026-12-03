import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";

type Step = "welcome" | "terms" | "options" | "installing" | "done" | "uninstall" | "uninstalled";
const order: Step[] = ["welcome", "terms", "options", "installing", "done", "uninstall", "uninstalled"];
let current: Step = "welcome";
let installedDir = "";
let isUninstallMode = false;

const agreeCheck = document.getElementById("agree-check") as HTMLInputElement;
const shortcutCheck = document.getElementById("shortcut-check") as HTMLInputElement;
const launchCheck = document.getElementById("launch-check") as HTMLInputElement;
const installPathInput = document.getElementById("install-path-input") as HTMLInputElement;
const pathWarning = document.getElementById("path-warning") as HTMLParagraphElement;
const progressFill = document.getElementById("progress-fill") as HTMLDivElement;
const installStatus = document.getElementById("install-status") as HTMLParagraphElement;
const backBtn = document.getElementById("back-btn") as HTMLButtonElement;
const cancelBtn = document.getElementById("cancel-btn") as HTMLButtonElement;
const nextBtn = document.getElementById("next-btn") as HTMLButtonElement;
const toastEl = document.getElementById("toast") as HTMLDivElement;

function showToast(msg: string): void {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  window.setTimeout(() => toastEl.classList.add("hidden"), 3500);
}

function validatePath(): boolean {
  const val = installPathInput.value.trim();
  if (!val) {
    pathWarning.textContent = "Install location cannot be empty.";
    pathWarning.classList.remove("hidden");
    return false;
  }
  pathWarning.classList.add("hidden");
  return true;
}

function showStep(step: Step): void {
  current = step;
  order.forEach((s) => {
    document.getElementById(`step-${s}`)?.classList.toggle("hidden", s !== step);
  });
  document.querySelectorAll<HTMLLIElement>(".step-item").forEach((el) => {
    el.classList.toggle("active", el.dataset.step === step);
  });

  backBtn.classList.toggle(
    "hidden",
    step === "welcome" || step === "installing" || step === "done" || step === "uninstall" || step === "uninstalled"
  );
  cancelBtn.classList.toggle("hidden", step === "installing" || step === "done" || step === "uninstalled");

  if (step === "terms") {
    nextBtn.disabled = !agreeCheck.checked;
  } else if (step === "options") {
    nextBtn.disabled = !validatePath();
  } else if (step === "installing") {
    nextBtn.disabled = true;
  } else {
    nextBtn.disabled = false;
  }

  if (step === "welcome" || step === "terms") nextBtn.textContent = "Next";
  else if (step === "options") nextBtn.textContent = "Install";
  else if (step === "installing") nextBtn.textContent = isUninstallMode ? "Uninstalling..." : "Installing...";
  else if (step === "uninstall") nextBtn.textContent = "Uninstall";
  else nextBtn.textContent = "Finish";
}

async function runInstall(): Promise<void> {
  installedDir = installPathInput.value.trim();
  showStep("installing");
  try {
    await invoke("start_install", {
      installDir: installedDir,
      createShortcut: shortcutCheck.checked,
    });
  } catch (err) {
    const msg = typeof err === "string" ? err : "Installation failed.";
    showToast(msg);
    showStep("options");
  }
}

agreeCheck.addEventListener("change", () => {
  if (current === "terms") nextBtn.disabled = !agreeCheck.checked;
});

installPathInput.addEventListener("input", () => {
  if (current === "options") nextBtn.disabled = !validatePath();
});

backBtn.addEventListener("click", () => {
  const idx = order.indexOf(current);
  if (idx > 0) showStep(order[idx - 1]);
});

nextBtn.addEventListener("click", async () => {
  if (current === "welcome") showStep("terms");
  else if (current === "terms" && agreeCheck.checked) showStep("options");
  else if (current === "options" && validatePath()) await runInstall();
  else if (current === "uninstall") {
    const removeSettings = (document.getElementById("remove-settings-check") as HTMLInputElement).checked;
    const removeFfmpeg = (document.getElementById("remove-ffmpeg-check") as HTMLInputElement).checked;
    showStep("installing");
    await invoke("start_uninstall", { removeSettings, removeFfmpeg }).catch(() => undefined);
  } else if (current === "done") {
    if (launchCheck.checked) {
      await invoke("launch_app", { installDir: installedDir }).catch(() => undefined);
    }
    try {
      await getCurrentWindow().close();
    } catch {
      window.close();
    }
  } else if (current === "uninstalled") {
    try {
      await getCurrentWindow().close();
    } catch {
      window.close();
    }
  }
});

const closeApp = async () => {
  try {
    await getCurrentWindow().close();
  } catch {
    window.close();
  }
};

cancelBtn.addEventListener("click", closeApp);
document.getElementById("win-close")?.addEventListener("click", closeApp);
document.getElementById("win-min")?.addEventListener("click", async () => {
  try {
    await getCurrentWindow().minimize();
  } catch {
    // Ignore
  }
});

document.getElementById("switch-uninstall-btn")?.addEventListener("click", () => {
  isUninstallMode = true;
  showStep("uninstall");
});

async function bootstrap(): Promise<void> {
  try {
    const ver = await getVersion();
    const metaEl = document.getElementById("rail-meta");
    if (metaEl) metaEl.textContent = `v${ver} • Windows x64`;
  } catch {
    // Ignore
  }

  try {
    isUninstallMode = await invoke<boolean>("is_uninstall_mode");
    if (isUninstallMode) {
      showStep("uninstall");
    }
    const defDir = await invoke<string>("get_default_install_dir");
    installPathInput.value = defDir;

    if (!isUninstallMode) {
      const exists = await invoke<boolean>("check_existing_install", { installDir: defDir });
      if (exists) {
        document.getElementById("existing-notice")?.classList.remove("hidden");
      }
    }
  } catch {
    // Ignore
  }

  await listen<{ percent: number; status: string }>("install-progress", (ev) => {
    progressFill.style.width = `${ev.payload.percent}%`;
    installStatus.textContent = ev.payload.status;
    if (ev.payload.percent >= 100) {
      showStep(isUninstallMode ? "uninstalled" : "done");
    }
  });
}

bootstrap();
