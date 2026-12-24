import { DOCUMENT, inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { type ActivatedRouteSnapshot, type RouterStateSnapshot, TitleStrategy } from '@angular/router';

export const SITE = 'Selvage';
const DEFAULT = 'Linen, cotton, wool and silk by the metre, always cut in one piece from one roll. Work out how much you need and order five free samples.';
const ABOUT = { '@type': 'Store', name: SITE, description: DEFAULT };

/** Search results cut longer descriptions, so they end at a whole word here. */
const MAX = 160;
const short = (s: string) => (s.length <= MAX ? s : `${s.slice(0, s.lastIndexOf(' ', MAX - 1)).replace(/[,.;:]$/, '')}…`);

/** Title, description, canonical address and structured data of every page. Routes give the first two in their config. */
@Injectable({ providedIn: 'root' })
export class Seo extends TitleStrategy {
  private readonly doc = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  override updateTitle(state: RouterStateSnapshot) {
    let route: ActivatedRouteSnapshot = state.root;
    while (route.firstChild) route = route.firstChild;
    const { description, noindex } = route.data as { description?: string; noindex?: boolean };
    this.set(this.buildTitle(state) ?? SITE, description ?? DEFAULT);
    if (noindex) this.meta.updateTag({ name: 'robots', content: 'noindex' });
    else this.meta.removeTag("name='robots'");
    const path = state.url.split(/[?#]/)[0];
    let link = this.doc.head.querySelector<HTMLLinkElement>('link[rel=canonical]');
    if (!link) {
      link = this.doc.createElement('link');
      link.rel = 'canonical';
      this.doc.head.append(link);
    }
    link.href = this.doc.location.origin + path;
    this.meta.updateTag({ property: 'og:url', content: link.href });
    const { origin } = this.doc.location;
    this.data(path === '/' ? { ...ABOUT, url: origin, image: `${origin}/og.jpg` } : null);
  }
  /** For pages whose words come from the server. */
  set(title: string, description: string) {
    const full = title.includes(SITE) ? title : `${title}. ${SITE}`;
    this.title.setTitle(full);
    this.meta.updateTag({ name: 'description', content: short(description) });
    this.meta.updateTag({ property: 'og:title', content: full });
    this.meta.updateTag({ property: 'og:description', content: description });
  }
  data(json: object | null) {
    this.doc.getElementById('seo-data')?.remove();
    if (!json) return;
    const script = this.doc.createElement('script');
    script.id = 'seo-data';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({ '@context': 'https://schema.org', ...json });
    this.doc.head.append(script);
  }
}
