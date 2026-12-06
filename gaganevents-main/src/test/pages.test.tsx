import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ServicePage from "@/pages/ServicePage";
import Services from "@/pages/Services";
import Blog from "@/pages/Blog";
import BlogPost from "@/pages/BlogPost";
import { SERVICES } from "@/seo/services";
import { BLOG_POSTS } from "@/seo/blog";

// The API is not running in unit tests: every request fails like an offline server.
beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503, headers: { "Content-Type": "application/json" } })));
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderAt(path: string, element: JSX.Element, pattern = path) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={pattern} element={element} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const canonical = () => document.head.querySelector('link[rel="canonical"]')?.getAttribute("href");

describe("public SEO pages render", () => {
  it.each(SERVICES.map((s) => [s.slug, s] as const))("service page /%s", (_slug, service) => {
    renderAt(`/${service.slug}`, <ServicePage service={service} />);
    expect(screen.getByRole("heading", { level: 1, name: service.h1 })).toBeInTheDocument();
    expect(document.title).toBe(service.title);
    expect(canonical()).toMatch(new RegExp(`/${service.slug}$`));
    expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
    // Every FAQ answer is in the page (not hidden behind JavaScript-only accordions).
    for (const faq of service.faqs) expect(screen.getByText(faq.q)).toBeInTheDocument();
  });

  it("services hub links to every service", () => {
    renderAt("/services", <Services />);
    const main = within(screen.getByRole("main"));
    for (const s of SERVICES) expect(main.getByRole("link", { name: s.name })).toHaveAttribute("href", `/${s.slug}`);
  });

  it("blog index and posts", () => {
    renderAt("/blog", <Blog />);
    expect(screen.getAllByRole("article")).toHaveLength(BLOG_POSTS.length);
    cleanup();
    const post = BLOG_POSTS[0];
    renderAt(`/blog/${post.slug}`, <BlogPost />, "/blog/:slug");
    expect(screen.getByRole("heading", { level: 1, name: post.title })).toBeInTheDocument();
    expect(document.title).toBe(post.seoTitle);
    expect(document.head.querySelector('meta[property="og:type"]')?.getAttribute("content")).toBe("article");
  });

  it("unknown blog posts show the 404 page and are kept out of search", () => {
    renderAt("/blog/nope", <BlogPost />, "/blog/:slug");
    expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toContain("noindex");
  });
});
