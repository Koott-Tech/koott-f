'use client';

import { RiBarChartBoxLine, RiFocus3Line, RiNodeTree, RiShareLine } from '@remixicon/react';
import { ROBOTS } from './builderForm';
import { Choice, LongText, Note, SectionHeading, TextInput, Toggle } from './fields';

/**
 * The SEO Settings editor (story 16.3c): Basic SEO, Social Media Preview
 * (Open Graph), Advanced SEO, Structured Data (Schema.org), and, for Better
 * Parenting, Blog Teaser. The same fields, order and words as each old
 * builder; `words` holds what differs between them (placeholders, the robots
 * choices' words, input types, the social description's height, the blog
 * teaser). The old group emojis are Remix icons.
 */

function Group({ icon: Icon, title, last = false, children }) {
  return (
    <section className={last ? 'flex flex-col gap-3' : 'flex flex-col gap-3 border-b border-separator-border pb-4'}>
      <h4 className="flex items-center gap-1.5 text-body-semibold text-text-primary">
        <Icon aria-hidden className="size-4 shrink-0 text-foreground-icon-secondary" />
        {title}
      </h4>
      {children}
    </section>
  );
}

export default function SeoSection({ form, change, words }) {
  const blog = words.blogTeaser;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <SectionHeading title="SEO Settings" />
        <Note>Optimize your page for search engines and social media sharing</Note>
      </div>

      <Group icon={RiBarChartBoxLine} title="Basic SEO">
        <TextInput
          label="Page Title (Meta Title)"
          value={form.seo_title}
          onChange={(v) => change('seo_title', v)}
          placeholder={words.seoTitle}
          maxLength={60}
          help={`${form.seo_title?.length || 0}/60 characters (optimal: 50-60)`}
        />
        <LongText
          label="Meta Description"
          value={form.seo_description || ''}
          onChange={(v) => change('seo_description', v)}
          placeholder="Brief description that appears in search results..."
          maxLength={160}
          rows={3}
          help={`${form.seo_description?.length || 0}/160 characters (optimal: 150-160)`}
        />
        <TextInput
          label="Focus Keywords (comma-separated)"
          value={form.seo_keywords || ''}
          onChange={(v) => change('seo_keywords', v)}
          placeholder={words.keywords}
          help="Main keywords for this page (3-5 recommended)"
        />
      </Group>

      <Group icon={RiShareLine} title="Social Media Preview (Open Graph)">
        <TextInput
          label="Social Media Title"
          value={form.og_title || ''}
          onChange={(v) => change('og_title', v)}
          placeholder="Leave empty to use SEO Title"
          help="Title when shared on Facebook, LinkedIn, etc."
        />
        <LongText
          label="Social Media Description"
          value={form.og_description || ''}
          onChange={(v) => change('og_description', v)}
          placeholder="Leave empty to use Meta Description"
          rows={words.ogDescriptionRows}
        />
        <TextInput
          label="Social Media Image URL"
          type={words.urlType}
          value={form.og_image || ''}
          onChange={(v) => change('og_image', v)}
          placeholder="https://example.com/image.jpg (1200x630px recommended)"
          help="Image shown when shared on social media (1200x630px optimal)"
        />
      </Group>

      <Group icon={RiFocus3Line} title="Advanced SEO">
        <TextInput
          label="Canonical URL (optional)"
          type={words.urlType}
          value={form.canonical_url || ''}
          onChange={(v) => change('canonical_url', v)}
          placeholder="Leave empty for default"
          help="Prevent duplicate content issues"
        />
        <Choice
          label="Robots Meta Tag"
          value={form.robots || 'index,follow'}
          options={ROBOTS.map((value, i) => ({ value, label: words.robots[i] }))}
          onChange={(v) => change('robots', v)}
          help="Control how search engines crawl this page"
        />
      </Group>

      <Group icon={RiNodeTree} title="Structured Data (Schema.org)" last={!blog}>
        <Toggle
          label="Enable Medical Service Schema"
          checked={form.schema_enabled !== false}
          onChange={(on) => change('schema_enabled', on)}
          help="Helps Google understand this is a mental health service"
        />
        <TextInput
          label="Service Type"
          value={form.schema_service_type || ''}
          onChange={(v) => change('schema_service_type', v)}
          placeholder={words.serviceType}
          help="Specific service type for schema markup"
        />
      </Group>

      {blog ? (
        <section className="flex flex-col gap-3">
          <h4 className="text-body-semibold text-text-primary">Blog Teaser</h4>
          <Toggle label="Show Blog Teaser" checked={!!form.blog_teaser_enabled} onChange={(on) => change('blog_teaser_enabled', on)} />
          <TextInput
            label="Filter by Tag (optional)"
            value={form.blog_teaser_tag || ''}
            onChange={(v) => change('blog_teaser_tag', v)}
            placeholder={blog.tagPlaceholder}
          />
        </section>
      ) : null}
    </div>
  );
}
