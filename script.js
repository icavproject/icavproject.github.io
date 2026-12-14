// Mobile navigation toggle
const menuToggle = document.querySelector(".menu-toggle");
const mainNav = document.querySelector(".main-nav");

if (menuToggle && mainNav) {
  menuToggle.addEventListener("click", () => {
    const isOpen = mainNav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  });

  mainNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      mainNav.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Open navigation");
    });
  });
}

// Dynamic copyright year
const yearEl = document.getElementById("year");
if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}

// Previous aircraft modal
const modal = document.getElementById("plane-modal");
const modalTitle = document.getElementById("modal-title");
const modalSubtitle = document.getElementById("modal-subtitle");
const modalImage = document.getElementById("modal-image");
const modalDescription = document.getElementById("modal-description");
const modalClose = document.getElementById("modal-close");

if (modal && modalTitle && modalSubtitle && modalImage && modalDescription && modalClose) {
  const closePlaneModal = () => {
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  };

  document.querySelectorAll(".plane-card").forEach((card) => {
    card.addEventListener("click", () => {
      modalTitle.textContent = card.dataset.title || "";
      modalSubtitle.textContent = card.dataset.subtitle || "";
      modalImage.src = card.dataset.image || "";
      modalImage.alt = card.dataset.title || "";
      modalDescription.textContent = card.dataset.description || "";

      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
    });
  });

  modalClose.addEventListener("click", closePlaneModal);

  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      closePlaneModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modal.classList.contains("is-open")) {
      closePlaneModal();
    }
  });
}