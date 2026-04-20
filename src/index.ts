import { visit } from "unist-util-visit";
import { toString } from "hast-util-to-string";
import { render } from "schematex";
import type { Root, Element } from "hast";
import type { Plugin } from "unified";

export interface RehypeSchematexOptions {
  /**
   * CSS class name for the wrapper div.
   * @default "schematex-diagram"
   */
  className?: string;

  /**
   * Language identifier(s) to treat as Schematex diagrams.
   * @default ["schematex"]
   */
  languages?: string[];

  /**
   * If true, render errors are shown as visible <pre> blocks instead of throwing.
   * @default true
   */
  showErrors?: boolean;

  /**
   * Extra CSS class added to the wrapper when rendering fails.
   * @default "schematex-error"
   */
  errorClassName?: string;
}

/**
 * rehype plugin that replaces `<code class="language-schematex">` fenced
 * code blocks with rendered SVG diagrams.
 *
 * Usage in markdown:
 *
 * ```schematex
 * genogram
 * [John]m -- [Mary]f
 * ```
 */
const rehypeSchematex: Plugin<[RehypeSchematexOptions?], Root> = (options = {}) => {
  const {
    className = "schematex-diagram",
    languages = ["schematex"],
    showErrors = true,
    errorClassName = "schematex-error",
  } = options;

  const langSet = new Set(languages.map((l) => `language-${l}`));

  return (tree) => {
    visit(tree, "element", (node: Element, index, parent) => {
      if (!parent || index == null) return;
      if (node.tagName !== "code") return;

      const classes: string[] = Array.isArray(node.properties?.className)
        ? (node.properties.className as string[])
        : [];

      const matched = classes.some((c) => langSet.has(c));
      if (!matched) return;

      const source = toString(node);

      let svgHtml: string;
      let isError = false;

      try {
        svgHtml = render(source);
      } catch (err) {
        isError = true;
        const msg = err instanceof Error ? err.message : String(err);
        if (!showErrors) throw err;
        svgHtml = `<pre class="${errorClassName}">${escapeHtml(msg)}</pre>`;
      }

      const wrapperClasses = [className, ...(isError ? [errorClassName] : [])].join(" ");

      const wrapper: Element = {
        type: "element",
        tagName: "div",
        properties: {
          className: wrapperClasses,
          "data-diagram-type": source.trimStart().split(/\s+/)[0] ?? "",
        },
        children: [
          {
            type: "raw" as never,
            value: svgHtml,
          } as never,
        ],
      };

      // Replace the parent <pre><code> with our wrapper
      const grandParent = parent as Element;
      if (grandParent.tagName === "pre" && parent !== tree) {
        // node is <code> inside <pre> — replace the <pre>
        (grandParent as unknown as { children: unknown[] }).children;
        // We need to go up one more level; visitor gives us the direct parent
        // Check if THIS node's parent is <pre>
      }

      // Replace directly: swap <pre> if parent is <pre>, else swap <code>
      if ((parent as Element).tagName === "pre") {
        const pp = (parent as unknown as { parent?: Element }).parent;
        if (pp && Array.isArray(pp.children)) {
          const i = pp.children.indexOf(parent as Element);
          if (i !== -1) {
            pp.children.splice(i, 1, wrapper);
            return;
          }
        }
      }

      // Fallback: replace the <code> node itself
      (parent as Element).children.splice(index, 1, wrapper);
    });
  };
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default rehypeSchematex;
