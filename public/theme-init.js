// Loaded async from <head> via <script async src="/theme-init.js" /> in
// src/app/layout.tsx. Sets the initial color-scheme class on <html> to match
// the OS preference and avoid a flash of the wrong theme. React 19 only
// hoists/skips the "script tag" warning for async + src scripts, which is why
// this lives in an external file rather than inline.
try {
  var dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  var el = document.documentElement;
  el.classList.toggle("dark", dark);
  el.classList.toggle("light", !dark);
} catch {
  document.documentElement.classList.add("dark");
}
