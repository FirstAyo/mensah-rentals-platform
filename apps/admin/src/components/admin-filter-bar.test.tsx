import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { AdminFilterBar, AdminSearchField } from './admin-filter-bar';

describe('admin filters', () => {
  it('labels the search field and exposes an accessible clear button', () => {
    const html = renderToStaticMarkup(
      <AdminSearchField
        id="product-search"
        label="Search products"
        onChange={() => {}}
        value="chair"
      />,
    );
    expect(html).toContain('for="product-search"');
    expect(html).toContain('id="product-search"');
    expect(html).toContain('type="search"');
    expect(html).toContain('aria-label="Clear search products"');
  });

  it('keeps reset separate from submitting an apply-based filter form', () => {
    const html = renderToStaticMarkup(
      <AdminFilterBar
        label="Enquiry filters"
        onSubmit={() => {}}
        onReset={() => {}}
      >
        <button type="submit">Apply filters</button>
      </AdminFilterBar>,
    );
    expect(html).toContain('<form aria-label="Enquiry filters"');
    expect(html).toMatch(
      /<button type="button"[^>]*>.*Reset filters<\/button>/,
    );
    expect(html).toContain('<button type="submit">Apply filters</button>');
  });
});
