(() => {
    const header = document.querySelector(".header--sticky");
    const scrollButton = document.querySelector(".scroll-top-btn");
    const reviews = document.querySelector(".button-area-box-shadow");
    const reviewToggle = reviews?.querySelector(".rts-btn");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function scrollBehavior() {
        return reduceMotion.matches ? "instant" : "smooth";
    }

    function updateScrollControls() {
        const scrolled = window.scrollY > 150;
        header?.classList.toggle("sticky", scrolled);
        if (scrollButton) scrollButton.style.display = scrolled ? "block" : "";
    }

    window.addEventListener("scroll", updateScrollControls, { passive: true });
    updateScrollControls();
    scrollButton?.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: scrollBehavior() });
    });

    reviewToggle?.addEventListener("click", event => {
        event.preventDefault();
        const collapsed = reviews.classList.toggle("overlay-bottom-section");
        reviewToggle.textContent = collapsed ? "View All Reviews" : "View Less Reviews";
        reviewToggle.style.margin = collapsed ? "" : "0 auto";
        reviewToggle.setAttribute("aria-expanded", String(!collapsed));
    });

    document.querySelectorAll('a[href^="#"]').forEach(link => {
        link.addEventListener("click", event => {
            const hash = link.getAttribute("href");
            const target = document.getElementById(hash.slice(1));
            if (!target && hash !== "#") return;
            event.preventDefault();
            const behavior = scrollBehavior();
            if (target) target.scrollIntoView({ behavior, block: "start" });
            else window.scrollTo({ top: 0, behavior });
        });
    });

    new window.WOW().init();
})();
