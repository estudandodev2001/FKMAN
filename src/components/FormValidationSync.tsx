"use client";

import { useEffect } from "react";

/**
 * Sincroniza estados visuais :user-invalid com aria-invalid, aria-describedby
 * e uma única região polite para anúncios acessíveis após interação.
 */
export function FormValidationSync() {
  useEffect(() => {
    const announcer = document.createElement("div");
    announcer.setAttribute("aria-live", "polite");
    announcer.className = "visually-hidden";
    document.body.append(announcer);

    let announceTimer: ReturnType<typeof setTimeout> | undefined;
    let announcedField: Element | null = null;
    const flagged = new WeakSet<Element>();
    const announced = new WeakSet<Element>();
    const dirtyState = new WeakMap<Element, { hasInteracted: boolean; hasBlurred: boolean }>();
    const supportsUserInvalid =
      typeof CSS !== "undefined" && typeof CSS.supports === "function"
        ? CSS.supports("selector(:user-invalid)")
        : false;

    const linkError = (el: HTMLElement, shown: boolean) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
      else el.removeAttribute("aria-describedby");
    };

    const spokenText = (node: Element) => {
      const copy = node.cloneNode(true) as Element;
      copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
      copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
        n.replaceWith(`${n.getAttribute("aria-label")}: `);
      });
      return (copy.textContent || "").replace(/\s+/g, " ").trim();
    };

    const announceError = (el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const error = document.getElementById(errorId);
      if (!error) return;
      const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : "";
      if (announceTimer) clearTimeout(announceTimer);
      announcer.textContent = "";
      announcedField = el;
      announceTimer = setTimeout(() => {
        announcer.textContent = label + spokenText(error);
      }, 500);
    };

    const syncAria = (target: EventTarget | null, announce = false) => {
      if (!(target instanceof HTMLElement)) return;
      if (!target.matches("input, select, textarea")) return;
      const field = target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

      let invalid = false;
      if (supportsUserInvalid) {
        invalid = field.matches(":user-invalid");
      } else {
        const state = dirtyState.get(field);
        invalid = Boolean(state?.hasInteracted && state?.hasBlurred && !field.validity.valid);
        field.classList.toggle("user-invalid-fallback", invalid);
      }

      if (invalid) {
        if (announce && !announced.has(field)) {
          announceError(field);
          announced.add(field);
        }
        field.setAttribute("aria-invalid", "true");
        linkError(field, true);
        flagged.add(field);
      } else if (flagged.has(field) || field.getAttribute("aria-invalid") !== "true") {
        field.setAttribute("aria-invalid", "false");
        linkError(field, false);
        flagged.delete(field);
        announced.delete(field);
        if (announcedField === field) {
          if (announceTimer) clearTimeout(announceTimer);
          announcer.textContent = "";
        }
      }
    };

    document.querySelectorAll("input, select, textarea").forEach((el) => syncAria(el));

    const onBlur = (e: Event) => {
      if (!supportsUserInvalid && e.target instanceof Element) {
        const prev = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
        dirtyState.set(e.target, { ...prev, hasBlurred: true });
      }
      syncAria(e.target, true);
    };
    const onInput = (e: Event) => {
      if (!supportsUserInvalid && e.target instanceof Element) {
        const prev = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
        dirtyState.set(e.target, { ...prev, hasInteracted: true });
      }
      if (e.target instanceof Element && e.target.hasAttribute("aria-invalid")) {
        syncAria(e.target);
      }
    };
    const onChange = (e: Event) => {
      if (!supportsUserInvalid && e.target instanceof Element) {
        const prev = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
        dirtyState.set(e.target, { ...prev, hasInteracted: true, hasBlurred: true });
      }
      syncAria(e.target, true);
    };
    const onInvalid = (e: Event) => {
      if (e.target instanceof Element) {
        if (!supportsUserInvalid) {
          dirtyState.set(e.target, { hasInteracted: true, hasBlurred: true });
        }
        announced.add(e.target);
      }
      syncAria(e.target);
    };
    const onReset = (e: Event) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;
      setTimeout(() => {
        Array.from(form.elements).forEach((el) => {
          dirtyState.delete(el);
          el.classList.remove("user-invalid-fallback");
          syncAria(el);
        });
      });
    };

    document.addEventListener("blur", onBlur, true);
    document.addEventListener("input", onInput);
    document.addEventListener("change", onChange, true);
    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("reset", onReset, true);

    return () => {
      if (announceTimer) clearTimeout(announceTimer);
      document.removeEventListener("blur", onBlur, true);
      document.removeEventListener("input", onInput);
      document.removeEventListener("change", onChange, true);
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("reset", onReset, true);
      announcer.remove();
    };
  }, []);

  return null;
}
