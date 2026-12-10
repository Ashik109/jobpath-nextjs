type Entry = {
  dropdown: HTMLDivElement;
  signature: string;
  style: string | null;
  tabindex: string | null;
  hidden: string | null;
};

let nextId = 0;

function isDisabled(option: HTMLOptionElement) {
  return option.disabled || option.parentElement?.matches("optgroup:disabled") === true;
}

function signature(select: HTMLSelectElement) {
  return JSON.stringify([
    select.selectedIndex, select.disabled, select.required, select.className,
    select.name, select.getAttribute("aria-label"), select.labels?.[0]?.textContent,
    Array.from(select.options, option => [option.text, option.dataset.display, isDisabled(option)]),
  ]);
}

export function mountNiceSelects() {
  const entries = new Map<HTMLSelectElement, Entry>();
  const listeners = new AbortController();
  const { signal } = listeners;
  let frame = 0;
  let active: Entry | undefined;

  function close() {
    if (!active) return;
    active.dropdown.classList.remove("open");
    active.dropdown.setAttribute("aria-expanded", "false");
    active.dropdown.removeAttribute("aria-activedescendant");
    active.dropdown.querySelector(".focus")?.classList.remove("focus");
    active = undefined;
  }

  function highlight(entry: Entry, option?: HTMLElement) {
    entry.dropdown.querySelector(".focus")?.classList.remove("focus");
    if (!option) {
      entry.dropdown.removeAttribute("aria-activedescendant");
      return;
    }
    option.classList.add("focus");
    entry.dropdown.setAttribute("aria-activedescendant", option.id);
    const list = option.parentElement!;
    const top = option.offsetTop;
    if (top < list.scrollTop) list.scrollTop = top;
    if (top + option.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = top + option.offsetHeight - list.clientHeight;
    }
  }

  function open(entry: Entry) {
    close();
    active = entry;
    entry.dropdown.classList.add("open");
    entry.dropdown.setAttribute("aria-expanded", "true");
    highlight(entry, entry.dropdown.querySelector<HTMLElement>(".selected:not(.disabled)") ??
      entry.dropdown.querySelector<HTMLElement>(".option:not(.disabled)") ?? undefined);
  }

  function schedule() {
    if (!signal.aborted && !frame) frame = requestAnimationFrame(synchronize);
  }

  function choose(select: HTMLSelectElement, option: HTMLElement) {
    if (select.disabled || option.classList.contains("disabled")) return;
    select.selectedIndex = Number(option.dataset.index);
    close();
    select.dispatchEvent(new Event("change", { bubbles: true }));
    schedule();
  }

  function render(select: HTMLSelectElement, entry: Entry) {
    const { dropdown } = entry;
    const current = dropdown.querySelector(".current")!;
    const list = dropdown.querySelector("ul")!;
    const selected = select.selectedOptions[0];
    dropdown.className = `nice-select ${select.className}`.trim();
    dropdown.classList.toggle("disabled", select.disabled);
    dropdown.tabIndex = select.disabled ? -1 : 0;
    dropdown.setAttribute("aria-label", select.getAttribute("aria-label") || select.labels?.[0]?.textContent?.trim() || select.name || "Select an option");
    dropdown.setAttribute("aria-disabled", String(select.disabled));
    dropdown.setAttribute("aria-required", String(select.required));
    if (select.validity.valid) dropdown.removeAttribute("aria-invalid");
    current.textContent = selected?.dataset.display || selected?.text || "";
    list.replaceChildren(...Array.from(select.options, (option, index) => {
      const item = document.createElement("li");
      item.id = `${list.id}-${index}`;
      item.dataset.index = String(index);
      item.className = "option";
      item.classList.toggle("disabled", isDisabled(option));
      item.classList.toggle("selected", option.selected);
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(option.selected));
      item.setAttribute("aria-disabled", String(isDisabled(option)));
      item.textContent = option.text;
      return item;
    }));
    if (active === entry) open(entry);
  }

  function enhance(select: HTMLSelectElement) {
    const dropdown = document.createElement("div");
    const current = document.createElement("span");
    const list = document.createElement("ul");
    current.className = "current";
    list.className = "list";
    list.id = `jobpath-select-${++nextId}`;
    list.setAttribute("role", "listbox");
    dropdown.setAttribute("role", "combobox");
    dropdown.setAttribute("aria-haspopup", "listbox");
    dropdown.setAttribute("aria-expanded", "false");
    dropdown.setAttribute("aria-controls", list.id);
    dropdown.append(current, list);
    const entry = {
      dropdown, signature: "",
      style: select.getAttribute("style"),
      tabindex: select.getAttribute("tabindex"),
      hidden: select.getAttribute("aria-hidden"),
    };
    select.style.display = "none";
    select.tabIndex = -1;
    select.setAttribute("aria-hidden", "true");
    select.after(dropdown);
    dropdown.addEventListener("click", event => {
      // Prevent an enclosing label from forwarding this click to the native select.
      event.preventDefault();
      if (select.disabled) return;
      dropdown.focus();
      const option = (event.target as Element).closest<HTMLElement>(".option");
      if (option && active === entry) choose(select, option);
      else if (active === entry) close();
      else open(entry);
    });
    dropdown.addEventListener("keydown", event => {
      if (select.disabled) return;
      switch (event.key) {
        case "ArrowDown":
        case "ArrowUp":
        case "Home":
        case "End": {
          event.preventDefault();
          if (active !== entry) {
            open(entry);
            if (event.key === "ArrowDown" || event.key === "ArrowUp") return;
          }
          const options = Array.from(list.querySelectorAll<HTMLElement>(".option:not(.disabled)"));
          const focused = options.findIndex(option => option.classList.contains("focus"));
          const index = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 :
            Math.max(0, Math.min(options.length - 1, focused + (event.key === "ArrowDown" ? 1 : -1)));
          highlight(entry, options[index]);
          break;
        }
        case "Enter":
        case " ": {
          event.preventDefault();
          if (active !== entry) open(entry);
          else {
            const option = list.querySelector<HTMLElement>(".focus");
            if (option) choose(select, option);
          }
          break;
        }
        case "Escape":
          if (active === entry) {
            event.preventDefault();
            event.stopPropagation();
            close();
          }
          break;
        case "Tab":
          close();
          break;
      }
    });
    entries.set(select, entry);
    return entry;
  }

  function remove(select: HTMLSelectElement, entry: Entry) {
    if (active === entry) close();
    entry.dropdown.remove();
    for (const [name, value] of [["style", entry.style], ["tabindex", entry.tabindex], ["aria-hidden", entry.hidden]] as const) {
      if (value === null) select.removeAttribute(name);
      else select.setAttribute(name, value);
    }
    entries.delete(select);
  }

  function synchronize() {
    frame = 0;
    for (const [select, entry] of entries) {
      if (!select.isConnected || select.nextElementSibling !== entry.dropdown) remove(select, entry);
    }
    document.querySelectorAll<HTMLSelectElement>("select:not([multiple])").forEach(select => {
      if (select.size > 1) return;
      const entry = entries.get(select) ?? enhance(select);
      const state = signature(select);
      if (state !== entry.signature) {
        entry.signature = state;
        render(select, entry);
      }
    });
    document.body.dataset.niceSelectReady = "true";
  }

  document.addEventListener("click", event => {
    if (active && !active.dropdown.contains(event.target as Node)) close();
  }, { signal });
  document.addEventListener("focusin", event => {
    if (active && !active.dropdown.contains(event.target as Node)) close();
  }, { signal });
  document.addEventListener("change", schedule, { signal });
  document.addEventListener("reset", schedule, { signal, capture: true });
  document.addEventListener("invalid", event => {
    if (!(event.target instanceof HTMLSelectElement)) return;
    const entry = entries.get(event.target);
    if (!entry) return;
    event.preventDefault();
    entry.dropdown.setAttribute("aria-invalid", "true");
    const firstInvalid = event.target.form?.querySelector(":invalid");
    if (!firstInvalid || firstInvalid === event.target) entry.dropdown.focus();
  }, { signal, capture: true });

  const observer = new MutationObserver(schedule);
  observer.observe(document.body, {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ["selected", "disabled", "value", "label", "required", "aria-label", "data-display", "size", "multiple"],
  });
  synchronize();

  return () => {
    listeners.abort();
    cancelAnimationFrame(frame);
    observer.disconnect();
    entries.forEach((entry, select) => remove(select, entry));
    delete document.body.dataset.niceSelectReady;
  };
}
