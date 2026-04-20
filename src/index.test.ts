import { unified } from "unified";
import rehypeParse from "rehype-parse";
import rehypeStringify from "rehype-stringify";
import { describe, it, expect } from "vitest";
import rehypeSchematex from "./index.js";

async function process(html: string) {
  const result = await unified()
    .use(rehypeParse, { fragment: true })
    .use(rehypeSchematex)
    .use(rehypeStringify, { allowDangerousHtml: true })
    .process(html);
  return String(result);
}

describe("rehype-schematex", () => {
  it("replaces schematex code blocks with SVG", async () => {
    const html = `<pre><code class="language-schematex">genogram
  alice [female]</code></pre>`;
    const out = await process(html);
    expect(out).toContain("schematex-diagram");
    expect(out).toContain("<svg");
  });

  it("leaves non-schematex code blocks untouched", async () => {
    const html = `<pre><code class="language-js">console.log('hi')</code></pre>`;
    const out = await process(html);
    expect(out).toContain("language-js");
    expect(out).not.toContain("schematex-diagram");
  });

  it("shows error for invalid DSL when showErrors=true", async () => {
    const html = `<pre><code class="language-schematex">INVALID_DIAGRAM_TYPE xyz</code></pre>`;
    const result = await unified()
      .use(rehypeParse, { fragment: true })
      .use(rehypeSchematex, { showErrors: true })
      .use(rehypeStringify, { allowDangerousHtml: true })
      .process(html);
    const out = String(result);
    expect(out).toContain("schematex-error");
  });

  it("respects custom language option", async () => {
    const html = `<pre><code class="language-diagram">genogram
  alice [female]</code></pre>`;
    const result = await unified()
      .use(rehypeParse, { fragment: true })
      .use(rehypeSchematex, { languages: ["diagram"] })
      .use(rehypeStringify, { allowDangerousHtml: true })
      .process(html);
    const out = String(result);
    expect(out).toContain("schematex-diagram");
    expect(out).toContain("<svg");
  });

  it("respects custom className option", async () => {
    const html = `<pre><code class="language-schematex">genogram
[Alice]f</code></pre>`;
    const result = await unified()
      .use(rehypeParse, { fragment: true })
      .use(rehypeSchematex, { className: "my-diagram" })
      .use(rehypeStringify, { allowDangerousHtml: true })
      .process(html);
    const out = String(result);
    expect(out).toContain("my-diagram");
  });
});
